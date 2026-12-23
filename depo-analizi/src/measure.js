import semver from "semver";

const REGISTRY = "https://registry.npmjs.org/";
const NAME = /^(@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~-][a-z0-9._~-]*$/i;

function target(name, spec) {
    const alias = /^npm:(.+)@([^@]*)$/.exec(spec);
    if (alias) return { name: alias[1], range: alias[2] };
    return { name, range: spec };
}

const CACHE_TTL = 3_600_000;
const CACHE_SIZE = 1000;

// Keep only what the walk needs, so a cached entry stays small.
function trim(data) {
    const versions = Object.fromEntries(Object.entries(data.versions ?? {}).map(([version, m]) =>
        [version, { dependencies: m.dependencies, optionalDependencies: m.optionalDependencies, os: m.os, cpu: m.cpu, dist: { unpackedSize: m.dist?.unpackedSize } }]));
    return { "dist-tags": data["dist-tags"], versions };
}

function pick(packument, range) {
    const versions = Object.keys(packument.versions ?? {});
    const tagged = packument["dist-tags"]?.[range || "latest"];
    if (tagged) return tagged;
    return semver.validRange(range) ? semver.maxSatisfying(versions, range) : null;
}

// Walks the dependency tree using registry metadata only: nothing is installed or run.
// Peer dependencies are not followed, so the numbers are an estimate.
export async function measure(dependencies, { fetchImpl = fetch, maxPackages = 800, timeout = 20_000, cache = new Map() } = {}) {
    const signal = AbortSignal.timeout(timeout);
    const packuments = new Map();
    const nodes = new Map();
    let active = 0;
    const waiting = [];

    async function limited(task) {
        if (active >= 8) await new Promise(resolve => waiting.push(resolve));
        else active++;
        try {
            return await task();
        } finally {
            const next = waiting.shift();
            if (next) next();
            else active--;
        }
    }

    function packument(name) {
        if (!packuments.has(name)) {
            const hit = cache.get(name);
            packuments.set(name, hit && hit.expires > Date.now() ? Promise.resolve(hit.data) : limited(async () => {
                const response = await fetchImpl(REGISTRY + name.replace("/", "%2F"), {
                    signal, headers: { accept: "application/vnd.npm.install-v1+json" }
                });
                if (!response.ok) return null;
                const data = trim(await response.json());
                if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value);
                cache.set(name, { data, expires: Date.now() + CACHE_TTL });
                return data;
            }).catch(() => null));
        }
        return packuments.get(name);
    }

    // Returns the node key, null when unknown, or false when a platform-only binary is skipped.
    async function resolve(rawName, spec, optional) {
        const { name, range } = target(rawName, String(spec));
        if (!NAME.test(name) || /^[a-z+]+:|\//i.test(range)) return null;
        const data = await packument(name);
        const found = data && pick(data, range);
        if (!found) return null;
        const meta = data.versions[found];
        if (optional && (meta.os || meta.cpu)) return false;
        const key = `${name}@${found}`;
        if (!nodes.has(key)) {
            if (nodes.size >= maxPackages) return null;
            const node = { bytes: Number(meta.dist?.unpackedSize) || 0, sized: meta.dist?.unpackedSize !== undefined, children: [], missing: false };
            nodes.set(key, node);
            node.done = expand(node, meta);
        }
        return key;
    }

    async function expand(node, meta) {
        const optional = meta.optionalDependencies ?? {};
        const all = { ...meta.dependencies, ...optional };
        const keys = await Promise.all(Object.entries(all).map(([n, s]) => resolve(n, s, n in optional)));
        for (const key of keys) {
            if (key === null) node.missing = true;
            else if (key) node.children.push(key);
        }
    }

    const roots = await Promise.all(Object.entries(dependencies).map(async ([name, spec]) => [name, await resolve(name, spec, false)]));
    // Expansion keeps adding nodes; wait until the set stops growing.
    for (let seen = -1; seen !== nodes.size;) {
        seen = nodes.size;
        await Promise.all([...nodes.values()].map(n => n.done));
    }

    function closure(start) {
        const found = new Set();
        const stack = [start];
        while (stack.length) {
            const key = stack.pop();
            if (found.has(key)) continue;
            found.add(key);
            stack.push(...nodes.get(key).children);
        }
        return found;
    }

    function sum(keys) {
        const list = [...keys].map(k => nodes.get(k));
        return { packages: keys.size, bytes: list.reduce((n, x) => n + x.bytes, 0), complete: list.every(x => x.sized && !x.missing) };
    }

    const weights = {};
    const union = new Set();
    let allFound = true;
    for (const [name, key] of roots) {
        if (!key) {
            weights[name] = null;
            allFound = false;
            continue;
        }
        const keys = closure(key);
        keys.forEach(k => union.add(k));
        weights[name] = sum(keys);
    }
    const totals = sum(union);
    return { weights, totals: { ...totals, complete: totals.complete && allFound } };
}

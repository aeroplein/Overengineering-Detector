import semver from "semver";
import { alternatives, replacements } from "./replacements.js";

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const mentions = (text, name) => new RegExp(`(^|[^\\w@/-])${escape(name)}($|[^\\w-])`).test(text);

function supportsNode(engines, minNode) {
    if (!engines?.node) return true;
    try {
        return semver.gte(semver.minVersion(engines.node), minNode);
    } catch {
        return false;
    }
}

function evidenceOf(usages) {
    const seen = new Map();
    for (const u of usages) {
        for (const line of [u.line, ...u.refs.map(r => r.line)]) seen.set(`${u.file}:${line}`, { file: u.file, line });
    }
    return [...seen.values()].slice(0, 10);
}

function satisfiesMinimum(dependencies, requirement) {
    if (!requirement) return true;
    const [name, minimum] = requirement;
    try {
        return Object.hasOwn(dependencies, name) && semver.gte(semver.minVersion(dependencies[name]), minimum);
    } catch {
        return false;
    }
}

function judge(name, usages, { scripts, engines, dependencies, unparsed, textByFile }) {
    const inScripts = mentions(scripts, name);
    const inUnparsed = unparsed.some(f => f.text === null || f.text.includes(name));
    const result = (verdict, reason, replacement = null) => ({ name, verdict, reason, replacement, evidence: evidenceOf(usages) });

    if (!usages.length && !inScripts) {
        return result("review", "Kodda içe aktarımı bulunamadı. scripts ya da ayar dosyaları yine de kullanıyor olabilir; silmeden önce kontrol edin.");
    }

    const entry = Object.hasOwn(replacements, name) ? replacements[name] : null;
    if (entry && usages.length && !inScripts && !inUnparsed && supportsNode(engines, entry.minNode) && entry.matches(usages, textByFile)) {
        const version = engines?.node ? "" : ` Node ${entry.minNode} ya da üstü gerekir.`;
        return result("removable", `Kullanımların tümü Node'un kendi özelliğiyle karşılanabiliyor.${version}`, { text: entry.text, minNode: entry.minNode });
    }

    const similar = Object.hasOwn(alternatives, name) ? alternatives[name] : null;
    if (similar && (!similar.minNode || supportsNode(engines, similar.minNode)) && satisfiesMinimum(dependencies, similar.requires)) {
        return result("review", `Benzeri var: ${similar.text}. ${similar.note}`, { text: similar.text, minNode: similar.minNode ?? null, partial: true });
    }

    const single = usages.length === 1 && usages[0].kind === "named" && usages[0].refs.length === 1;
    if (single && !inScripts && !inUnparsed) {
        return result("review", `Yalnızca ${usages[0].name} öğesi, tek bir yerde kullanılıyor.`);
    }

    return result("required", usages.length
        ? `${new Set(usages.map(u => u.file)).size} dosyada kullanılıyor.`
        : "package.json içindeki scripts bölümünde kullanılıyor.");
}

export function buildReport(pkgJson, usages, unparsed, textByFile) {
    const context = { scripts: Object.values(pkgJson.scripts ?? {}).join("\n"), engines: pkgJson.engines, dependencies: pkgJson.dependencies ?? {}, unparsed, textByFile };
    const order = { removable: 0, review: 1, required: 2 };
    const items = Object.keys(pkgJson.dependencies ?? {})
        .map(name => judge(name, usages.filter(u => u.pkg === name), context))
        .sort((a, b) => order[a.verdict] - order[b.verdict] || a.name.localeCompare(b.name));
    return { items, unparsed: unparsed.map(f => f.path) };
}

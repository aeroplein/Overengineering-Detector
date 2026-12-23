import test from "node:test";
import assert from "node:assert/strict";
import { measure } from "../src/measure.js";

const version = (size, extra = {}) => ({ dist: { unpackedSize: size }, ...extra });
const registry = {
    a: { versions: { "1.0.0": version(100, { dependencies: { c: "^1.0.0" } }), "2.0.0": version(999) } },
    b: { versions: { "1.0.0": version(50, { dependencies: { c: "^1.0.0" }, optionalDependencies: { win: "1.0.0" } }) } },
    c: { "dist-tags": { latest: "1.1.0" }, versions: { "1.1.0": version(10, { dependencies: { a: "^1.0.0" } }) } },
    win: { versions: { "1.0.0": version(5000, { os: ["win32"] }) } },
    "@s/x": { versions: { "1.0.0": version(1) } }
};
const calls = [];
const fetchImpl = async url => {
    calls.push(url);
    const name = decodeURIComponent(new URL(url).pathname.slice(1));
    return registry[name] ? Response.json(registry[name]) : new Response("", { status: 404 });
};

test("per package and de-duplicated totals, cycles and platform binaries", async () => {
    calls.length = 0;
    const result = await measure({ a: "^1.0.0", b: "1.0.0" }, { fetchImpl });
    assert.deepEqual(result.weights.a, { packages: 2, bytes: 110, complete: true });
    assert.deepEqual(result.weights.b, { packages: 3, bytes: 160, complete: true });
    assert.deepEqual(result.totals, { packages: 3, bytes: 160, complete: true });
    assert.equal(calls.filter(u => u.endsWith("/c")).length, 1);
});
test("aliases and scoped names", async () => {
    calls.length = 0;
    const result = await measure({ y: "npm:@s/x@^1.0.0" }, { fetchImpl });
    assert.deepEqual(result.weights.y, { packages: 1, bytes: 1, complete: true });
    assert.equal(calls[0], "https://registry.npmjs.org/@s%2Fx");
});
test("unknown, non-registry and hostile specs give no number, and never leave the registry", async () => {
    calls.length = 0;
    const result = await measure({ nope: "1", g: "git+https://x/y.git", f: "file:../z", "../evil": "1" }, { fetchImpl });
    assert.deepEqual(Object.values(result.weights), [null, null, null, null]);
    assert.equal(result.totals.complete, false);
    assert.deepEqual(calls, ["https://registry.npmjs.org/nope"]);
});
test("stops at the package limit and says so", async () => {
    const result = await measure({ a: "^1.0.0" }, { fetchImpl, maxPackages: 1 });
    assert.equal(result.weights.a.complete, false);
});
test("a shared cache avoids asking the registry twice", async () => {
    const cache = new Map();
    await measure({ a: "^1.0.0" }, { fetchImpl, cache });
    calls.length = 0;
    const again = await measure({ a: "^1.0.0" }, { fetchImpl, cache });
    assert.deepEqual([again.weights.a.bytes, calls.length], [110, 0]);
});

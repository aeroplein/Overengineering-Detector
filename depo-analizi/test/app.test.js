import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";

async function call(files, body = JSON.stringify({ url: "https://github.com/a/b" }), times = 1) {
    const server = createApp({ fetchRepo: async () => files, measure: async () => ({ weights: {}, totals: { packages: 0, bytes: 0, complete: false } }) }).listen(0);
    let response;
    for (let i = 0; i < times; i++) {
        response = await fetch(`http://127.0.0.1:${server.address().port}/api/reports`, { method: "POST", headers: { "content-type": "application/json" }, body });
        if (i < times - 1) await response.text();
    }
    const json = await response.json();
    server.close();
    return { status: response.status, json, headers: response.headers };
}
const pkg = value => ({ path: "package.json", text: typeof value === "string" ? value : JSON.stringify(value) });

test("report", async () => {
    const { status, json, headers } = await call([pkg({ dependencies: { uuid: "9" } }), { path: "src/a.js", text: 'import {v4} from "uuid"; v4()' }]);
    assert.equal(status, 200);
    assert.equal(json.repo, "a/b");
    assert.equal(json.items[0].verdict, "removable");
    assert.deepEqual(json.items[0].evidence[0], { file: "src/a.js", line: 1, code: 'import {v4} from "uuid"; v4()', context: [{ n: 1, text: 'import {v4} from "uuid"; v4()' }] });
    assert.equal(headers.get("x-powered-by"), null);
});
test("folder link reports that folder", async () => {
    const { json } = await call([pkg({}), { path: "api/package.json", text: '{"dependencies":{"x":"1"}}' }], JSON.stringify({ url: "https://github.com/a/b/tree/main/api" }));
    assert.deepEqual([json.repo, json.items[0].name, json.items[0].weight, json.insights.length], ["a/b (api)", "x", null, 1]);
});
test("package.json problems", async () => {
    assert.equal((await call([])).json.error.code, "NO_PACKAGE_JSON");
    for (const bad of ["{", "null", "[]", '{"dependencies":"x"}']) assert.equal((await call([pkg(bad)])).json.error.code, "BAD_PACKAGE_JSON", bad);
    assert.equal((await call([pkg({ workspaces: ["p/*"] })])).json.error.code, "MONOREPO");
    const empty = await call([pkg({ name: "x" })]);
    assert.deepEqual([empty.status, empty.json.items], [200, []]);
});
test("bad requests answer in JSON", async () => {
    const broken = await call([], "{bad");
    assert.deepEqual([broken.status, broken.json.error.code], [400, "BAD_REQUEST"]);
    assert.equal((await call([], JSON.stringify({ url: "x" }))).json.error.code, "BAD_URL");
});
test("rate limit", async () => {
    const limited = await call([pkg({})], undefined, 11);
    assert.deepEqual([limited.status, limited.json.error.code], [429, "RATE_LIMITED"]);
});

test("health check, total limit and busy server", async () => {
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    const app = createApp({ fetchRepo: () => gate.then(() => []), rateLimit: 10, totalLimit: 3, maxActive: 1, trustProxy: 1 });
    const server = app.listen(0);
    const base = `http://localhost:${server.address().port}`;
    const post = ip => fetch(`${base}/api/reports`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: '{"url":"https://github.com/a/b"}' });
    try {
        assert.equal((await fetch(`${base}/healthz`)).status, 200);
        const first = post("1.1.1.1");
        await new Promise(resolve => setTimeout(resolve, 100));
        assert.equal((await post("2.2.2.2")).status, 503);
        release();
        assert.equal((await first).status, 422);
        assert.equal((await post("3.3.3.3")).status, 422);
        assert.equal((await post("4.4.4.4")).status, 429);
    } finally {
        server.close();
    }
});
test("landing and tour files are served", async () => {
    const server = createApp().listen(0);
    const get = async path => (await fetch(`http://127.0.0.1:${server.address().port}${path}`)).text();
    const page = await get("/");
    for (const script of ["app.js", "tour.js", "landing.js"]) {
        assert.ok(page.includes(`<script src="${script}">`), script);
        assert.ok((await get(`/${script}`)).length > 0, script);
    }
    for (const asset of ["/preview.jpg", "/landing.css"]) assert.ok((await get(asset)).length > 0, asset);
    server.close();
});

import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/analyze.js";

test("report carries version, usage counts, code lines and repo stats", () => {
    const report = analyze([
        { path: "package.json", text: JSON.stringify({ dependencies: { express: "^5.0.0" }, devDependencies: { a: "1", b: "1" }, engines: { node: ">=20" } }) },
        { path: "a.js", text: 'import e from "express";\n  const app = e();' },
        { path: "b.js", text: 'import e from "express";' }
    ]);
    const [item] = report.items;
    assert.deepEqual([item.version, item.files, item.uses], ["^5.0.0", 2, 1]);
    assert.deepEqual(item.evidence[1], { file: "a.js", line: 2, code: "const app = e();" });
    assert.deepEqual(report.stats, { files: 2, devDependencies: 2, node: ">=20" });
});
test("long lines are cut", () => {
    const report = analyze([{ path: "package.json", text: '{"dependencies":{"x":"1"}}' }, { path: "a.js", text: `import x from "x"; x("${"y".repeat(500)}")` }]);
    assert.ok(report.items[0].evidence[0].code.length <= 161);
});
test("a require used in place counts as a use", () => {
    const report = analyze([{ path: "package.json", text: '{"dependencies":{"debug":"4"}}' }, { path: "a.js", text: "var d = require('debug')('app');" }]);
    assert.equal(report.items[0].uses, 1);
});

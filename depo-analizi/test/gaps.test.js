import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/analyze.js";
import { scanImports } from "../src/scanImports.js";

const pkg = dependencies => ({ path: "package.json", text: JSON.stringify({ dependencies }) });
const uuid = { path: "a.js", text: 'import {v4} from "uuid"; v4()' };

test("nested package.json files are reported as not inspected", () => {
    assert.deepEqual(analyze([pkg({}), { path: "backend/package.json", text: "{}" }]).skippedPackages, ["backend/package.json"]);
});
test("a file too large to read blocks a removable verdict", () => {
    const report = analyze([pkg({ uuid: "9" }), uuid, { path: "big.js", text: null }]);
    assert.notEqual(report.items[0].verdict, "removable");
    assert.deepEqual(report.unparsed, ["big.js"]);
});
test("typescript import-equals counts as usage", () => {
    assert.equal(scanImports([{ path: "a.ts", text: 'import x = require("lodash"); x()' }]).usages[0]?.pkg, "lodash");
});
test("node-fetch stream body is not removable", () => {
    const report = analyze([pkg({ "node-fetch": "3" }), { path: "a.js", text: 'import f from "node-fetch"; (await f(u)).body.on("data", g)' }]);
    assert.equal(report.items[0].verdict, "required");
});

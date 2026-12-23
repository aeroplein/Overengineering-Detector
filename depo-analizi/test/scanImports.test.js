import test from "node:test";
import assert from "node:assert/strict";
import { scanImports } from "../src/scanImports.js";
const one = (text, path = "a.js") => scanImports([{ path, text }]).usages;

test("esm named import with refs", () => {
    assert.deepEqual(one('import {v4 as id} from "uuid";\nid();').map(u => [u.pkg, u.kind, u.name, u.refs.length, u.line]), [["uuid", "named", "v4", 1, 1]]);
});
test("commonjs forms", () => {
    assert.equal(one('const {v4} = require("uuid"); v4()')[0].name, "v4");
    assert.equal(one('const x = require("uuid").v4')[0].name, "v4");
    assert.equal(one('const r = require("rimraf"); r("a")')[0].kind, "default");
});
test("scoped package and subpath", () => {
    const u = one('import a from "@scope/p/sub"')[0];
    assert.deepEqual([u.pkg, u.subpath], ["@scope/p", "sub"]);
});
test("typescript, jsx, dynamic, re-export", () => {
    assert.equal(one('import type {A} from "zod"', "a.ts")[0].pkg, "zod");
    assert.equal(one('import R from "react"; const x = <R/>', "a.jsx")[0].refs.length, 1);
    assert.equal(one('await import("chalk")')[0].kind, "dynamic");
    assert.equal(one('export * from "lodash"')[0].kind, "namespace");
});
test("relative and node: imports are ignored", () => {
    assert.equal(one('import a from "./a"; import fs from "node:fs"').length, 0);
});
test("call arguments, and property names are not refs", () => {
    assert.deepEqual(one('import r from "rimraf"; r("dist"); r(dir); o.r; ({r: 1})')[0].refs.map(x => [x.call, x.args]), [[true, ["dist"]], [true, [null]]]);
});
test("broken and unsupported files are reported", () => {
    assert.equal(scanImports([{ path: "b.js", text: "import {" }, { path: "c.vue", text: "<script>" }]).unparsed.length, 2);
});

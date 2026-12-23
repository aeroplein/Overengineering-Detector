import test from "node:test";
import assert from "node:assert/strict";
import { scanImports } from "../src/scanImports.js";
import { buildReport } from "../src/rules.js";

function item(pkg, code, extra = {}, more = []) {
    const files = [{ path: "a.js", text: code }, ...more];
    const { usages, unparsed } = scanImports(files);
    const textByFile = new Map(files.map(f => [f.path, f.text]));
    return buildReport({ dependencies: { [pkg]: "1" }, ...extra }, usages, unparsed, textByFile).items[0];
}
const v = (...args) => item(...args).verdict;

test("uuid", () => {
    assert.equal(v("uuid", 'import {v4} from "uuid"; v4()'), "removable");
    assert.equal(v("uuid", 'import {v4,v5} from "uuid"; v4(); v5()'), "required");
    assert.equal(v("uuid", 'import {v4} from "uuid"; v4()', { engines: { node: ">=12" } }), "review");
    assert.equal(v("uuid", 'import {v4} from "uuid"; v4({})'), "review");
});
test("node-fetch", () => {
    assert.equal(v("node-fetch", 'import f from "node-fetch"; (await f(u)).json()'), "removable");
    assert.equal(v("node-fetch", 'import f from "node-fetch"; (await f(u)).buffer()'), "required");
});
test("mkdirp and rimraf", () => {
    assert.equal(v("mkdirp", 'import m from "mkdirp"; m("a")'), "removable");
    assert.equal(v("mkdirp", 'import m from "mkdirp"; m("a", 511)'), "required");
    assert.equal(v("rimraf", 'import r from "rimraf"; r("dist")'), "removable");
    assert.equal(v("rimraf", 'import r from "rimraf"; r("dist/*")'), "required");
    assert.equal(v("rimraf", 'import r from "rimraf"; r("dist"); const x = r'), "required");
});
test("general verdicts", () => {
    assert.equal(v("express", 'import e from "express"; e()'), "required");
    assert.equal(v("left-pad", 'import {pad} from "left-pad"; pad()'), "review");
    assert.equal(v("typescript", "", { scripts: { build: "tsc" } }), "review");
    assert.match(item("typescript", "").reason, /scripts ya da ayar dosyaları/);
    assert.equal(v("nodemon", "", { scripts: { dev: "nodemon a.js" } }), "review");
});
test("never removable when an unparsed file or a script mentions it", () => {
    const code = 'import {v4} from "uuid"; v4()';
    assert.notEqual(v("uuid", code, {}, [{ path: "c.vue", text: 'from "uuid"' }]), "removable");
    assert.notEqual(v("uuid", code, { scripts: { id: "uuid" } }), "removable");
});
test("evidence and replacement", () => {
    const found = item("uuid", 'import {v4} from "uuid";\nv4()');
    assert.deepEqual(found.evidence, [{ file: "a.js", line: 1 }, { file: "a.js", line: 2 }]);
    assert.equal(found.replacement.text, "crypto.randomUUID()");
});

test("more exact replacements", () => {
    assert.equal(v("isarray", 'const isArray = require("isarray"); isArray(a)'), "removable");
    assert.equal(v("object-assign", 'const assign = require("object-assign"); assign({}, a)'), "removable");
    assert.equal(v("has", 'const has = require("has"); has(o, "k")'), "removable");
    assert.equal(v("hasown", 'const hasOwn = require("hasown"); hasOwn(o, "k")'), "removable");
    assert.equal(v("strip-ansi", 'import s from "strip-ansi"; s(t)'), "removable");
    assert.equal(v("abort-controller", 'import A from "abort-controller"; new A()'), "removable");
    assert.equal(v("isarray", 'const isArray = require("isarray"); list.filter(isArray)'), "required");
});
test("similar but not identical features are only suggested", () => {
    for (const [pkg, code] of [["axios", 'import a from "axios"; a.get(u)'], ["dotenv", 'import "dotenv/config"'], ["chalk", 'import c from "chalk"; c.red("x")'],
        ["glob", 'import {glob} from "glob"; glob("*")'], ["moment", 'import m from "moment"; m()'], ["request", 'const r = require("request"); r(u)'],
        ["lodash.isequal", 'const eq = require("lodash.isequal"); eq(a, b)'], ["left-pad", 'const p = require("left-pad"); p(s, 3)']]) {
        const found = item(pkg, code);
        assert.deepEqual([found.verdict, found.replacement?.partial], ["review", true], pkg);
    }
    assert.equal(item("nodemon", "", { scripts: { dev: "nodemon a.js" } }).replacement.partial, true);
});
test("suggestions respect the Node version and do not apply to unused packages", () => {
    assert.equal(item("axios", 'import a from "axios"; a.get(u)', { engines: { node: ">=14" } }).replacement, null);
    assert.equal(item("axios", "").replacement, null);
});
test("body-parser is covered by express only when express is a dependency", () => {
    const code = 'import b from "body-parser"; b.json()';
    assert.equal(item("body-parser", code).replacement, null);
    assert.equal(item("body-parser", code, { dependencies: { "body-parser": "1", express: "^5.0.0" } }).replacement.text, "express.json() / express.urlencoded()");
});

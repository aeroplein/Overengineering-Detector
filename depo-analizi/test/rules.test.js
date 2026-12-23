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
    assert.equal(v("nodemon", "", { scripts: { dev: "nodemon a.js" } }), "required");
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

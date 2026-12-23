import test from "node:test";
import assert from "node:assert/strict";
import { insights } from "../src/insights.js";

const item = (name, o = {}) => ({ name, verdict: "required", uses: 5, files: 2, replacement: null, weight: { packages: 1, bytes: 1, complete: true }, ...o });
const MB = 1048576;
const totals = { packages: 100, bytes: 10 * MB, complete: true };
const kinds = list => list.map(i => [i.name, i.kind]);

test("picks replaceable, heavy, wide, unused and dotenv, at most four", () => {
    const items = [
        item("uuid", { verdict: "removable", replacement: { text: "crypto.randomUUID()" } }),
        item("big", { uses: 1, weight: { packages: 2, bytes: 7 * MB, complete: true } }),
        item("wide", { weight: { packages: 65, bytes: 10, complete: true } }),
        item("ghost", { verdict: "review", uses: 0, files: 0 }),
        item("dotenv", { verdict: "review", uses: 1, reason: "r", replacement: { text: "--env-file", partial: true } })
    ];
    assert.deepEqual(kinds(insights(items, totals)), [["uuid", "removable"], ["big", "heavy"], ["wide", "wide"], ["ghost", "unused"]]);
    assert.deepEqual(kinds(insights([item("dotenv", { verdict: "review", reason: "r", replacement: { text: "--env-file", partial: true } })], totals)), [["dotenv", "native"]]);
});
test("no weight, no weight claims", () => {
    assert.deepEqual(insights([item("x", { uses: 1, weight: null })], { packages: 0, bytes: 0, complete: false }), []);
});
test("a large share of a tiny install is not worth pointing out", () => {
    const small = item("basic-auth", { uses: 1, weight: { packages: 2, bytes: 40_000, complete: true } });
    assert.deepEqual(insights([small], { packages: 8, bytes: 88_720, complete: true }), []);
});

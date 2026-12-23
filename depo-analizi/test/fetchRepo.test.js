import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as tar from "tar";
import { parseRepoUrl, fetchRepo, LIMITS } from "../src/fetchRepo.js";

test("accepted link forms", () => {
    for (const url of ["https://github.com/a/b", "https://github.com/a/b/", "https://github.com/a/b.git", "https://github.com/a/b/tree/main", "  https://github.com/a/b "]) {
        assert.deepEqual(parseRepoUrl(url), { owner: "a", repo: "b" }, url);
    }
});
test("rejected links", () => {
    for (const url of ["http://github.com/a/b", "https://gitlab.com/a/b", "https://github.com.evil.com/a/b", "https://github.com/a", "https://github.com/a/..", "https://u:p@github.com/a/b", "x", 5]) {
        assert.throws(() => parseRepoUrl(url), { code: "BAD_URL" }, String(url));
    }
});

function archive() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "da-"));
    const root = path.join(dir, "repo-abc");
    fs.mkdirSync(path.join(root, "node_modules/x"), { recursive: true });
    fs.writeFileSync(path.join(root, "package.json"), "{}");
    fs.writeFileSync(path.join(root, "a.js"), "1");
    fs.writeFileSync(path.join(root, "image.png"), "png");
    fs.writeFileSync(path.join(root, "node_modules/x/i.js"), "1");
    fs.symlinkSync("/etc/passwd", path.join(root, "link.js"));
    tar.create({ gzip: true, sync: true, cwd: dir, file: path.join(dir, "r.tgz") }, ["repo-abc"]);
    const bytes = fs.readFileSync(path.join(dir, "r.tgz"));
    fs.rmSync(dir, { recursive: true, force: true });
    return bytes;
}
const serve = (body, status = 200) => async () => new Response(body, { status });
const repo = { owner: "a", repo: "b" };

test("reads source files only and strips the root folder", async () => {
    const files = await fetchRepo(repo, { fetchImpl: serve(archive()) });
    assert.deepEqual(files.map(f => f.path).sort(), ["a.js", "package.json"]);
});
test("limits", async () => {
    for (const limits of [{ archive: 10 }, { unpacked: 1 }, { files: 1 }]) {
        await assert.rejects(fetchRepo(repo, { fetchImpl: serve(archive()), limits: { ...LIMITS, ...limits } }), { code: "TOO_LARGE" });
    }
});
test("errors", async () => {
    await assert.rejects(fetchRepo(repo, { fetchImpl: serve("", 404) }), { code: "NOT_FOUND" });
    await assert.rejects(fetchRepo(repo, { fetchImpl: serve("", 500) }), { code: "GITHUB_DOWN" });
    await assert.rejects(fetchRepo(repo, { fetchImpl: async () => { throw new TypeError("net"); } }), { code: "GITHUB_DOWN" });
    await assert.rejects(fetchRepo(repo, { fetchImpl: serve("not a tarball") }), { code: "GITHUB_DOWN" });
});

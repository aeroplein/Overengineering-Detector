import zlib from "node:zlib";
import { entries } from "tar";
import { AppError } from "./errors.js";

export const LIMITS = {
    archive: 20 * 1024 * 1024,
    unpacked: 100 * 1024 * 1024,
    files: 2000,
    file: 1024 * 1024,
    timeout: 30_000
};

const WANTED = /(\.(c|m)?(j|t)sx?|\.vue|\.svelte|\.astro)$|(^|\/)package\.json$/i;
const SKIPPED = /(^|\/)node_modules\//;

const badUrl = () => new AppError("BAD_URL", 400, "Bağlantı https://github.com/sahip/depo biçiminde olmalı.");
const tooLarge = () => new AppError("TOO_LARGE", 413, "Depo bu aracın sınırlarından büyük. Daha küçük bir depo deneyin.");
const down = () => new AppError("GITHUB_DOWN", 502, "GitHub'dan depo okunamadı. Biraz sonra tekrar deneyin.");

export function parseRepoUrl(input) {
    let url;
    try {
        url = new URL(String(input).trim());
    } catch {
        throw badUrl();
    }
    if (url.protocol !== "https:" || url.host !== "github.com" || url.username || url.password) throw badUrl();
    const [owner, rawRepo, tree, ref, ...folders] = url.pathname.split("/").filter(Boolean);
    const repo = rawRepo?.replace(/\.git$/, "");
    if (!/^[A-Za-z0-9-]{1,39}$/.test(owner ?? "") || !/^[A-Za-z0-9_.-]{1,100}$/.test(repo ?? "") || /^\.+$/.test(repo)) throw badUrl();
    if (tree !== "tree" || !ref) return { owner, repo };
    if (!/^[A-Za-z0-9_.%-]+$/.test(ref)) throw badUrl();
    let dir;
    try {
        dir = folders.map(decodeURIComponent).join("/");
    } catch {
        throw badUrl();
    }
    return dir ? { owner, repo, ref, dir } : { owner, repo, ref };
}

async function download(url, fetchImpl, limits) {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(limits.timeout) });
    if (response.status === 404) {
        throw new AppError("NOT_FOUND", 404, "Depo bulunamadı. Bağlantıyı kontrol edin; gizli depolar desteklenmiyor.");
    }
    if (!response.ok) throw down();
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
        size += chunk.length;
        if (size > limits.archive) throw tooLarge();
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}

// Reads the archive in memory: nothing from the repository is written to disk or executed.
async function readEntries(buffer, limits) {
    const tarBytes = zlib.gunzipSync(buffer, { maxOutputLength: limits.unpacked });
    const files = [];
    for await (const entry of entries(tarBytes, { strict: true })) {
        const path = entry.path.split("/").slice(1).join("/");
        if (entry.type !== "File" || SKIPPED.test(path) || !WANTED.test(path)) continue;
        if (files.length >= limits.files) throw tooLarge();
        files.push({ path, text: entry.size > limits.file ? null : await entry.text() });
    }
    return files;
}

export async function fetchRepo({ owner, repo, ref = "HEAD" }, { fetchImpl = fetch, limits = LIMITS } = {}) {
    const url = `https://codeload.github.com/${owner}/${repo}/tar.gz/${ref}`;
    try {
        return await readEntries(await download(url, fetchImpl, limits), limits);
    } catch (error) {
        if (error instanceof AppError) throw error;
        if (error.name === "TimeoutError") throw new AppError("TIMEOUT", 504, "Depo 30 saniyede indirilemedi.");
        if (error.code === "ERR_BUFFER_TOO_LARGE") throw tooLarge();
        throw down();
    }
}

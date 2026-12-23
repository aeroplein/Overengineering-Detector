import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyze } from "./analyze.js";
import { AppError } from "./errors.js";
import { fetchRepo as download, parseRepoUrl } from "./fetchRepo.js";

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../public");

export function createApp({ fetchRepo = download, rateLimit = 10 } = {}) {
    const app = express();
    const hits = new Map();
    app.disable("x-powered-by");
    app.use((req, res, next) => {
        res.set("X-Content-Type-Options", "nosniff");
        res.set("Content-Security-Policy", "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-ancestors 'none'");
        next();
    });
    app.use(express.static(publicDir));

    function limit(req, res, next) {
        const now = Date.now();
        for (const [ip, times] of hits) if (times.at(-1) < now - 60_000) hits.delete(ip);
        const recent = (hits.get(req.ip) ?? []).filter(t => t > now - 60_000);
        if (recent.length >= rateLimit) return next(new AppError("RATE_LIMITED", 429, "Çok fazla istek. Bir dakika sonra tekrar deneyin."));
        hits.set(req.ip, [...recent, now]);
        next();
    }

    app.post("/api/reports", limit, express.json({ limit: "2kb" }), async (req, res) => {
        const { owner, repo } = parseRepoUrl(req.body?.url);
        const report = analyze(await fetchRepo({ owner, repo }));
        res.json({ repo: `${owner}/${repo}`, ...report });
    });

    app.use((error, req, res, next) => {
        const known = error instanceof AppError;
        const status = known ? error.status : error.status === 400 || error.status === 413 ? error.status : 500;
        if (status === 500) console.error(error);
        res.status(status).json({ error: {
            code: known ? error.code : status === 500 ? "INTERNAL" : "BAD_REQUEST",
            message: known ? error.message : status === 500 ? "Beklenmeyen bir hata oluştu." : "İstek okunamadı."
        } });
    });
    return app;
}

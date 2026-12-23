import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyze } from "./analyze.js";
import { insights } from "./insights.js";
import { measure as measureTree } from "./measure.js";
import { AppError } from "./errors.js";
import { fetchRepo as download, parseRepoUrl } from "./fetchRepo.js";
import { alternatives, replacements } from "./replacements.js";

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../public");

export function createApp({ fetchRepo = download, measure = measureTree, rateLimit = 10 } = {}) {
    const app = express();
    const hits = new Map();
    app.disable("x-powered-by");
    app.use((req, res, next) => {
        res.set("X-Content-Type-Options", "nosniff");
        res.set("Content-Security-Policy", "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-ancestors 'none'");
        next();
    });
    app.use(express.static(publicDir));

    app.get("/api/rules", (req, res) => {
        res.json({
            exact: Object.entries(replacements).map(([name, r]) => ({ name, before: r.before, after: r.after, minNode: r.minNode })),
            similar: Object.entries(alternatives).map(([name, r]) => ({ name, text: r.text, note: r.note }))
        });
    });

    function limit(req, res, next) {
        const now = Date.now();
        for (const [ip, times] of hits) if (times.at(-1) < now - 60_000) hits.delete(ip);
        const recent = (hits.get(req.ip) ?? []).filter(t => t > now - 60_000);
        if (recent.length >= rateLimit) return next(new AppError("RATE_LIMITED", 429, "Çok fazla istek. Bir dakika sonra tekrar deneyin."));
        hits.set(req.ip, [...recent, now]);
        next();
    }

    app.post("/api/reports", limit, express.json({ limit: "2kb" }), async (req, res) => {
        const location = parseRepoUrl(req.body?.url);
        const { dependencies, ...report } = analyze(await fetchRepo(location), location.dir);
        const { weights, totals } = await measure(dependencies);
        const items = report.items.map(item => ({ ...item, weight: weights[item.name] ?? null }));
        const name = `${location.owner}/${location.repo}${location.dir ? ` (${location.dir})` : ""}`;
        res.json({ ...report, repo: name, items, totals, insights: insights(items, totals) });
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

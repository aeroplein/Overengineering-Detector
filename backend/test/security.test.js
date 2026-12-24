import assert from "node:assert/strict";
import test from "node:test";
import express from "express";

import { createLoginLimit, createRegisterLimit } from "../src/middleware/rateLimits.js";
import { securityHeaders } from "../src/middleware/securityHeaders.js";

const withServer = async (configure, run) => {
    const app = express();
    configure(app);
    const server = app.listen(0);

    try {
        await run(`http://127.0.0.1:${server.address().port}`);
    } finally {
        server.close();
    }
};

const statuses = async (url, times) => {
    const results = [];
    for (let i = 0; i < times; i++) {
        results.push((await fetch(url, { method: "POST" })).status);
    }
    return results;
};

test("failed logins are limited, successful ones are not", async () => {
    await withServer((app) => {
        app.post("/good", createLoginLimit(), (req, res) => res.sendStatus(200));
        app.post("/bad", createLoginLimit(), (req, res) => res.sendStatus(401));
    }, async (url) => {
        assert.ok((await statuses(`${url}/good`, 15)).every((status) => status === 200));

        const failed = await statuses(`${url}/bad`, 11);
        assert.deepEqual(failed.slice(0, 10), Array(10).fill(401));
        assert.equal(failed[10], 429);
    });
});

test("registrations are limited", async () => {
    await withServer((app) => {
        app.post("/register", createRegisterLimit(), (req, res) => res.sendStatus(201));
    }, async (url) => {
        assert.equal((await statuses(`${url}/register`, 11)).at(-1), 429);
    });
});

test("responses forbid inline scripts and framing", async () => {
    await withServer((app) => {
        app.use(securityHeaders);
        app.get("/", (req, res) => res.send("ok"));
    }, async (url) => {
        const { headers } = await fetch(url);
        assert.match(headers.get("content-security-policy"), /default-src 'self'/);
        assert.doesNotMatch(headers.get("content-security-policy"), /script-src/);
        assert.equal(headers.get("x-frame-options"), "DENY");
    });
});

import assert from "assert";
import test from "node:test";
import fs from "fs";
import os from "os";
import path from "path";

// A temporary file, so the developer's real .env is never touched.
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "env-test-"));
const envPath = path.join(directory, ".env");
process.env.ENV_FILE = envPath;

test.describe("env.js automatic secret generation", () => {
    test.beforeEach(() => {
        delete process.env.JWT_SECRET;
    });

    test.after(() => {
        fs.rmSync(directory, { recursive: true });
    });

    test("should generate new .env file with JWT_SECRET if it does not exist", async () => {
        if (fs.existsSync(envPath)) {
            fs.unlinkSync(envPath);
        }

        // Import env.js dynamically with cache buster
        const modulePath = `../src/config/env.js?t=${Date.now()}`;
        await import(modulePath);

        assert.ok(fs.existsSync(envPath), ".env file was not created");
        const envContent = fs.readFileSync(envPath, "utf8");
        assert.ok(envContent.includes("JWT_SECRET="), "JWT_SECRET was not added to .env");
        assert.ok(process.env.JWT_SECRET, "JWT_SECRET was not loaded in process.env");
        assert.notStrictEqual(process.env.JWT_SECRET, "your_jwt_secret_here");
    });

    test("should replace placeholder JWT_SECRET value with a generated key", async () => {
        // Write .env with placeholder
        fs.writeFileSync(envPath, "PORT=3001\nJWT_SECRET=your_jwt_secret_here\n", "utf8");

        const modulePath = `../src/config/env.js?t=${Date.now()}`;
        await import(modulePath);

        assert.ok(fs.existsSync(envPath), ".env file should exist");
        const envContent = fs.readFileSync(envPath, "utf8");
        assert.ok(!envContent.includes("JWT_SECRET=your_jwt_secret_here"), "Placeholder was not replaced");
        assert.ok(envContent.includes("JWT_SECRET="), "JWT_SECRET key should exist in .env");
        assert.ok(process.env.JWT_SECRET, "JWT_SECRET was not loaded in process.env");
        assert.notStrictEqual(process.env.JWT_SECRET, "your_jwt_secret_here");
    });

    test("should keep existing valid JWT_SECRET value", async () => {
        const expectedSecret = "pre_existing_custom_secure_key_123456";
        fs.writeFileSync(envPath, `PORT=3001\nJWT_SECRET=${expectedSecret}\n`, "utf8");

        const modulePath = `../src/config/env.js?t=${Date.now()}`;
        await import(modulePath);

        const envContent = fs.readFileSync(envPath, "utf8");
        assert.ok(envContent.includes(`JWT_SECRET=${expectedSecret}`), "Existing valid key was incorrectly replaced");
        assert.strictEqual(process.env.JWT_SECRET, expectedSecret, "Correct key should be loaded in process.env");
    });
});

// Usage: npm run set-role -- user@example.com admin
import pool from "../src/config/db.js";

const [email, role = "admin"] = process.argv.slice(2);

if (!email || !["admin", "user"].includes(role)) {
    console.error("Usage: npm run set-role -- <email> [admin|user]");
    process.exit(1);
}

const result = await pool.query(
    `UPDATE users
     SET role = $1
     WHERE email = $2
     RETURNING email, role`,
    [role, email.trim().toLowerCase()]
);
await pool.end();

if (!result.rows[0]) {
    console.error("No account with this email. Register in the app first.");
    process.exit(1);
}

console.log(`${result.rows[0].email} is now "${result.rows[0].role}".`);

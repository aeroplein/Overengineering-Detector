import "./env.js";
import fs from "fs";
import pg from "pg";

const { Pool } = pg;

// In production the database must prove its identity. DB_SSL_CA is the path of the
// provider's certificate, needed when it is not signed by a public authority.
const getSslOptions = () => {
    if (process.env.NODE_ENV !== "production") {
        return false;
    }

    return {
        rejectUnauthorized: true,
        ...(process.env.DB_SSL_CA ? { ca: fs.readFileSync(process.env.DB_SSL_CA, "utf8") } : {})
    };
};

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: Number(process.env.DB_PORT),
    ssl: getSslOptions(),
    max: 20,
    idleTimeoutMillis: 30000,
});

pool.on('error', (err) => {
    console.error('Unexpected error on idle client', err);
    process.exit(-1);
});

try {
    const client = await pool.connect();
    console.log("Successfully connected to PostgreSQL");
    client.release();
} catch (err) {
    console.error("Database connection failed:", err.message);
    process.exit(1);
}

export default pool;

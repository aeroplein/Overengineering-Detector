import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import pool from "../config/db.js";

const getJwtSecret = () => process.env.JWT_SECRET;

// Compared when the email is unknown, so the response time does not reveal which emails exist.
const placeholderHash = await bcrypt.hash("no account uses this password", 10);

// Everyone registers as a normal user. An admin is made with: npm run set-role
export const registerUser = async ({ email, password }) => {
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
        `INSERT INTO users (email, password_hash)
         VALUES ($1, $2)
         ON CONFLICT (email) DO NOTHING
         RETURNING id, email, role, created_at`,
        [email, passwordHash]
    );

    return result.rows[0] || null;
};

export const loginUser = async ({ email, password }) => {
    const result = await pool.query(
        `SELECT id, email, password_hash, role, token_version
         FROM users
         WHERE email = $1`,
        [email]
    );

    const user = result.rows[0];
    const passwordMatches = await bcrypt.compare(password, user?.password_hash || placeholderHash);

    if (!user || !passwordMatches) {
        return null;
    }

    const token = jwt.sign(
        { id: user.id, version: user.token_version },
        getJwtSecret(),
        { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
    );

    return {
        token,
        user: {
            id: user.id,
            email: user.email,
            role: user.role
        }
    };
};

// Returns the current account, or null when the token is invalid, expired or signed out.
export const getUserFromToken = async (token) => {
    let decoded;

    try {
        decoded = jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] });
    } catch {
        return null;
    }

    const result = await pool.query(
        `SELECT id, email, role
         FROM users
         WHERE id = $1 AND token_version = $2`,
        [decoded.id, decoded.version]
    );

    return result.rows[0] || null;
};

// Raising the version makes every token issued so far invalid.
export const signOutUser = async (userId) => {
    await pool.query(
        `UPDATE users
         SET token_version = token_version + 1
         WHERE id = $1`,
        [userId]
    );
};

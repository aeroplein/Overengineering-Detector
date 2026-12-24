import { getUserFromToken } from "../services/authService.js";

export const extractToken = (req) => {
    try {
        // Prefer the HTTP-only cookie set by the login endpoint
        const cookieHeader = req?.headers?.cookie || "";
        const cookieToken = cookieHeader
            .split(";")
            .map((c) => c.trim())
            .find((c) => c.startsWith("token="))
            ?.slice("token=".length);

        if (cookieToken) {
            return cookieToken;
        }

        // Fall back to Authorization: Bearer <token> for API clients
        const authHeader = req?.headers?.authorization || "";
        const parts = authHeader.trim().split(/\s+/);
        if (parts.length === 2 && parts[0] === "Bearer") {
            return parts[1];
        }
    } catch (error) {
        console.error("Error extracting authentication token:", error);
    }

    return null;
};

export const authenticateToken = async (req, res, next) => {
    const token = extractToken(req);

    if (!token) {
        return res.status(401).json({ error: "Authorization token is required." });
    }

    // The account is read on every request, so a role change or a sign-out applies at once.
    const user = await getUserFromToken(token);

    if (!user) {
        return res.status(403).json({ error: "Invalid or expired token." });
    }

    req.user = user;
    next();
};

export const authorizeAdmin = (req, res, next) => {
    if (req.user?.role !== "admin") {
        return res.status(403).json({ error: "Admin access is required." });
    }

    next();
};

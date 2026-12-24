import { rateLimit } from "express-rate-limit";

const windowMs = 15 * 60 * 1000;
const createLimit = (options) => rateLimit({
    windowMs,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many attempts. Try again in 15 minutes." },
    ...options
});

// Only failed logins count, so normal use is never blocked.
export const createLoginLimit = () => createLimit({ limit: 10, skipSuccessfulRequests: true });

export const createRegisterLimit = () => createLimit({ limit: 10 });

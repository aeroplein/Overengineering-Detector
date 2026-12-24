import express from "express";

import {
    registerController,
    loginController,
    logoutController
} from "../controllers/authController.js";

import { createLoginLimit, createRegisterLimit } from "../middleware/rateLimits.js";

const router = express.Router();

router.post("/auth/register", createRegisterLimit(), registerController);
router.post("/auth/login", createLoginLimit(), loginController);
router.post("/auth/logout", logoutController);

export default router;
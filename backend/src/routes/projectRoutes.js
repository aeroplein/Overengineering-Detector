import express from "express";

import {
    createProjectController,
    getAllProjectsController,
    getAllTechnologiesController,
    getProjectByIdController,
    getProjectTechnologiesController,
    updateProjectController,
    deleteProjectController,
    addTechnologiesToProjectController
} from "../controllers/projectController.js";

import { authenticateToken } from "../middleware/authMiddleware.js";
import { validateId } from "../middleware/validateId.js";

const router = express.Router();

router.param("id", validateId);

router.post("/projects", authenticateToken, createProjectController);
router.get("/projects", authenticateToken, getAllProjectsController);
router.get("/technologies", authenticateToken, getAllTechnologiesController);
router.get("/projects/:id", authenticateToken, getProjectByIdController);
router.put("/projects/:id", authenticateToken, updateProjectController);
router.delete("/projects/:id", authenticateToken, deleteProjectController);
router.get("/projects/:id/technologies", authenticateToken, getProjectTechnologiesController);
router.post("/projects/:id/technologies", authenticateToken, addTechnologiesToProjectController);

export default router;

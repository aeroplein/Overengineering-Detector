import { isPositiveInteger } from "../utils/validators.js";

export const validateId = (req, res, next, id) => {
    if (!isPositiveInteger(id)) {
        return res.status(400).json({ error: "Id must be a positive integer." });
    }

    next();
};

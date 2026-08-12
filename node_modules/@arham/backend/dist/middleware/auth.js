"use strict";
/**
 * JWT authentication middleware.
 *
 * Adds req.user = { userId, employeeId, role } for downstream handlers.
 * Backend always enforces authorization — frontend role checks are supplementary only.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticate = authenticate;
exports.requireManagement = requireManagement;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const config_1 = require("../config");
function authenticate(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Missing or invalid token" });
        return;
    }
    const token = authHeader.slice(7);
    try {
        const payload = jsonwebtoken_1.default.verify(token, config_1.config.jwtSecret);
        req.user = payload;
        next();
    }
    catch {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Token expired or invalid" });
    }
}
function requireManagement(req, res, next) {
    if (!req.user || req.user.role !== "MANAGEMENT") {
        res.status(403).json({ error: "FORBIDDEN", message: "Management only" });
        return;
    }
    next();
}

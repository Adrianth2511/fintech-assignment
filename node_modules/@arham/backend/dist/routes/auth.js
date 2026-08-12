"use strict";
/**
 * POST /api/auth/login
 *
 * Returns a JWT on successful authentication.
 * The JWT embeds employeeId and role so the backend can authorize
 * subsequent requests without a database lookup per request.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const zod_1 = require("zod");
const db_1 = __importDefault(require("../db"));
const config_1 = require("../config");
const router = (0, express_1.Router)();
const LoginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(1),
});
router.post("/login", async (req, res) => {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: "VALIDATION_ERROR", details: parsed.error.flatten() });
        return;
    }
    const { email, password } = parsed.data;
    try {
        const user = await db_1.default.user.findUnique({
            where: { email },
            include: { employee: true },
        });
        if (!user || !user.employee) {
            res.status(401).json({ error: "INVALID_CREDENTIALS" });
            return;
        }
        const valid = await bcryptjs_1.default.compare(password, user.passwordHash);
        if (!valid) {
            res.status(401).json({ error: "INVALID_CREDENTIALS" });
            return;
        }
        const payload = {
            userId: user.id,
            employeeId: user.employee.employeeId,
            role: user.employee.role,
            email: user.email,
        };
        const token = jsonwebtoken_1.default.sign(payload, config_1.config.jwtSecret, {
            expiresIn: config_1.config.jwtExpiresIn,
        });
        res.json({
            token,
            user: {
                employeeId: user.employee.employeeId,
                name: user.employee.name,
                email: user.email,
                role: user.employee.role,
            },
        });
    }
    catch (err) {
        console.error("[Auth] Login error:", err);
        res.status(500).json({ error: "INTERNAL_ERROR" });
    }
});
exports.default = router;

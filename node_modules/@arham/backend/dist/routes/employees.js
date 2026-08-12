"use strict";
/**
 * GET /api/employees
 *
 * Management only — returns all employees with client count.
 * Uses a single aggregated query (join + count) for efficiency.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = __importDefault(require("../db"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.use(auth_1.authenticate);
router.get("/", auth_1.requireManagement, async (_req, res) => {
    try {
        const employees = await db_1.default.employee.findMany({
            orderBy: { employeeId: "asc" },
            select: {
                employeeId: true,
                name: true,
                email: true,
                role: true,
                incentiveRate: true,
                _count: { select: { mappings: true } },
            },
        });
        res.json({
            employees: employees.map((e) => ({
                employeeId: e.employeeId,
                name: e.name,
                email: e.email,
                role: e.role,
                incentiveRate: e.incentiveRate,
                clientCount: e._count.mappings,
            })),
        });
    }
    catch (err) {
        console.error("[Backend] GET /employees error:", err);
        res.status(500).json({ error: "INTERNAL_ERROR" });
    }
});
exports.default = router;

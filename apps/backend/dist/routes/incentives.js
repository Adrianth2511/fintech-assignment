"use strict";
/**
 * GET /api/incentives
 * GET /api/incentives/me
 *
 * Calculates: sum(brokerage for mapped clients) × incentiveRate
 *
 * Uses a single SQL aggregation rather than loading all trades into Node.js.
 *
 * Authorization:
 *  - Management: sees all employees + their incentives
 *  - RM/Employee: sees only their own incentive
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
// Helper: calculate incentive for a single employee
async function calcIncentive(employeeId, incentiveRate) {
    // Get all mapped client IDs
    const mappings = await db_1.default.employeeClientMapping.findMany({
        where: { employeeId },
        select: { clientId: true },
    });
    if (mappings.length === 0) {
        return { totalBrokerage: 0, incentive: 0, clientCount: 0 };
    }
    const clientIds = mappings.map((m) => m.clientId);
    // Aggregate brokerage in one SQL query (uses clientId index)
    const result = await db_1.default.trade.aggregate({
        where: { clientId: { in: clientIds } },
        _sum: { brokerage: true },
        _count: { tradeId: true },
    });
    const totalBrokerage = result._sum.brokerage ?? 0;
    const incentive = parseFloat((totalBrokerage * incentiveRate).toFixed(2));
    return {
        totalBrokerage: parseFloat(totalBrokerage.toFixed(2)),
        incentive,
        clientCount: mappings.length,
        tradeCount: result._count.tradeId,
    };
}
// Management sees all
router.get("/", async (req, res) => {
    const user = req.user;
    if (user.role !== "MANAGEMENT") {
        res.status(403).json({ error: "FORBIDDEN", message: "Use /api/incentives/me for your own incentive" });
        return;
    }
    try {
        const employees = await db_1.default.employee.findMany({
            orderBy: { employeeId: "asc" },
            select: { employeeId: true, name: true, role: true, incentiveRate: true },
        });
        const results = await Promise.all(employees.map(async (emp) => {
            const data = await calcIncentive(emp.employeeId, emp.incentiveRate);
            return { ...emp, ...data };
        }));
        res.json({ incentives: results });
    }
    catch (err) {
        console.error("[Backend] GET /incentives error:", err);
        res.status(500).json({ error: "INTERNAL_ERROR" });
    }
});
// Employee sees only their own
router.get("/me", async (req, res) => {
    const user = req.user;
    try {
        const employee = await db_1.default.employee.findUnique({
            where: { employeeId: user.employeeId },
            select: { employeeId: true, name: true, role: true, incentiveRate: true },
        });
        if (!employee) {
            res.status(404).json({ error: "NOT_FOUND" });
            return;
        }
        const data = await calcIncentive(employee.employeeId, employee.incentiveRate);
        res.json({ ...employee, ...data });
    }
    catch (err) {
        console.error("[Backend] GET /incentives/me error:", err);
        res.status(500).json({ error: "INTERNAL_ERROR" });
    }
});
exports.default = router;

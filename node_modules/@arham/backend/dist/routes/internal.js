"use strict";
/**
 * Internal notification endpoint — called by sync-worker to push SSE events.
 *
 * GET /api/internal/employees — Internal app employee data
 * GET /api/internal/mappings  — Internal app mappings
 * POST /api/internal/notify   — Sync-worker broadcasts notification (internal only)
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = __importDefault(require("../db"));
const sse_1 = require("../sse");
const router = (0, express_1.Router)();
// Internal employees (no auth required — this simulates the "internal app API")
router.get("/employees", async (_req, res) => {
    try {
        const employees = await db_1.default.employee.findMany({
            orderBy: { employeeId: "asc" },
            select: {
                employeeId: true,
                name: true,
                email: true,
                role: true,
                incentiveRate: true,
            },
        });
        res.json({ employees });
    }
    catch (err) {
        console.error("[Internal] GET /employees error:", err);
        res.status(500).json({ error: "INTERNAL_ERROR" });
    }
});
// Internal mappings
router.get("/mappings", async (_req, res) => {
    try {
        const mappings = await db_1.default.employeeClientMapping.findMany({
            select: { employeeId: true, clientId: true },
            orderBy: { employeeId: "asc" },
        });
        res.json({ mappings });
    }
    catch (err) {
        console.error("[Internal] GET /mappings error:", err);
        res.status(500).json({ error: "INTERNAL_ERROR" });
    }
});
// Sync-worker calls this to broadcast an SSE event to connected browsers
// This endpoint should not be exposed to the public internet in production
router.post("/notify", (req, res) => {
    const event = req.body;
    if (!event || !event.type) {
        res.status(400).json({ error: "INVALID_EVENT" });
        return;
    }
    (0, sse_1.broadcastEvent)(event);
    res.json({ ok: true });
});
exports.default = router;

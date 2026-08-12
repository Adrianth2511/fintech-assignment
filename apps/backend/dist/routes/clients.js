"use strict";
/**
 * GET /api/clients
 *
 * - Management: all clients with RM mapping
 * - RM/Employee: only their mapped clients (enforced in backend, not just frontend)
 *
 * Server-side pagination prevents loading all 500+ records into the browser.
 * This endpoint NEVER calls BSE — it reads from PostgreSQL only.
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
router.get("/", async (req, res) => {
    const user = req.user;
    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "20"), 10)));
    const skip = (page - 1) * limit;
    const search = String(req.query.search || "").trim();
    try {
        // Build where clause
        const whereBase = search.length > 0
            ? {
                OR: [
                    { name: { contains: search, mode: "insensitive" } },
                    { clientId: { contains: search, mode: "insensitive" } },
                    { email: { contains: search, mode: "insensitive" } },
                ],
            }
            : {};
        const where = user.role === "MANAGEMENT"
            ? whereBase
            : {
                ...whereBase,
                mappings: {
                    some: { employeeId: user.employeeId },
                },
            };
        const [clients, total] = await Promise.all([
            db_1.default.client.findMany({
                where,
                skip,
                take: limit,
                orderBy: { clientId: "asc" },
                select: {
                    clientId: true,
                    name: true,
                    email: true,
                    phone: true,
                    panMasked: true,
                    status: true,
                    createdAt: true,
                    mappings: {
                        select: {
                            employee: {
                                select: { employeeId: true, name: true },
                            },
                        },
                        take: 1,
                    },
                },
            }),
            db_1.default.client.count({ where }),
        ]);
        res.json({
            clients: clients.map((c) => ({
                ...c,
                rmName: c.mappings[0]?.employee?.name ?? null,
                rmId: c.mappings[0]?.employee?.employeeId ?? null,
                mappings: undefined,
            })),
            total,
            page,
            limit,
            hasMore: skip + limit < total,
        });
    }
    catch (err) {
        console.error("[Backend] GET /clients error:", err);
        res.status(500).json({ error: "INTERNAL_ERROR" });
    }
});
// GET /api/clients/my — explicitly "My Clients" for current employee
router.get("/my", async (req, res) => {
    const user = req.user;
    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "20"), 10)));
    const skip = (page - 1) * limit;
    try {
        const where = {
            mappings: { some: { employeeId: user.employeeId } },
        };
        const [clients, total] = await Promise.all([
            db_1.default.client.findMany({
                where,
                skip,
                take: limit,
                orderBy: { clientId: "asc" },
                select: {
                    clientId: true,
                    name: true,
                    email: true,
                    phone: true,
                    status: true,
                },
            }),
            db_1.default.client.count({ where }),
        ]);
        res.json({ clients, total, page, limit, hasMore: skip + limit < total });
    }
    catch (err) {
        console.error("[Backend] GET /clients/my error:", err);
        res.status(500).json({ error: "INTERNAL_ERROR" });
    }
});
exports.default = router;

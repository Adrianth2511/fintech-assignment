/**
 * Internal notification endpoint — called by sync-worker to push SSE events.
 *
 * GET /api/internal/employees — Internal app employee data
 * GET /api/internal/mappings  — Internal app mappings
 * POST /api/internal/notify   — Sync-worker broadcasts notification (internal only)
 */

import { Router, Request, Response } from "express";
import prisma from "../db";
import { broadcastEvent } from "../sse";
import { SseEvent } from "@arham/shared";

const router = Router();

// Internal employees (no auth required — this simulates the "internal app API")
router.get("/employees", async (_req: Request, res: Response) => {
  try {
    const employees = await prisma.employee.findMany({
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
  } catch (err) {
    console.error("[Internal] GET /employees error:", err);
    res.status(500).json({ error: "INTERNAL_ERROR" });
  }
});

// Internal mappings
router.get("/mappings", async (_req: Request, res: Response) => {
  try {
    const mappings = await prisma.employeeClientMapping.findMany({
      select: { employeeId: true, clientId: true },
      orderBy: { employeeId: "asc" },
    });
    res.json({ mappings });
  } catch (err) {
    console.error("[Internal] GET /mappings error:", err);
    res.status(500).json({ error: "INTERNAL_ERROR" });
  }
});

// Sync-worker calls this to broadcast an SSE event to connected browsers
// This endpoint should not be exposed to the public internet in production
router.post("/notify", (req: Request, res: Response) => {
  const event = req.body as SseEvent;
  if (!event || !event.type) {
    res.status(400).json({ error: "INVALID_EVENT" });
    return;
  }
  broadcastEvent(event);
  res.json({ ok: true });
});

export default router;

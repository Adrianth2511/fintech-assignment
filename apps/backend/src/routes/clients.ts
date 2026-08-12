/**
 * GET /api/clients
 *
 * - Management: all clients with RM mapping
 * - RM/Employee: only their mapped clients (enforced in backend, not just frontend)
 *
 * Server-side pagination prevents loading all 500+ records into the browser.
 * This endpoint NEVER calls BSE — it reads from PostgreSQL only.
 */

import { Router, Request, Response } from "express";
import prisma from "../db";
import { authenticate } from "../middleware/auth";

const router = Router();
router.use(authenticate);

router.get("/", async (req: Request, res: Response) => {
  const user = req.user!;
  const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "20"), 10)));
  const skip = (page - 1) * limit;
  const search = String(req.query.search || "").trim();

  try {
    // Build where clause
    const whereBase =
      search.length > 0
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { clientId: { contains: search, mode: "insensitive" as const } },
              { email: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {};

    const where =
      user.role === "MANAGEMENT"
        ? whereBase
        : {
            ...whereBase,
            mappings: {
              some: { employeeId: user.employeeId },
            },
          };

    const [clients, total] = await Promise.all([
      prisma.client.findMany({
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
      prisma.client.count({ where }),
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
  } catch (err) {
    console.error("[Backend] GET /clients error:", err);
    res.status(500).json({ error: "INTERNAL_ERROR" });
  }
});

// GET /api/clients/my — explicitly "My Clients" for current employee
router.get("/my", async (req: Request, res: Response) => {
  const user = req.user!;
  const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "20"), 10)));
  const skip = (page - 1) * limit;

  try {
    const where = {
      mappings: { some: { employeeId: user.employeeId } },
    };

    const [clients, total] = await Promise.all([
      prisma.client.findMany({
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
      prisma.client.count({ where }),
    ]);

    res.json({ clients, total, page, limit, hasMore: skip + limit < total });
  } catch (err) {
    console.error("[Backend] GET /clients/my error:", err);
    res.status(500).json({ error: "INTERNAL_ERROR" });
  }
});

export default router;

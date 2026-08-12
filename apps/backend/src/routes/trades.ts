/**
 * GET /api/trades
 *
 * Supports server-side filtering:
 *  - clientId
 *  - from (date)
 *  - to (date)
 *  - page / limit
 *
 * Authorization:
 *  - Management: any client
 *  - RM/Employee: only trades for their mapped clients
 *
 * Uses indexed columns (clientId, tradeDate) for fast queries.
 * This endpoint NEVER calls BSE.
 */

import { Router, Request, Response } from "express";
import prisma from "../db";
import { authenticate } from "../middleware/auth";

const router = Router();
router.use(authenticate);

router.get("/", async (req: Request, res: Response) => {
  const user = req.user!;
  const { clientId, from, to } = req.query as Record<string, string>;
  const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "20"), 10)));
  const skip = (page - 1) * limit;

  try {
    // Build date filter
    const dateFilter: Record<string, Date> = {};
    if (from) dateFilter.gte = new Date(from);
    if (to) {
      const toDate = new Date(to);
      toDate.setHours(23, 59, 59, 999);
      dateFilter.lte = toDate;
    }

    // For non-management, we must constrain to their mapped clients
    let allowedClientIds: string[] | null = null;
    if (user.role !== "MANAGEMENT") {
      const mappings = await prisma.employeeClientMapping.findMany({
        where: { employeeId: user.employeeId },
        select: { clientId: true },
      });
      allowedClientIds = mappings.map((m) => m.clientId);
    }

    const where: Record<string, unknown> = {};
    if (clientId) {
      // Verify this client is in allowedClientIds if restricted
      if (allowedClientIds && !allowedClientIds.includes(clientId)) {
        res.status(403).json({ error: "FORBIDDEN", message: "Not your client" });
        return;
      }
      where.clientId = clientId;
    } else if (allowedClientIds) {
      where.clientId = { in: allowedClientIds };
    }

    if (Object.keys(dateFilter).length > 0) {
      where.tradeDate = dateFilter;
    }

    const [trades, total] = await Promise.all([
      prisma.trade.findMany({
        where,
        skip,
        take: limit,
        orderBy: { tradeDate: "desc" },
        select: {
          tradeId: true,
          clientId: true,
          tradeDate: true,
          symbol: true,
          side: true,
          quantity: true,
          price: true,
          brokerage: true,
          client: { select: { name: true } },
        },
      }),
      prisma.trade.count({ where }),
    ]);

    res.json({
      trades: trades.map((t) => ({
        ...t,
        clientName: t.client.name,
        client: undefined,
      })),
      total,
      page,
      limit,
      hasMore: skip + limit < total,
    });
  } catch (err) {
    console.error("[Backend] GET /trades error:", err);
    res.status(500).json({ error: "INTERNAL_ERROR" });
  }
});

export default router;

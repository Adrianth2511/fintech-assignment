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

import { Router, Request, Response } from "express";
import prisma from "../db";
import { authenticate } from "../middleware/auth";

const router = Router();
router.use(authenticate);

// Helper: calculate incentive for a single employee
async function calcIncentive(employeeId: string, incentiveRate: number) {
  // Get all mapped client IDs
  const mappings = await prisma.employeeClientMapping.findMany({
    where: { employeeId },
    select: { clientId: true },
  });

  if (mappings.length === 0) {
    return { totalBrokerage: 0, incentive: 0, clientCount: 0 };
  }

  const clientIds = mappings.map((m) => m.clientId);

  // Aggregate brokerage in one SQL query (uses clientId index)
  const result = await prisma.trade.aggregate({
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
router.get("/", async (req: Request, res: Response) => {
  const user = req.user!;

  if (user.role !== "MANAGEMENT") {
    res.status(403).json({ error: "FORBIDDEN", message: "Use /api/incentives/me for your own incentive" });
    return;
  }

  try {
    const employees = await prisma.employee.findMany({
      orderBy: { employeeId: "asc" },
      select: { employeeId: true, name: true, role: true, incentiveRate: true },
    });

    const results = await Promise.all(
      employees.map(async (emp) => {
        const data = await calcIncentive(emp.employeeId, emp.incentiveRate);
        return { ...emp, ...data };
      })
    );

    res.json({ incentives: results });
  } catch (err) {
    console.error("[Backend] GET /incentives error:", err);
    res.status(500).json({ error: "INTERNAL_ERROR" });
  }
});

// Employee sees only their own
router.get("/me", async (req: Request, res: Response) => {
  const user = req.user!;

  try {
    const employee = await prisma.employee.findUnique({
      where: { employeeId: user.employeeId },
      select: { employeeId: true, name: true, role: true, incentiveRate: true },
    });

    if (!employee) {
      res.status(404).json({ error: "NOT_FOUND" });
      return;
    }

    const data = await calcIncentive(employee.employeeId, employee.incentiveRate);
    res.json({ ...employee, ...data });
  } catch (err) {
    console.error("[Backend] GET /incentives/me error:", err);
    res.status(500).json({ error: "INTERNAL_ERROR" });
  }
});

export default router;

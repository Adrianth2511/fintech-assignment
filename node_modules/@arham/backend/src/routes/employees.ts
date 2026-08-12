/**
 * GET /api/employees
 *
 * Management only — returns all employees with client count.
 * Uses a single aggregated query (join + count) for efficiency.
 */

import { Router, Request, Response } from "express";
import prisma from "../db";
import { authenticate, requireManagement } from "../middleware/auth";

const router = Router();
router.use(authenticate);

router.get("/", requireManagement, async (_req: Request, res: Response) => {
  try {
    const employees = await prisma.employee.findMany({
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
  } catch (err) {
    console.error("[Backend] GET /employees error:", err);
    res.status(500).json({ error: "INTERNAL_ERROR" });
  }
});

export default router;

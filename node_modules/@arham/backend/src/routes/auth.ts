/**
 * POST /api/auth/login
 *
 * Returns a JWT on successful authentication.
 * The JWT embeds employeeId and role so the backend can authorize
 * subsequent requests without a database lookup per request.
 */

import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import prisma from "../db";
import { config } from "../config";

const router = Router();

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post("/login", async (req: Request, res: Response) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "VALIDATION_ERROR", details: parsed.error.flatten() });
    return;
  }

  const { email, password } = parsed.data;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      include: { employee: true },
    });

    if (!user || !user.employee) {
      res.status(401).json({ error: "INVALID_CREDENTIALS" });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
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

    const token = jwt.sign(payload, config.jwtSecret, {
      expiresIn: config.jwtExpiresIn,
    } as jwt.SignOptions);

    res.json({
      token,
      user: {
        employeeId: user.employee.employeeId,
        name: user.employee.name,
        email: user.email,
        role: user.employee.role,
      },
    });
  } catch (err) {
    console.error("[Auth] Login error:", err);
    res.status(500).json({ error: "INTERNAL_ERROR" });
  }
});

export default router;

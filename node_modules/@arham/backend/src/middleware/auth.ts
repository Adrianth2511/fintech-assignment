/**
 * JWT authentication middleware.
 *
 * Adds req.user = { userId, employeeId, role } for downstream handlers.
 * Backend always enforces authorization — frontend role checks are supplementary only.
 */

import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config";
import { Role } from "@arham/shared";

export interface AuthUser {
  userId: string;
  employeeId: string;
  role: Role;
  email: string;
}

// Extend Express Request
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "UNAUTHORIZED", message: "Missing or invalid token" });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, config.jwtSecret) as AuthUser;
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: "UNAUTHORIZED", message: "Token expired or invalid" });
  }
}

export function requireManagement(req: Request, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== "MANAGEMENT") {
    res.status(403).json({ error: "FORBIDDEN", message: "Management only" });
    return;
  }
  next();
}

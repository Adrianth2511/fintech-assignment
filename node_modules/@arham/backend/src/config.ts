/**
 * Centralised configuration.
 * All environment variables are read once here and exported as typed constants.
 */
import dotenv from "dotenv";
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || "4000", 10),
  databaseUrl: process.env.DATABASE_URL || "",
  jwtSecret: process.env.JWT_SECRET || "change-me-in-production",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "8h",
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173,http://localhost:5174,http://localhost:4173",
  nodeEnv: process.env.NODE_ENV || "development",
} as const;

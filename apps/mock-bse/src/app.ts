import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import clientsRouter from "./routes/clients";
import tradesRouter from "./routes/trades";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Health check
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "mock-bse",
    delayMs: process.env.BSE_DELAY_MS || "0",
    failureRate: process.env.BSE_FAILURE_RATE || "0.20",
    forceFail: process.env.BSE_FORCE_FAIL || "unset",
  });
});

app.use("/api/clients", clientsRouter);
app.use("/api/trades", tradesRouter);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: "NOT_FOUND" });
});

// Global error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[BSE] Unhandled error:", err.message);
  res.status(500).json({ error: "INTERNAL_ERROR", message: err.message });
});

export default app;

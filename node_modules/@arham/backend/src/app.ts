import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { config } from "./config";
import authRouter from "./routes/auth";
import clientsRouter from "./routes/clients";
import tradesRouter from "./routes/trades";
import employeesRouter from "./routes/employees";
import incentivesRouter from "./routes/incentives";
import eventsRouter from "./routes/events";
import adminRouter from "./routes/admin";
import internalRouter from "./routes/internal";

const app = express();

// Security headers
app.use(helmet());

// CORS
const allowedOrigins = config.corsOrigin
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json());

// Rate limiting — generous for demo, tighter for production
const limiter = rateLimit({
  windowMs: 60_000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "backend" });
});

// Routes
app.use("/api/auth", authRouter);
app.use("/api/clients", clientsRouter);
app.use("/api/trades", tradesRouter);
app.use("/api/employees", employeesRouter);
app.use("/api/incentives", incentivesRouter);
app.use("/api/events", eventsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/internal", internalRouter);

// 404
app.use((_req, res) => {
  res.status(404).json({ error: "NOT_FOUND" });
});

// Global error handler — never crash from a single failed request
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[Backend] Unhandled error:", err.message);
  res.status(500).json({ error: "INTERNAL_ERROR" });
});

export default app;

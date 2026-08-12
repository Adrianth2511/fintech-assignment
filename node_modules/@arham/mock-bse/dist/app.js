"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const clients_1 = __importDefault(require("./routes/clients"));
const trades_1 = __importDefault(require("./routes/trades"));
dotenv_1.default.config();
const app = (0, express_1.default)();
app.use((0, cors_1.default)());
app.use(express_1.default.json());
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
app.use("/api/clients", clients_1.default);
app.use("/api/trades", trades_1.default);
// 404 handler
app.use((_req, res) => {
    res.status(404).json({ error: "NOT_FOUND" });
});
// Global error handler
app.use((err, _req, res, _next) => {
    console.error("[BSE] Unhandled error:", err.message);
    res.status(500).json({ error: "INTERNAL_ERROR", message: err.message });
});
exports.default = app;

"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const config_1 = require("./config");
const auth_1 = __importDefault(require("./routes/auth"));
const clients_1 = __importDefault(require("./routes/clients"));
const trades_1 = __importDefault(require("./routes/trades"));
const employees_1 = __importDefault(require("./routes/employees"));
const incentives_1 = __importDefault(require("./routes/incentives"));
const events_1 = __importDefault(require("./routes/events"));
const admin_1 = __importDefault(require("./routes/admin"));
const internal_1 = __importDefault(require("./routes/internal"));
const app = (0, express_1.default)();
// Security headers
app.use((0, helmet_1.default)());
// CORS
app.use((0, cors_1.default)({
    origin: config_1.config.corsOrigin,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use(express_1.default.json());
// Rate limiting — generous for demo, tighter for production
const limiter = (0, express_rate_limit_1.default)({
    windowMs: 60000,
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
app.use("/api/auth", auth_1.default);
app.use("/api/clients", clients_1.default);
app.use("/api/trades", trades_1.default);
app.use("/api/employees", employees_1.default);
app.use("/api/incentives", incentives_1.default);
app.use("/api/events", events_1.default);
app.use("/api/admin", admin_1.default);
app.use("/api/internal", internal_1.default);
// 404
app.use((_req, res) => {
    res.status(404).json({ error: "NOT_FOUND" });
});
// Global error handler — never crash from a single failed request
app.use((err, _req, res, _next) => {
    console.error("[Backend] Unhandled error:", err.message);
    res.status(500).json({ error: "INTERNAL_ERROR" });
});
exports.default = app;

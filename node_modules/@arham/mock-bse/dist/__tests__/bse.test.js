"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const supertest_1 = __importDefault(require("supertest"));
const app_1 = __importDefault(require("../app"));
// No delay for tests
process.env.BSE_DELAY_MS = "0";
describe("Mock BSE API — /api/clients", () => {
    it("returns 200 with client list when failure disabled", async () => {
        process.env.BSE_FORCE_FAIL = "false";
        const res = await (0, supertest_1.default)(app_1.default).get("/api/clients");
        expect(res.status).toBe(200);
        expect(res.body.clients).toBeDefined();
        expect(Array.isArray(res.body.clients)).toBe(true);
        expect(res.body.clients.length).toBeGreaterThan(100);
    });
    it("client has required fields", async () => {
        process.env.BSE_FORCE_FAIL = "false";
        const res = await (0, supertest_1.default)(app_1.default).get("/api/clients");
        expect(res.status).toBe(200);
        const c = res.body.clients[0];
        expect(c).toHaveProperty("clientId");
        expect(c).toHaveProperty("name");
        expect(c).toHaveProperty("email");
        expect(c).toHaveProperty("phone");
        expect(c).toHaveProperty("panMasked");
        expect(c).toHaveProperty("status");
        expect(c).toHaveProperty("createdAt");
    });
    it("returns 500 with error detail when force-failed", async () => {
        process.env.BSE_FORCE_FAIL = "true";
        const res = await (0, supertest_1.default)(app_1.default).get("/api/clients");
        expect(res.status).toBe(500);
        expect(res.body.error).toBe("BSE_MID_PULL_FAILURE");
        expect(typeof res.body.processedCount).toBe("number");
        process.env.BSE_FORCE_FAIL = "false";
    });
    it("returns expected deterministic data", async () => {
        process.env.BSE_FORCE_FAIL = "false";
        const res = await (0, supertest_1.default)(app_1.default).get("/api/clients");
        expect(res.status).toBe(200);
        expect(res.body.clients[0].clientId).toBe("C0001");
    });
});
describe("Mock BSE API — /api/trades", () => {
    beforeEach(() => {
        process.env.BSE_FORCE_FAIL = "false";
        process.env.BSE_DELAY_MS = "0";
    });
    it("returns paginated trades", async () => {
        const res = await (0, supertest_1.default)(app_1.default).get("/api/trades?page=1&limit=10");
        expect(res.status).toBe(200);
        expect(res.body.trades.length).toBeLessThanOrEqual(10);
        expect(res.body.page).toBe(1);
        expect(res.body.total).toBeGreaterThan(0);
    });
    it("filters by clientId", async () => {
        const res = await (0, supertest_1.default)(app_1.default).get("/api/trades?clientId=C0001&page=1&limit=100");
        expect(res.status).toBe(200);
        const allMatch = res.body.trades.every((t) => t.clientId === "C0001");
        expect(allMatch).toBe(true);
    });
    it("filters by date range", async () => {
        const res = await (0, supertest_1.default)(app_1.default).get("/api/trades?from=2025-01-01&to=2025-12-31");
        expect(res.status).toBe(200);
        const allInRange = res.body.trades.every((t) => {
            const d = new Date(t.tradeDate);
            return d >= new Date("2025-01-01") && d <= new Date("2025-12-31T23:59:59");
        });
        expect(allInRange).toBe(true);
    });
    it("trade has required fields", async () => {
        const res = await (0, supertest_1.default)(app_1.default).get("/api/trades?page=1&limit=1");
        expect(res.status).toBe(200);
        const t = res.body.trades[0];
        expect(t).toHaveProperty("tradeId");
        expect(t).toHaveProperty("clientId");
        expect(t).toHaveProperty("tradeDate");
        expect(t).toHaveProperty("symbol");
        expect(t).toHaveProperty("side");
        expect(t).toHaveProperty("quantity");
        expect(t).toHaveProperty("price");
        expect(t).toHaveProperty("brokerage");
    });
    it("returns 500 on forced failure", async () => {
        process.env.BSE_FORCE_FAIL = "true";
        const res = await (0, supertest_1.default)(app_1.default).get("/api/trades");
        expect(res.status).toBe(500);
        expect(res.body.error).toBe("BSE_MID_PULL_FAILURE");
        process.env.BSE_FORCE_FAIL = "false";
    });
    it("hasMore is true when more pages exist", async () => {
        const res = await (0, supertest_1.default)(app_1.default).get("/api/trades?page=1&limit=5");
        expect(res.status).toBe(200);
        expect(res.body.hasMore).toBe(true);
    });
});
describe("Mock BSE API — health check", () => {
    it("returns ok status", async () => {
        const res = await (0, supertest_1.default)(app_1.default).get("/health");
        expect(res.status).toBe(200);
        expect(res.body.status).toBe("ok");
    });
});

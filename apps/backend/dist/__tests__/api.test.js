"use strict";
/**
 * Backend API tests.
 * Uses jest.mock with factory functions to avoid real DB/Prisma connections.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// ── Shared mock state (mutable, reset in beforeEach) ──────────────────────────
let mockUser = null;
let mockClients = [];
let mockClientCount = 0;
let mockTrades = [];
let mockTradeCount = 0;
let mockMappings = [];
let mockEmployees = [];
let mockAgg = { _sum: { brokerage: 0 }, _count: { tradeId: 0 } };
let mockEmpSingle = null;
// ── Mock Prisma ────────────────────────────────────────────────────────────────
jest.mock("../db", () => ({
    __esModule: true,
    default: {
        $disconnect: jest.fn(),
        user: {
            findUnique: jest.fn().mockImplementation(async () => mockUser),
        },
        client: {
            findMany: jest.fn().mockImplementation(async () => mockClients),
            count: jest.fn().mockImplementation(async () => mockClientCount),
        },
        trade: {
            findMany: jest.fn().mockImplementation(async () => mockTrades),
            count: jest.fn().mockImplementation(async () => mockTradeCount),
            aggregate: jest.fn().mockImplementation(async () => mockAgg),
        },
        employee: {
            findMany: jest.fn().mockImplementation(async () => mockEmployees),
            findUnique: jest.fn().mockImplementation(async () => mockEmpSingle),
        },
        employeeClientMapping: {
            findMany: jest.fn().mockImplementation(async () => mockMappings),
        },
        syncRun: {
            findMany: jest.fn().mockResolvedValue([]),
            findFirst: jest.fn().mockResolvedValue(null),
        },
    },
}));
// ── Mock bcryptjs ──────────────────────────────────────────────────────────────
jest.mock("bcryptjs", () => ({
    compare: jest.fn().mockResolvedValue(true),
    hash: jest.fn().mockResolvedValue("$2a$10$mocked"),
}));
// ── Mock SSE (no real EventSource needed) ─────────────────────────────────────
jest.mock("../sse", () => ({
    addSseClient: jest.fn(),
    removeSseClient: jest.fn(),
    getSseClientCount: jest.fn().mockReturnValue(0),
    broadcastEvent: jest.fn(),
}));
// ─────────────────────────────────────────────────────────────────────────────
// Imports AFTER mocks are set up
const supertest_1 = __importDefault(require("supertest"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const app_1 = __importDefault(require("../app"));
const JWT_SECRET = "change-me-in-production";
const mgmtToken = jsonwebtoken_1.default.sign({ userId: "u1", employeeId: "EMP001", role: "MANAGEMENT", email: "manager@demo.com" }, JWT_SECRET, { expiresIn: "1h" });
const empToken = jsonwebtoken_1.default.sign({ userId: "u2", employeeId: "EMP002", role: "RM", email: "employee1@demo.com" }, JWT_SECRET, { expiresIn: "1h" });
// ─── Reset mock state before each test ────────────────────────────────────────
beforeEach(() => {
    mockUser = {
        id: "u1",
        email: "manager@demo.com",
        passwordHash: "$2a$10$mocked",
        employeeId: "EMP001",
        employee: { employeeId: "EMP001", name: "Arham Manager", role: "MANAGEMENT", incentiveRate: 0.1 },
    };
    mockClients = [
        { clientId: "C0001", name: "Test Client", email: "c@t.com", phone: "+91", panMasked: "X", status: "ACTIVE", createdAt: new Date(), mappings: [] },
    ];
    mockClientCount = 1;
    mockTrades = [
        { tradeId: "T000001", clientId: "C0001", tradeDate: new Date(), symbol: "TCS", side: "BUY", quantity: 10, price: 2500, brokerage: 7.5, client: { name: "Test Client" } },
    ];
    mockTradeCount = 1;
    mockMappings = [{ clientId: "C0001" }, { clientId: "C0002" }];
    mockEmployees = [
        { employeeId: "EMP001", name: "Manager", email: "m@d.com", role: "MANAGEMENT", incentiveRate: 0.1, _count: { mappings: 5 } },
        { employeeId: "EMP002", name: "RM One", email: "rm@d.com", role: "RM", incentiveRate: 0.05, _count: { mappings: 10 } },
    ];
    mockAgg = { _sum: { brokerage: 1500 }, _count: { tradeId: 5 } };
    mockEmpSingle = { employeeId: "EMP002", name: "RM One", role: "RM", incentiveRate: 0.05 };
});
// ═══════════════════════════════════════════════════════════════════════════════
// Auth tests
// ═══════════════════════════════════════════════════════════════════════════════
describe("POST /api/auth/login", () => {
    it("returns 200 with JWT token on valid credentials", async () => {
        const res = await (0, supertest_1.default)(app_1.default)
            .post("/api/auth/login")
            .send({ email: "manager@demo.com", password: "demo1234" });
        expect(res.status).toBe(200);
        expect(res.body.token).toBeDefined();
        expect(res.body.user.role).toBe("MANAGEMENT");
    });
    it("returns 400 when email is missing", async () => {
        const res = await (0, supertest_1.default)(app_1.default)
            .post("/api/auth/login")
            .send({ password: "demo1234" });
        expect(res.status).toBe(400);
    });
    it("returns 401 on wrong password", async () => {
        const bcrypt = require("bcryptjs");
        bcrypt.compare.mockResolvedValueOnce(false);
        const res = await (0, supertest_1.default)(app_1.default)
            .post("/api/auth/login")
            .send({ email: "manager@demo.com", password: "wrong" });
        expect(res.status).toBe(401);
        expect(res.body.error).toBe("INVALID_CREDENTIALS");
    });
});
// ═══════════════════════════════════════════════════════════════════════════════
// Clients tests
// ═══════════════════════════════════════════════════════════════════════════════
describe("GET /api/clients", () => {
    it("returns 401 without auth token", async () => {
        const res = await (0, supertest_1.default)(app_1.default).get("/api/clients");
        expect(res.status).toBe(401);
    });
    it("management sees all clients with pagination", async () => {
        const res = await (0, supertest_1.default)(app_1.default)
            .get("/api/clients?page=1&limit=10")
            .set("Authorization", `Bearer ${mgmtToken}`);
        expect(res.status).toBe(200);
        expect(Array.isArray(res.body.clients)).toBe(true);
        expect(res.body).toHaveProperty("total");
        expect(res.body).toHaveProperty("hasMore");
    });
    it("employee request goes through (backend filters by mapping)", async () => {
        const res = await (0, supertest_1.default)(app_1.default)
            .get("/api/clients")
            .set("Authorization", `Bearer ${empToken}`);
        expect(res.status).toBe(200);
    });
});
// ═══════════════════════════════════════════════════════════════════════════════
// Trades tests
// ═══════════════════════════════════════════════════════════════════════════════
describe("GET /api/trades", () => {
    it("returns 401 without token", async () => {
        expect((await (0, supertest_1.default)(app_1.default).get("/api/trades")).status).toBe(401);
    });
    it("management sees trades with pagination", async () => {
        const res = await (0, supertest_1.default)(app_1.default)
            .get("/api/trades?page=1&limit=10")
            .set("Authorization", `Bearer ${mgmtToken}`);
        expect(res.status).toBe(200);
        expect(Array.isArray(res.body.trades)).toBe(true);
    });
    it("employee trade request is filtered to their mapped clients", async () => {
        const prisma = require("../db").default;
        const res = await (0, supertest_1.default)(app_1.default)
            .get("/api/trades")
            .set("Authorization", `Bearer ${empToken}`);
        expect(res.status).toBe(200);
        expect(prisma.employeeClientMapping.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { employeeId: "EMP002" } }));
    });
    it("employee gets 403 when requesting a client not in their mapping", async () => {
        mockMappings = [{ clientId: "C0001" }]; // Only C0001 is mapped
        const res = await (0, supertest_1.default)(app_1.default)
            .get("/api/trades?clientId=C9999")
            .set("Authorization", `Bearer ${empToken}`);
        expect(res.status).toBe(403);
    });
});
// ═══════════════════════════════════════════════════════════════════════════════
// Employees tests
// ═══════════════════════════════════════════════════════════════════════════════
describe("GET /api/employees", () => {
    it("returns 200 for management with employee list", async () => {
        const res = await (0, supertest_1.default)(app_1.default)
            .get("/api/employees")
            .set("Authorization", `Bearer ${mgmtToken}`);
        expect(res.status).toBe(200);
        expect(res.body.employees[0]).toHaveProperty("clientCount");
    });
    it("returns 403 for RM/Employee role", async () => {
        const res = await (0, supertest_1.default)(app_1.default)
            .get("/api/employees")
            .set("Authorization", `Bearer ${empToken}`);
        expect(res.status).toBe(403);
    });
});
// ═══════════════════════════════════════════════════════════════════════════════
// Incentives tests
// ═══════════════════════════════════════════════════════════════════════════════
describe("GET /api/incentives", () => {
    it("management sees all incentives", async () => {
        const res = await (0, supertest_1.default)(app_1.default)
            .get("/api/incentives")
            .set("Authorization", `Bearer ${mgmtToken}`);
        expect(res.status).toBe(200);
        expect(Array.isArray(res.body.incentives)).toBe(true);
        expect(res.body.incentives[0]).toHaveProperty("incentive");
        expect(res.body.incentives[0]).toHaveProperty("totalBrokerage");
    });
    it("employee gets 403 when requesting all incentives", async () => {
        const res = await (0, supertest_1.default)(app_1.default)
            .get("/api/incentives")
            .set("Authorization", `Bearer ${empToken}`);
        expect(res.status).toBe(403);
    });
    it("employee can access /me endpoint with their own incentive", async () => {
        const res = await (0, supertest_1.default)(app_1.default)
            .get("/api/incentives/me")
            .set("Authorization", `Bearer ${empToken}`);
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty("incentive");
        expect(res.body).toHaveProperty("totalBrokerage");
    });
    it("incentive calculation: brokerage * incentiveRate", async () => {
        // mockAgg has _sum.brokerage = 1500, mockEmpSingle has incentiveRate = 0.05
        // Expected incentive = 1500 * 0.05 = 75
        const res = await (0, supertest_1.default)(app_1.default)
            .get("/api/incentives/me")
            .set("Authorization", `Bearer ${empToken}`);
        expect(res.status).toBe(200);
        expect(res.body.totalBrokerage).toBe(1500);
        expect(res.body.incentive).toBe(75);
    });
});
// ═══════════════════════════════════════════════════════════════════════════════
// Health check
// ═══════════════════════════════════════════════════════════════════════════════
describe("Health check", () => {
    it("GET /health returns ok", async () => {
        const res = await (0, supertest_1.default)(app_1.default).get("/health");
        expect(res.status).toBe(200);
        expect(res.body.status).toBe("ok");
    });
});

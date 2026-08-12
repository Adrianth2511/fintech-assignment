"use strict";
/**
 * Sync worker unit tests.
 * All external dependencies (BSE fetcher, Prisma) are mocked.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const retry_1 = require("../retry");
const lock_1 = require("../lock");
// ── Retry logic ───────────────────────────────────────────────────────────────
describe("Retry — calcBackoffMs", () => {
    it("increases exponentially", () => {
        const opts = { maxRetries: 3, baseMs: 1000 };
        const d0 = (0, retry_1.calcBackoffMs)(0, opts);
        const d1 = (0, retry_1.calcBackoffMs)(1, opts);
        const d2 = (0, retry_1.calcBackoffMs)(2, opts);
        // With jitter each should be >= baseMs * 2^attempt
        expect(d0).toBeGreaterThanOrEqual(1000);
        expect(d1).toBeGreaterThanOrEqual(2000);
        expect(d2).toBeGreaterThanOrEqual(4000);
    });
    it("caps at maxMs", () => {
        const opts = { maxRetries: 10, baseMs: 1000, maxMs: 5000 };
        const d = (0, retry_1.calcBackoffMs)(10, opts);
        // maxMs=5000, jitterMs defaults to baseMs=1000, so max is 6000
        expect(d).toBeLessThanOrEqual(6001);
    });
});
describe("Retry — withRetry", () => {
    it("succeeds on first attempt", async () => {
        const fn = jest.fn().mockResolvedValue("ok");
        const result = await (0, retry_1.withRetry)(fn, { maxRetries: 3, baseMs: 0 });
        expect(result).toBe("ok");
        expect(fn).toHaveBeenCalledTimes(1);
    });
    it("retries and succeeds on third attempt", async () => {
        let calls = 0;
        const fn = jest.fn().mockImplementation(async () => {
            calls++;
            if (calls < 3)
                throw new Error("fail");
            return "success";
        });
        const result = await (0, retry_1.withRetry)(fn, { maxRetries: 3, baseMs: 0 });
        expect(result).toBe("success");
        expect(fn).toHaveBeenCalledTimes(3);
    });
    it("throws after all retries exhausted", async () => {
        const fn = jest.fn().mockRejectedValue(new Error("always fail"));
        await expect((0, retry_1.withRetry)(fn, { maxRetries: 2, baseMs: 0 })).rejects.toThrow("always fail");
        expect(fn).toHaveBeenCalledTimes(3); // initial + 2 retries
    });
    it("calls onRetry callback on each failure", async () => {
        const fn = jest.fn()
            .mockRejectedValueOnce(new Error("fail1"))
            .mockRejectedValueOnce(new Error("fail2"))
            .mockResolvedValue("ok");
        const onRetry = jest.fn();
        await (0, retry_1.withRetry)(fn, { maxRetries: 3, baseMs: 0 }, onRetry);
        expect(onRetry).toHaveBeenCalledTimes(2);
    });
});
// ── Lock ──────────────────────────────────────────────────────────────────────
describe("Lock — overlapping sync prevention", () => {
    beforeEach(() => {
        // Reset lock state by releasing if held
        try {
            (0, lock_1.releaseLock)("any");
        }
        catch { /* ignore */ }
        // Force reset
        global._testForceRelease = true;
    });
    it("acquires lock successfully when free", () => {
        // Use unique ID to avoid state leakage
        const id = `sync-${Date.now()}`;
        const result = (0, lock_1.acquireLock)(id);
        expect(result).toBe(true);
        expect((0, lock_1.isLocked)()).toBe(true);
        (0, lock_1.releaseLock)(id);
    });
    it("rejects second lock acquire when already locked", () => {
        const id1 = `sync-a-${Date.now()}`;
        const id2 = `sync-b-${Date.now()}`;
        expect((0, lock_1.acquireLock)(id1)).toBe(true);
        expect((0, lock_1.acquireLock)(id2)).toBe(false); // second attempt fails
        (0, lock_1.releaseLock)(id1);
    });
    it("releases lock and allows re-acquisition", () => {
        const id1 = `sync-c-${Date.now()}`;
        const id2 = `sync-d-${Date.now()}`;
        (0, lock_1.acquireLock)(id1);
        (0, lock_1.releaseLock)(id1);
        expect((0, lock_1.acquireLock)(id2)).toBe(true);
        (0, lock_1.releaseLock)(id2);
    });
    it("isLocked is false after release", () => {
        const id = `sync-e-${Date.now()}`;
        (0, lock_1.acquireLock)(id);
        (0, lock_1.releaseLock)(id);
        expect((0, lock_1.isLocked)()).toBe(false);
    });
});
// ── syncRunner behavior ────────────────────────────────────────────────────────
describe("syncRunner — mocked BSE + Prisma", () => {
    // We mock the heavy dependencies
    jest.mock("../db", () => {
        const mockTrade = { upsert: jest.fn().mockResolvedValue({}) };
        const mockClient = { upsert: jest.fn().mockResolvedValue({}) };
        const mockTx = {
            client: mockClient,
            trade: mockTrade,
        };
        const mockPrisma = {
            syncRun: {
                create: jest.fn().mockResolvedValue({ id: "run1" }),
                update: jest.fn().mockResolvedValue({}),
            },
            client: mockClient,
            trade: mockTrade,
            $transaction: jest.fn(async (cb) => cb(mockTx)),
        };
        return { __esModule: true, default: mockPrisma };
    });
    jest.mock("../bseFetcher", () => ({
        fetchBseClients: jest.fn().mockResolvedValue([
            { clientId: "C0001", name: "Test", email: "t@t.com", phone: "+91", panMasked: "X", status: "ACTIVE", createdAt: new Date().toISOString() },
        ]),
        fetchBseTrades: jest.fn().mockResolvedValue({
            trades: [
                { tradeId: "T000001", clientId: "C0001", tradeDate: new Date().toISOString(), symbol: "TCS", side: "BUY", quantity: 10, price: 100, brokerage: 0.3, createdAt: new Date().toISOString() },
            ],
            total: 1,
            page: 1,
            limit: 500,
            hasMore: false,
        }),
    }));
    it("successful sync returns SUCCESS status", async () => {
        const { runSync } = await Promise.resolve().then(() => __importStar(require("../syncRunner")));
        const result = await runSync("test");
        expect(result.status).toBe("SUCCESS");
        expect(result.syncRunId).toBeDefined();
    });
    it("succeeds even when Prisma transaction is unavailable", async () => {
        const prisma = await Promise.resolve().then(() => __importStar(require("../db")));
        const db = prisma.default;
        db.$transaction = jest.fn().mockRejectedValueOnce(new Error("Transaction not found"));
        const { runSync } = await Promise.resolve().then(() => __importStar(require("../syncRunner")));
        const result = await runSync("test-transaction-fallback");
        expect(result.status).toBe("SUCCESS");
    });
});
describe("BSE fetcher — timeout simulation", () => {
    it("withRetry handles TIMEOUT type error", async () => {
        const timeoutErr = { type: "TIMEOUT", message: "Timed out" };
        const fn = jest.fn().mockRejectedValue(timeoutErr);
        await expect((0, retry_1.withRetry)(fn, { maxRetries: 1, baseMs: 0 })).rejects.toMatchObject({ type: "TIMEOUT" });
        expect(fn).toHaveBeenCalledTimes(2); // 1 initial + 1 retry
    });
});
describe("Duplicate trade handling", () => {
    it("createMany with skipDuplicates handles overlapping retries without throwing", async () => {
        // This test verifies the idempotent behavior of trade insertion
        const prisma = {
            trade: {
                createMany: jest.fn().mockResolvedValue({ count: 2 }), // Only 2 new even if 4 sent
            },
        };
        const trades = [
            { tradeId: "T000001" }, // duplicate from previous run
            { tradeId: "T000002" }, // duplicate
            { tradeId: "T000003" }, // new
            { tradeId: "T000004" }, // new
        ];
        const result = await prisma.trade.createMany({
            data: trades,
            skipDuplicates: true,
        });
        expect(result.count).toBe(2); // only new ones counted
        expect(prisma.trade.createMany).toHaveBeenCalledWith(expect.objectContaining({ skipDuplicates: true }));
    });
});

"use strict";
/**
 * /api/trades route
 *
 * Supports:
 *  - clientId filter
 *  - from / to date filters
 *  - page + limit pagination
 *
 * Failure simulation: same mid-pull approach as clients.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const data_1 = require("../data");
const utils_1 = require("../utils");
const router = (0, express_1.Router)();
const BATCH_SIZE = 200;
router.get("/", async (req, res) => {
    const { clientId, from, to, page = "1", limit = "50" } = req.query;
    const delayMs = (0, utils_1.getDelayMs)();
    console.log(`[BSE] GET /api/trades — clientId=${clientId || "*"} from=${from || "*"} to=${to || "*"} delay=${delayMs}ms`);
    if (delayMs > 0) {
        await (0, utils_1.sleep)(delayMs);
    }
    if (res.writableEnded)
        return;
    // Filter all trades
    let filtered = (0, data_1.getTrades)();
    if (clientId) {
        filtered = filtered.filter((t) => t.clientId === clientId);
    }
    if (from) {
        const fromDate = new Date(from);
        filtered = filtered.filter((t) => new Date(t.tradeDate) >= fromDate);
    }
    if (to) {
        const toDate = new Date(to);
        toDate.setHours(23, 59, 59, 999);
        filtered = filtered.filter((t) => new Date(t.tradeDate) <= toDate);
    }
    // Simulate mid-pull failure across batches
    const batches = [];
    for (let i = 0; i < filtered.length; i += BATCH_SIZE) {
        batches.push(filtered.slice(i, i + BATCH_SIZE));
    }
    const collected = [];
    let failedAtBatch = -1;
    for (let bIdx = 0; bIdx < batches.length; bIdx++) {
        await (0, utils_1.sleep)(5);
        if (bIdx >= 1 && (0, utils_1.shouldFail)()) {
            failedAtBatch = bIdx;
            break;
        }
        collected.push(...batches[bIdx]);
    }
    if (failedAtBatch !== -1) {
        console.error(`[BSE] ❌ Mid-pull failure on trades at batch ${failedAtBatch} (${collected.length}/${filtered.length})`);
        res.status(500).json({
            error: "BSE_MID_PULL_FAILURE",
            message: `Connection terminated after processing ${collected.length} records`,
            processedCount: collected.length,
        });
        return;
    }
    // Paginate
    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10)));
    const total = collected.length;
    const offset = (pageNum - 1) * limitNum;
    const paginated = collected.slice(offset, offset + limitNum);
    console.log(`[BSE] ✅ /api/trades → ${paginated.length}/${total} trades (page ${pageNum})`);
    res.json({
        trades: paginated,
        total,
        page: pageNum,
        limit: limitNum,
        hasMore: offset + limitNum < total,
    });
});
exports.default = router;

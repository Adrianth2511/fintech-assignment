"use strict";
/**
 * /api/clients route
 *
 * Realistic mid-pull failure simulation:
 *  - All clients are split into BATCH_SIZE chunks.
 *  - We process them one batch at a time with a small inter-batch delay.
 *  - After each batch we check if a random failure should occur.
 *  - This way the failure doesn't happen immediately — several batches succeed first.
 *
 * The delay (BSE_DELAY_MS) is applied as a single initial wait that represents
 * the "BSE API being slow". The actual data transfer then proceeds in batches.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const data_1 = require("../data");
const utils_1 = require("../utils");
const router = (0, express_1.Router)();
const BATCH_SIZE = 50; // process 50 clients per simulated "batch"
router.get("/", async (req, res) => {
    const delayMs = (0, utils_1.getDelayMs)();
    console.log(`[BSE] GET /api/clients — delay=${delayMs}ms`);
    // Simulate BSE API "processing time" before it starts sending data
    if (delayMs > 0) {
        await (0, utils_1.sleep)(delayMs);
    }
    // Check if connection was dropped during the delay (client cancelled)
    if (res.writableEnded)
        return;
    const allClients = (0, data_1.getClients)();
    const batches = [];
    for (let i = 0; i < allClients.length; i += BATCH_SIZE) {
        batches.push(allClients.slice(i, i + BATCH_SIZE));
    }
    const collected = [];
    let failedAtBatch = -1;
    for (let batchIdx = 0; batchIdx < batches.length; batchIdx++) {
        // Simulate inter-batch processing delay (realistic for large datasets)
        await (0, utils_1.sleep)(10);
        // Simulate mid-pull failure: decide randomly after at least 2 batches
        if (batchIdx >= 2 && (0, utils_1.shouldFail)()) {
            failedAtBatch = batchIdx;
            break;
        }
        collected.push(...batches[batchIdx]);
    }
    if (failedAtBatch !== -1) {
        // Realistic: we've started processing, but now fail mid-way
        const processedCount = collected.length;
        console.error(`[BSE] ❌ Mid-pull failure at batch ${failedAtBatch} (sent ${processedCount}/${allClients.length} clients)`);
        res.status(500).json({
            error: "BSE_MID_PULL_FAILURE",
            message: `Connection terminated after processing ${processedCount} records`,
            processedCount,
        });
        return;
    }
    console.log(`[BSE] ✅ /api/clients → ${collected.length} clients`);
    res.json({
        clients: collected,
        total: collected.length,
    });
});
exports.default = router;

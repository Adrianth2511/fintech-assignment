"use strict";
/**
 * BSE HTTP fetcher with 30-second timeout.
 *
 * Uses AbortController to enforce timeout — does NOT block the event loop.
 *
 * Returns typed data or throws a typed error (TIMEOUT | FAILURE | NETWORK_ERROR).
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchBseClients = fetchBseClients;
exports.fetchBseTrades = fetchBseTrades;
const node_fetch_1 = __importDefault(require("node-fetch"));
const config_1 = require("./config");
function createTimeout(ms) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    // Node 22 compatible — AbortController is global
    return {
        signal: controller.signal,
        clear: () => clearTimeout(timer),
    };
}
async function fetchBseClients() {
    const { signal, clear } = createTimeout(config_1.config.bseTimeoutMs);
    try {
        const resp = await (0, node_fetch_1.default)(`${config_1.config.bseUrl}/api/clients`, { signal });
        clear();
        if (!resp.ok) {
            const body = await resp.json().catch(() => ({}));
            const err = {
                type: "FAILURE",
                message: body.message || `BSE returned ${resp.status}`,
                statusCode: resp.status,
            };
            throw err;
        }
        const data = await resp.json();
        return data.clients;
    }
    catch (err) {
        clear();
        if (err.name === "AbortError") {
            const fetchErr = { type: "TIMEOUT", message: `BSE request timed out after ${config_1.config.bseTimeoutMs}ms` };
            throw fetchErr;
        }
        if (err.type)
            throw err; // already typed
        const fetchErr = {
            type: "NETWORK_ERROR",
            message: err.message,
        };
        throw fetchErr;
    }
}
async function fetchBseTrades(page = 1, limit = 500) {
    const { signal, clear } = createTimeout(config_1.config.bseTimeoutMs);
    const url = `${config_1.config.bseUrl}/api/trades?page=${page}&limit=${limit}`;
    try {
        const resp = await (0, node_fetch_1.default)(url, { signal });
        clear();
        if (!resp.ok) {
            const body = await resp.json().catch(() => ({}));
            const err = {
                type: "FAILURE",
                message: body.message || `BSE returned ${resp.status}`,
                statusCode: resp.status,
            };
            throw err;
        }
        return await resp.json();
    }
    catch (err) {
        clear();
        if (err.name === "AbortError") {
            const fetchErr = { type: "TIMEOUT", message: `BSE request timed out after ${config_1.config.bseTimeoutMs}ms` };
            throw fetchErr;
        }
        if (err.type)
            throw err;
        const fetchErr = {
            type: "NETWORK_ERROR",
            message: err.message,
        };
        throw fetchErr;
    }
}

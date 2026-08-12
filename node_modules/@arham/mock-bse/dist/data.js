"use strict";
/**
 * Deterministic data generator for Mock BSE API.
 *
 * Uses a seeded PRNG to produce consistent, reproducible fake clients and trades.
 * This allows tests to reliably verify data without real BSE access.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.getClients = getClients;
exports.getTrades = getTrades;
// Mulberry32 PRNG — same as seed.ts for consistency
function mulberry32(seed) {
    return function () {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const rng = mulberry32(42);
function randInt(min, max) {
    return Math.floor(rng() * (max - min + 1)) + min;
}
function randItem(arr) {
    return arr[Math.floor(rng() * arr.length)];
}
function randDate(start, end) {
    return new Date(start.getTime() + rng() * (end.getTime() - start.getTime()));
}
const FIRST_NAMES = [
    "Aarav", "Aditya", "Arjun", "Bhavesh", "Chirag", "Dev", "Farhan", "Gaurav",
    "Harsh", "Ishan", "Jayesh", "Karan", "Lokesh", "Manish", "Nikhil",
    "Om", "Pranav", "Rahul", "Sagar", "Tarun", "Uday", "Vikram", "Wasim", "Yash",
    "Zara", "Ananya", "Bhakti", "Charu", "Deepa", "Ekta", "Farah", "Gita",
    "Hema", "Isha", "Jaya", "Kriti", "Lavanya", "Meera", "Nisha", "Pooja"
];
const LAST_NAMES = [
    "Sharma", "Verma", "Gupta", "Singh", "Mehta", "Shah", "Patel", "Joshi",
    "Kumar", "Rao", "Nair", "Pillai", "Iyer", "Reddy", "Chauhan", "Malhotra",
    "Kapoor", "Sinha", "Pandey", "Mishra"
];
const DOMAIN_SUFFIXES = ["@gmail.com", "@yahoo.com", "@outlook.com"];
const SYMBOLS = [
    "RELIANCE", "TCS", "HDFC", "INFY", "ICICIBANK", "HDFCBANK",
    "BAJFINANCE", "WIPRO", "AXISBANK", "SBIN", "MARUTI", "LT",
    "TITAN", "ASIANPAINT", "ULTRACEMCO", "NESTLEIND", "TECHM", "HCLTECH",
    "SUNPHARMA", "DRREDDY", "CIPLA", "ONGC", "NTPC", "POWERGRID"
];
function makeName() {
    return `${randItem(FIRST_NAMES)} ${randItem(LAST_NAMES)}`;
}
function makeEmail(name) {
    const local = name.toLowerCase().replace(/\s+/g, ".") + randItem(DOMAIN_SUFFIXES) + randInt(10, 999);
    return local.replace(/\.+/g, ".").substring(0, 60);
}
function makePhone() {
    return `+91${randInt(7000000000, 9999999999)}`;
}
function makePAN() {
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const pick = () => letters[randInt(0, 25)];
    const pan = `${pick()}${pick()}${pick()}P${pick()}${String(randInt(1000, 9999))}${pick()}`;
    return pan.substring(0, 3) + "XX" + pan.substring(5, 9) + "X";
}
const CLIENT_COUNT = 500;
const TRADE_COUNT = 5000;
const tradeStart = new Date("2024-01-01");
const tradeEnd = new Date("2026-08-10");
// Generate clients once (cached for performance)
let _cachedClients = null;
function getClients() {
    if (_cachedClients)
        return _cachedClients;
    const clients = [];
    // Re-initialize rng from fixed seed for client generation
    const clientRng = mulberry32(42);
    function cr() { return clientRng(); }
    function crandInt(min, max) { return Math.floor(cr() * (max - min + 1)) + min; }
    function crandItem(arr) { return arr[Math.floor(cr() * arr.length)]; }
    function crandDate(start, end) {
        return new Date(start.getTime() + cr() * (end.getTime() - start.getTime()));
    }
    function cmakeName() { return `${crandItem(FIRST_NAMES)} ${crandItem(LAST_NAMES)}`; }
    function cmakeEmail(name) {
        const local = name.toLowerCase().replace(/\s+/g, ".") + crandItem(DOMAIN_SUFFIXES) + crandInt(10, 999);
        return local.replace(/\.+/g, ".").substring(0, 60);
    }
    for (let i = 1; i <= CLIENT_COUNT; i++) {
        const name = cmakeName();
        clients.push({
            clientId: `C${String(i).padStart(4, "0")}`,
            name,
            email: cmakeEmail(name),
            phone: `+91${crandInt(7000000000, 9999999999)}`,
            panMasked: "ABCXX1234X",
            status: cr() > 0.05 ? "ACTIVE" : "INACTIVE",
            createdAt: crandDate(new Date("2020-01-01"), tradeStart).toISOString(),
        });
    }
    _cachedClients = clients;
    return clients;
}
// Generate trades once (cached for performance)
let _cachedTrades = null;
function getTrades() {
    if (_cachedTrades)
        return _cachedTrades;
    const trades = [];
    const tradeRng = mulberry32(137); // different seed from clients
    function tr() { return tradeRng(); }
    function trandInt(min, max) { return Math.floor(tr() * (max - min + 1)) + min; }
    function trandItem(arr) { return arr[Math.floor(tr() * arr.length)]; }
    function trandDate(start, end) {
        return new Date(start.getTime() + tr() * (end.getTime() - start.getTime()));
    }
    for (let i = 1; i <= TRADE_COUNT; i++) {
        const clientIdx = trandInt(1, CLIENT_COUNT);
        const clientId = `C${String(clientIdx).padStart(4, "0")}`;
        const price = parseFloat((tr() * 4900 + 100).toFixed(2));
        const quantity = trandInt(1, 200);
        const brokerage = parseFloat((price * quantity * 0.0003 + tr() * 5).toFixed(2));
        const tradeDate = trandDate(tradeStart, tradeEnd);
        trades.push({
            tradeId: `T${String(i).padStart(6, "0")}`,
            clientId,
            tradeDate: tradeDate.toISOString(),
            symbol: trandItem(SYMBOLS),
            side: tr() > 0.5 ? "BUY" : "SELL",
            quantity,
            price,
            brokerage,
            createdAt: tradeDate.toISOString(),
        });
    }
    _cachedTrades = trades;
    return trades;
}

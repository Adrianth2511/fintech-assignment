/**
 * Deterministic seed script.
 * Uses a seeded pseudo-random number generator so data is reproducible.
 *
 * Run: npm run db:seed
 *
 * Seeds:
 *  - 500 clients
 *  - 20 employees (with 1 manager + 15 RMs + 4 general employees)
 *  - ~300 employee-client mappings
 *  - ~5000 trades
 *  - Demo users (hashed passwords)
 */

import { PrismaClient } from "@prisma/client";
import * as bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// ─── Deterministic PRNG (Mulberry32) ──────────────────────────────────────────
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(42); // fixed seed = deterministic

function randInt(min: number, max: number) {
  return Math.floor(rng() * (max - min + 1)) + min;
}
function randItem<T>(arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}
function randDate(start: Date, end: Date): Date {
  return new Date(start.getTime() + rng() * (end.getTime() - start.getTime()));
}

// ─── Constants ────────────────────────────────────────────────────────────────
const CLIENT_COUNT = 500;
const TRADE_COUNT = 5000;
const EMPLOYEE_COUNT = 20;

const FIRST_NAMES = [
  "Aarav", "Aditya", "Arjun", "Bhavesh", "Chirag", "Dev", "Farhan", "Gaurav",
  "Harsh", "Ishan", "Jayesh", "Karan", "Lokesh", "Manish", "Nikhil",
  "Om", "Pranav", "Rahul", "Sagar", "Tarun", "Uday", "Vikram", "Wasim", "Yash",
  "Zara", "Ananya", "Bhakti", "Charu", "Deepa", "Ekta", "Farah", "Gita",
  "Hema", "Isha", "Jaya", "Kriti", "Lavanya", "Meera", "Nisha", "Pooja",
  "Radha", "Seema", "Tanvi", "Uma", "Vidya"
];
const LAST_NAMES = [
  "Sharma", "Verma", "Gupta", "Singh", "Mehta", "Shah", "Patel", "Joshi",
  "Kumar", "Rao", "Nair", "Pillai", "Iyer", "Reddy", "Chauhan", "Malhotra",
  "Kapoor", "Sinha", "Pandey", "Mishra", "Tiwari", "Dubey", "Agarwal", "Bansal"
];
const DOMAIN_SUFFIXES = ["@gmail.com", "@yahoo.com", "@outlook.com", "@hotmail.com"];
const SYMBOLS = [
  "RELIANCE", "TCS", "HDFC", "INFY", "ICICIBANK", "HDFCBANK",
  "BAJFINANCE", "WIPRO", "AXISBANK", "SBIN", "MARUTI", "LT",
  "TITAN", "ASIANPAINT", "ULTRACEMCO", "NESTLEIND", "TECHM", "HCLTECH",
  "SUNPHARMA", "DRREDDY", "CIPLA", "ONGC", "NTPC", "POWERGRID"
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function makeName() {
  return `${randItem(FIRST_NAMES)} ${randItem(LAST_NAMES)}`;
}
function makeEmail(name: string, suffix: string) {
  const local = name.toLowerCase().replace(/\s+/g, ".") + suffix + randInt(10, 999);
  return local.replace(/\.+/g, ".").substring(0, 60);
}
function makePhone() {
  return `+91${randInt(7000000000, 9999999999)}`;
}
function makePAN() {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const l1 = letters[randInt(0, 25)];
  const l2 = letters[randInt(0, 25)];
  const l3 = letters[randInt(0, 25)];
  const l4 = "PCHABGJLFTE"[randInt(0, 10)];
  const l5 = letters[randInt(0, 25)];
  const digits = String(randInt(1000, 9999));
  const l6 = letters[randInt(0, 25)];
  const pan = `${l1}${l2}${l3}${l4}${l5}${digits}${l6}`;
  return pan.substring(0, 3) + "XX" + pan.substring(5, 9) + "X"; // mask
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log("🌱 Starting seed…");

  // ── 1. Employees ─────────────────────────────────────────────
  const employeeData = [];
  // 1 management
  const mgmtName = "Arham Manager";
  employeeData.push({
    employeeId: "EMP001",
    name: mgmtName,
    email: "manager@demo.com",
    role: "MANAGEMENT",
    incentiveRate: 0.1,
  });
  // 15 RMs
  for (let i = 2; i <= 16; i++) {
    const name = makeName();
    const id = `EMP${String(i).padStart(3, "0")}`;
    employeeData.push({
      employeeId: id,
      name,
      email: `employee${i - 1}@demo.com`,
      role: "RM",
      incentiveRate: parseFloat((rng() * 0.08 + 0.02).toFixed(4)),
    });
  }
  // 4 general employees
  for (let i = 17; i <= 20; i++) {
    const name = makeName();
    const id = `EMP${String(i).padStart(3, "0")}`;
    employeeData.push({
      employeeId: id,
      name,
      email: `employee${i - 1}@demo.com`,
      role: "EMPLOYEE",
      incentiveRate: parseFloat((rng() * 0.03 + 0.01).toFixed(4)),
    });
  }

  console.log(`  Creating ${employeeData.length} employees…`);
  await prisma.employee.deleteMany();
  for (const emp of employeeData) {
    await prisma.employee.upsert({
      where: { employeeId: emp.employeeId },
      update: emp,
      create: emp,
    });
  }

  // ── 2. Clients ────────────────────────────────────────────────
  const clientData = [];
  const tradeStart = new Date("2024-01-01");
  const tradeEnd = new Date("2026-08-10");

  for (let i = 1; i <= CLIENT_COUNT; i++) {
    const name = makeName();
    const email = makeEmail(name, randItem(DOMAIN_SUFFIXES));
    clientData.push({
      clientId: `C${String(i).padStart(4, "0")}`,
      name,
      email,
      phone: makePhone(),
      panMasked: makePAN(),
      status: rng() > 0.05 ? "ACTIVE" : "INACTIVE",
      createdAt: randDate(new Date("2020-01-01"), tradeStart),
    });
  }

  console.log(`  Creating ${clientData.length} clients…`);
  await prisma.trade.deleteMany();
  await prisma.employeeClientMapping.deleteMany();
  await prisma.client.deleteMany();
  for (const c of clientData) {
    await prisma.client.upsert({
      where: { clientId: c.clientId },
      update: c,
      create: c,
    });
  }

  // ── 3. Employee-Client Mappings ───────────────────────────────
  // Distribute ~300 clients among the 15 RMs (skip management for mappings)
  const rmIds = employeeData.filter((e) => e.role === "RM").map((e) => e.employeeId);
  const mappingData: { employeeId: string; clientId: string }[] = [];
  const seen = new Set<string>();

  // Each RM gets ~20 clients, some clients may be unmapped
  for (let ci = 1; ci <= 300; ci++) {
    const clientId = `C${String(ci).padStart(4, "0")}`;
    const rm = randItem(rmIds);
    const key = `${rm}:${clientId}`;
    if (!seen.has(key)) {
      seen.add(key);
      mappingData.push({ employeeId: rm, clientId });
    }
  }
  // Give manager a few clients too for demo purposes
  for (let ci = 301; ci <= 310; ci++) {
    const clientId = `C${String(ci).padStart(4, "0")}`;
    const key = `EMP001:${clientId}`;
    if (!seen.has(key)) {
      seen.add(key);
      mappingData.push({ employeeId: "EMP001", clientId });
    }
  }

  console.log(`  Creating ${mappingData.length} employee-client mappings…`);
  for (const m of mappingData) {
    await prisma.employeeClientMapping.upsert({
      where: { employeeId_clientId: { employeeId: m.employeeId, clientId: m.clientId } },
      update: {},
      create: m,
    });
  }

  // ── 4. Trades ─────────────────────────────────────────────────
  console.log(`  Creating ${TRADE_COUNT} trades…`);
  const BATCH_SIZE = 500;
  let tradesBatch = [];

  for (let i = 1; i <= TRADE_COUNT; i++) {
    const clientIdx = randInt(1, CLIENT_COUNT);
    const clientId = `C${String(clientIdx).padStart(4, "0")}`;
    const price = parseFloat((rng() * 4900 + 100).toFixed(2));
    const quantity = randInt(1, 200);
    const brokerage = parseFloat((price * quantity * 0.0003 + rng() * 5).toFixed(2));

    tradesBatch.push({
      tradeId: `T${String(i).padStart(6, "0")}`,
      clientId,
      tradeDate: randDate(tradeStart, tradeEnd),
      symbol: randItem(SYMBOLS),
      side: rng() > 0.5 ? "BUY" : "SELL",
      quantity,
      price,
      brokerage,
      createdAt: randDate(tradeStart, tradeEnd),
    });

    if (tradesBatch.length === BATCH_SIZE || i === TRADE_COUNT) {
      for (const t of tradesBatch) {
        await prisma.trade.upsert({
          where: { tradeId: t.tradeId },
          update: {},
          create: t
        });
      }
      tradesBatch = [];
      process.stdout.write(`\r  Trades: ${i}/${TRADE_COUNT}`);
    }
  }
  console.log("\n  ✅ Trades seeded.");

  // ── 5. Users (demo auth) ──────────────────────────────────────
  console.log("  Creating demo users…");
  const demoPassword = "demo1234";
  const hash = await bcrypt.hash(demoPassword, 10);

  // manager@demo.com → EMP001
  await prisma.user.upsert({
    where: { email: "manager@demo.com" },
    update: { passwordHash: hash, employeeId: "EMP001" },
    create: { email: "manager@demo.com", passwordHash: hash, employeeId: "EMP001" },
  });

  // employee1@demo.com → EMP002
  await prisma.user.upsert({
    where: { email: "employee1@demo.com" },
    update: { passwordHash: hash, employeeId: "EMP002" },
    create: { email: "employee1@demo.com", passwordHash: hash, employeeId: "EMP002" },
  });

  // Extra RM accounts
  for (let i = 2; i <= 5; i++) {
    const email = `employee${i}@demo.com`;
    const employeeId = `EMP${String(i + 1).padStart(3, "0")}`;
    await prisma.user.upsert({
      where: { email },
      update: { passwordHash: hash, employeeId },
      create: { email, passwordHash: hash, employeeId },
    });
  }

  console.log("✅ Seed complete!");
  console.log("\nDemo credentials (password: demo1234):");
  console.log("  manager@demo.com   → MANAGEMENT (EMP001)");
  console.log("  employee1@demo.com → RM (EMP002)");
  console.log("  employee2@demo.com → RM (EMP003)");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

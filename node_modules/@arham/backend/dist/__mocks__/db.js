"use strict";
// Auto-mock for ../db used in tests
// Jest replaces this with a mock object when jest.mock("../db") is called
Object.defineProperty(exports, "__esModule", { value: true });
const mockPrisma = {
    user: { findUnique: jest.fn() },
    client: { findMany: jest.fn(), count: jest.fn() },
    trade: { findMany: jest.fn(), count: jest.fn(), aggregate: jest.fn() },
    employee: { findMany: jest.fn(), findUnique: jest.fn() },
    employeeClientMapping: { findMany: jest.fn() },
    syncRun: { findMany: jest.fn(), findFirst: jest.fn() },
};
exports.default = mockPrisma;

import { beforeEach, describe, expect, it, vi } from "vitest";

// Define mock instances at the top level
const mockPgClient = {
  connect: vi.fn(),
  query: vi.fn(),
  end: vi.fn(),
};

const mockRedisClient = {
  connect: vi.fn(),
  ping: vi.fn(),
  disconnect: vi.fn(),
};

// Mock modules using ES6 class constructor syntax that returns our mock instances
vi.mock("pg", () => {
  return {
    Client: class {
      constructor() {
        return mockPgClient;
      }
    },
  };
});

vi.mock("ioredis", () => {
  return {
    Redis: class {
      constructor() {
        return mockRedisClient;
      }
    },
  };
});

import { buildApp } from "../src/app.js";

describe("GET /health", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.ENABLE_INFRA_HEALTH_CHECK;

    // Set default success implementations
    mockPgClient.connect.mockResolvedValue(undefined);
    mockPgClient.query.mockResolvedValue({ rows: [] });
    mockPgClient.end.mockResolvedValue(undefined);

    mockRedisClient.connect.mockResolvedValue(undefined);
    mockRedisClient.ping.mockResolvedValue("PONG");
  });

  it("returns ok status when ENABLE_INFRA_HEALTH_CHECK is disabled", async () => {
    const app = buildApp();
    try {
      const response = await app.inject({
        method: "GET",
        url: "/health",
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        status: "ok",
        checks: {
          db: "ok",
          redis: "ok",
        },
      });
    } finally {
      await app.close();
    }
  });

  it("returns 200 when both db and redis are healthy with ENABLE_INFRA_HEALTH_CHECK=true", async () => {
    process.env.ENABLE_INFRA_HEALTH_CHECK = "true";

    const app = buildApp();
    try {
      const response = await app.inject({
        method: "GET",
        url: "/health",
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        status: "ok",
        checks: {
          db: "ok",
          redis: "ok",
        },
      });

      expect(mockPgClient.connect).toHaveBeenCalled();
      expect(mockPgClient.query).toHaveBeenCalledWith("SELECT 1");
      expect(mockRedisClient.connect).toHaveBeenCalled();
      expect(mockRedisClient.ping).toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it("returns 503 when db query fails with ENABLE_INFRA_HEALTH_CHECK=true", async () => {
    process.env.ENABLE_INFRA_HEALTH_CHECK = "true";
    mockPgClient.query.mockRejectedValue(new Error("Query failed"));

    const app = buildApp();
    try {
      const response = await app.inject({
        method: "GET",
        url: "/health",
      });

      expect(response.statusCode).toBe(503);
      expect(response.json()).toEqual({
        status: "error",
        checks: {
          db: "error",
          redis: "ok",
        },
      });
    } finally {
      await app.close();
    }
  });

  it("returns 503 when redis ping fails with ENABLE_INFRA_HEALTH_CHECK=true", async () => {
    process.env.ENABLE_INFRA_HEALTH_CHECK = "true";
    mockRedisClient.ping.mockRejectedValue(new Error("Ping failed"));

    const app = buildApp();
    try {
      const response = await app.inject({
        method: "GET",
        url: "/health",
      });

      expect(response.statusCode).toBe(503);
      expect(response.json()).toEqual({
        status: "error",
        checks: {
          db: "ok",
          redis: "error",
        },
      });
    } finally {
      await app.close();
    }
  });
});

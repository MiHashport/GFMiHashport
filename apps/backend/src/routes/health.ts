import type { FastifyInstance } from "fastify";
import { Client } from "pg";
import { Redis } from "ioredis";
import { env } from "../config/env.js";

async function checkPostgres(url: string, timeoutMs = 2000): Promise<boolean> {
  const client = new Client({ connectionString: url });
  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("Timeout")), timeoutMs),
  );

  try {
    await Promise.race([client.connect(), timeoutPromise]);
    await Promise.race([client.query("SELECT 1"), timeoutPromise]);
    return true;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => {});
  }
}

async function checkRedis(url: string, timeoutMs = 2000): Promise<boolean> {
  const client = new Redis(url, {
    lazyConnect: true,
    connectTimeout: timeoutMs,
    maxRetriesPerRequest: 0,
  });

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("Timeout")), timeoutMs),
  );

  try {
    await Promise.race([client.connect(), timeoutPromise]);
    const ping = await Promise.race([client.ping(), timeoutPromise]);
    return ping === "PONG";
  } catch {
    return false;
  } finally {
    client.disconnect();
  }
}

export async function healthRoutes(app: FastifyInstance) {
  app.get("/health", async (request, reply) => {
    const checkInfra = process.env.ENABLE_INFRA_HEALTH_CHECK === "true";

    let dbStatus: "ok" | "error" = "ok";
    let redisStatus: "ok" | "error" = "ok";

    if (checkInfra) {
      const [dbOk, redisOk] = await Promise.all([
        checkPostgres(env.databaseUrl),
        checkRedis(env.redisUrl),
      ]);
      dbStatus = dbOk ? "ok" : "error";
      redisStatus = redisOk ? "ok" : "error";
    }

    const overallStatus =
      dbStatus === "ok" && redisStatus === "ok" ? "ok" : "error";
    const statusCode = overallStatus === "ok" ? 200 : 503;

    return reply.status(statusCode).send({
      status: overallStatus,
      checks: {
        db: dbStatus,
        redis: redisStatus,
      },
    });
  });
}

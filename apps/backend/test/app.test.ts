import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

describe("app error handling", () => {
  it("returns 404 for unknown route", async () => {
    const app = buildApp();
    try {
      const response = await app.inject({
        method: "GET",
        url: "/non-existent",
      });
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ error: "Not Found" });
    } finally {
      await app.close();
    }
  });

  it("returns consistent shape for thrown error", async () => {
    const app = buildApp();
    try {
      app.get("/test-error", async () => {
        throw new Error("Something went wrong");
      });
      const response = await app.inject({
        method: "GET",
        url: "/test-error",
      });
      expect(response.statusCode).toBe(500);
      expect(response.json()).toEqual({ error: "Something went wrong" });
    } finally {
      await app.close();
    }
  });
});

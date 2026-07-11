/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Mock env.js module before importing the service.
// Uses globalThis to bypass Vitest's vi.mock hoisting limitations.
vi.mock("../src/config/env.js", () => {
  return {
    env: {
      get whatsapp() {
        return (
          (globalThis as any).__mockWhatsapp || {
            accessToken: "",
            phoneNumberId: "",
          }
        );
      },
    },
  };
});

import { sendText } from "../src/services/whatsapp.js";

describe("sendText service", () => {
  const mockFetch = vi.fn();
  let consoleWarnSpy: any;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mockFetch);
    consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    // Set initial mock credentials on globalThis
    (globalThis as any).__mockWhatsapp = {
      accessToken: "",
      phoneNumberId: "",
    };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    consoleWarnSpy.mockRestore();
    delete (globalThis as any).__mockWhatsapp;
  });

  it("logs console warning and does not call fetch when credentials are not configured", async () => {
    await sendText("+1234567890", "Hello World");

    expect(consoleWarnSpy).toHaveBeenCalledWith(
      expect.stringContaining(
        "[whatsapp] not configured — would send to +1234567890",
      ),
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("makes a successful fetch call to Meta Graph API when credentials are set", async () => {
    (globalThis as any).__mockWhatsapp = {
      accessToken: "mock-access-token",
      phoneNumberId: "mock-phone-id",
    };

    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
    });

    await sendText("+1234567890", "Hello World");

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith(
      "https://graph.facebook.com/v21.0/mock-phone-id/messages",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer mock-access-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: "+1234567890",
          type: "text",
          text: { body: "Hello World" },
        }),
      },
    );
    expect(consoleWarnSpy).not.toHaveBeenCalled();
  });

  it("throws an error when Graph API returns a non-2xx response status", async () => {
    (globalThis as any).__mockWhatsapp = {
      accessToken: "mock-access-token",
      phoneNumberId: "mock-phone-id",
    };

    mockFetch.mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => "Invalid parameter value",
    });

    await expect(sendText("+1234567890", "Hello World")).rejects.toThrow(
      "WhatsApp send failed (400): Invalid parameter value",
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(consoleWarnSpy).not.toHaveBeenCalled();
  });
});

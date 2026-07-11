import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

describe("POST /webhooks/whatsapp payload validation", () => {
  it("accepts a valid WhatsAppWebhookPayload", async () => {
    const app = buildApp();
    try {
      const response = await app.inject({
        method: "POST",
        url: "/webhooks/whatsapp",
        payload: {
          object: "whatsapp_business_account",
          entry: [
            {
              id: "123",
              changes: [
                {
                  field: "messages",
                  value: {
                    messaging_product: "whatsapp",
                    metadata: {
                      display_phone_number: "123456789",
                      phone_number_id: "987654321",
                    },
                    messages: [
                      {
                        from: "15555555555",
                        id: "wamid.HBgLMTU1NTU1NTU1NTU=",
                        timestamp: "1672531199",
                        type: "text",
                        text: {
                          body: "balance",
                        },
                      },
                    ],
                  },
                },
              ],
            },
          ],
        },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ received: true });
    } finally {
      await app.close();
    }
  });

  it("returns 400 when object field is missing", async () => {
    const app = buildApp();
    try {
      const response = await app.inject({
        method: "POST",
        url: "/webhooks/whatsapp",
        payload: {
          entry: [],
        },
      });

      expect(response.statusCode).toBe(400);
      expect(response.json().error).toBeDefined();
    } finally {
      await app.close();
    }
  });

  it("returns 400 when metadata fields are missing in changes", async () => {
    const app = buildApp();
    try {
      const response = await app.inject({
        method: "POST",
        url: "/webhooks/whatsapp",
        payload: {
          object: "whatsapp_business_account",
          entry: [
            {
              id: "123",
              changes: [
                {
                  field: "messages",
                  value: {
                    messaging_product: "whatsapp",
                    // metadata is missing
                  },
                },
              ],
            },
          ],
        },
      });

      expect(response.statusCode).toBe(400);
      expect(response.json().error).toBeDefined();
    } finally {
      await app.close();
    }
  });
});

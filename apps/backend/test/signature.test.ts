import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyWebhookSignature } from "../src/lib/signature.js";

const SECRET = "test-app-secret";

function sign(body: string): string {
  return (
    "sha256=" + createHmac("sha256", SECRET).update(body, "utf8").digest("hex")
  );
}

describe("verifyWebhookSignature", () => {
  it("accepts a valid signature", () => {
    const body = JSON.stringify({ object: "whatsapp_business_account" });
    expect(verifyWebhookSignature(body, sign(body), SECRET)).toBe(true);
  });

  it("rejects a tampered body", () => {
    const body = JSON.stringify({ object: "whatsapp_business_account" });
    expect(verifyWebhookSignature(body + "x", sign(body), SECRET)).toBe(false);
  });

  it("rejects malformed headers", () => {
    expect(verifyWebhookSignature("{}", "", SECRET)).toBe(false);
    expect(verifyWebhookSignature("{}", "sha1=abc", SECRET)).toBe(false);
    expect(verifyWebhookSignature("{}", "sha256=deadbeef", SECRET)).toBe(false);
  });

  it("handles missing header gracefully without throwing", () => {
    expect(verifyWebhookSignature("{}", undefined, SECRET)).toBe(false);
    expect(verifyWebhookSignature("{}", null, SECRET)).toBe(false);
  });

  it("rejects a header without the sha256= prefix", () => {
    expect(
      verifyWebhookSignature(
        "{}",
        "1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
        SECRET,
      ),
    ).toBe(false);
  });

  it("rejects a correct-length-but-wrong-value signature", () => {
    const wrongSignature = "sha256=" + "a".repeat(64);
    expect(verifyWebhookSignature("{}", wrongSignature, SECRET)).toBe(false);
  });

  it("handles empty body signature validation correctly", () => {
    const emptyBody = "";
    expect(verifyWebhookSignature(emptyBody, sign(emptyBody), SECRET)).toBe(
      true,
    );
    expect(
      verifyWebhookSignature(emptyBody, "sha256=" + "b".repeat(64), SECRET),
    ).toBe(false);
  });

  it("rejects a signature computed with the wrong secret", () => {
    const body = "{}";
    const wrongSecretSignature =
      "sha256=" +
      createHmac("sha256", "wrong-secret").update(body, "utf8").digest("hex");
    expect(verifyWebhookSignature(body, wrongSecretSignature, SECRET)).toBe(
      false,
    );
  });
});

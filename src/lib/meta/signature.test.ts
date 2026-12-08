import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyMetaSignature } from "./signature";

describe("verifyMetaSignature", () => {
  const secret = "test-app-secret";
  const body = JSON.stringify({ object: "page", entry: [] });
  const valid = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

  it("accepts a valid SHA-256 signature", () => {
    expect(verifyMetaSignature(body, valid, secret)).toBe(true);
  });

  it("rejects a modified body", () => {
    expect(verifyMetaSignature(body + " ", valid, secret)).toBe(false);
  });

  it("rejects missing and malformed headers", () => {
    expect(verifyMetaSignature(body, null, secret)).toBe(false);
    expect(verifyMetaSignature(body, "sha1=abcd", secret)).toBe(false);
    expect(verifyMetaSignature(body, "sha256=not-hex", secret)).toBe(false);
  });
});
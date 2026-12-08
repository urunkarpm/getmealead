import { describe, expect, it } from "vitest";
import { normalizeMetaFields, normalizePhone } from "./normalize";

describe("normalizeMetaFields", () => {
  it("combines first and last name and normalizes phone and email", () => {
    const result = normalizeMetaFields([
      { name: "first_name", values: ["Ada"] },
      { name: "last_name", values: ["Lovelace"] },
      { name: "phone_number", values: ["98765 43210"] },
      { name: "email", values: [" ADA@EXAMPLE.COM "] },
    ]);

    expect(result).toEqual({
      name: "Ada Lovelace",
      phone: "+919876543210",
      email: "ada@example.com",
    });
  });

  it("supports alternate full-name and phone field keys", () => {
    expect(normalizeMetaFields([
      { name: "full_name", values: ["Grace Hopper"] },
      { name: "phone", values: ["+1 202-555-0123"] },
    ])).toMatchObject({ name: "Grace Hopper", phone: "+12025550123" });
  });

  it("returns null for invalid phone and email values", () => {
    expect(normalizePhone("not-a-number")).toBeNull();
    expect(normalizeMetaFields([{ name: "email", values: ["invalid"] }])).toMatchObject({
      name: null,
      phone: null,
      email: null,
    });
  });
});
import { describe, expect, it } from "vitest";
import { isWithinDuplicateWindow } from "./ingest";

describe("30-day duplicate window", () => {
  const now = new Date("2026-12-08T12:00:00.000Z");

  it("treats a matching lead from the last 30 days as a duplicate candidate", () => {
    expect(isWithinDuplicateWindow("2026-11-20T12:00:00.000Z", now)).toBe(true);
  });

  it("excludes leads older than 30 days", () => {
    expect(isWithinDuplicateWindow("2026-11-07T11:59:59.000Z", now)).toBe(false);
  });

  it("excludes future and invalid timestamps", () => {
    expect(isWithinDuplicateWindow("2026-12-09T12:00:00.000Z", now)).toBe(false);
    expect(isWithinDuplicateWindow("not-a-date", now)).toBe(false);
  });
});
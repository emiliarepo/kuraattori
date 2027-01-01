import { describe, expect, it } from "vitest";

import { todayInHelsinki } from "./dates";
import { clearingLosesHistory, isVisitDateAllowed, visitDate } from "./visits";

describe("isVisitDateAllowed", () => {
  it("accepts the opening day through today and nothing outside it", () => {
    const allowed = (day: string) =>
      isVisitDateAllowed(day, "2026-09-01", "2026-09-27");
    expect(allowed("2026-09-01")).toBe(true);
    expect(allowed("2026-09-27")).toBe(true);
    expect(allowed("2026-08-31")).toBe(false);
    expect(allowed("2026-09-28")).toBe(false);
  });
});

describe("clearingLosesHistory", () => {
  it("asks before removing a note or more than one visit, not a lone bare date", () => {
    expect(clearingLosesHistory([])).toBe(false);
    expect(clearingLosesHistory([{ note: null }])).toBe(false);
    expect(clearingLosesHistory([{ note: "Hieno" }])).toBe(true);
    expect(clearingLosesHistory([{ note: null }, { note: null }])).toBe(true);
  });
});

describe("visitDate", () => {
  it("reads back as the same Helsinki day around the year boundary", () => {
    for (const day of ["2026-01-01", "2026-03-29", "2026-10-25", "2026-12-31"])
      expect(todayInHelsinki(visitDate(day))).toBe(day);
  });
});

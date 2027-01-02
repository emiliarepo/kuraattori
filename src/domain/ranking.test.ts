import { describe, expect, it } from "vitest";

import { compareSinulle, getSinulleScore, isSinulleEligible } from "./ranking";
import type { RelevanceResult } from "./relevance";

describe("isSinulleEligible", () => {
  const categoryMatch: RelevanceResult = {
    score: 40,
    reasons: [{ type: "category", categoryId: 1, weight: 1, points: 40 }],
    hasExcludedMatch: false,
  };
  const regionMatchOnly: RelevanceResult = {
    score: 20,
    reasons: [{ type: "region", points: 20 }],
    hasExcludedMatch: false,
  };

  it("requires a category match when the user has interests", () => {
    expect(
      isSinulleEligible({
        relevance: regionMatchOnly,
        status: null,
        hasInterests: true,
      }),
    ).toBe(false);
  });

  it("falls back to a region match when the user has no interests", () => {
    expect(
      isSinulleEligible({
        relevance: regionMatchOnly,
        status: null,
        hasInterests: false,
      }),
    ).toBe(true);
  });

  it("excludes hidden exhibitions", () => {
    expect(
      isSinulleEligible({
        relevance: categoryMatch,
        status: "hidden",
        hasInterests: true,
      }),
    ).toBe(false);
  });

  it("excludes visited exhibitions", () => {
    expect(
      isSinulleEligible({
        relevance: categoryMatch,
        status: "visited",
        hasInterests: true,
      }),
    ).toBe(false);
  });

  it("excludes exhibitions with no relevance", () => {
    expect(
      isSinulleEligible({
        relevance: { score: 0, reasons: [], hasExcludedMatch: false },
        status: null,
        hasInterests: false,
      }),
    ).toBe(false);
  });

  it("excludes an exhibition matching an Ei kiinnosta category", () => {
    const excludedMatch: RelevanceResult = {
      score: 40,
      reasons: [{ type: "category", categoryId: 1, weight: 1, points: 40 }],
      hasExcludedMatch: true,
    };
    expect(
      isSinulleEligible({
        relevance: excludedMatch,
        status: null,
        hasInterests: true,
      }),
    ).toBe(false);
  });

  it("keeps an Ei kiinnosta match eligible when it also matches an Erityisesti category", () => {
    const excludedButOverridden: RelevanceResult = {
      score: 80,
      reasons: [{ type: "category", categoryId: 2, weight: 2, points: 80 }],
      hasExcludedMatch: true,
    };
    expect(
      isSinulleEligible({
        relevance: excludedButOverridden,
        status: null,
        hasInterests: true,
      }),
    ).toBe(true);
  });
});

describe("Sinulle discovery", () => {
  const score = (
    startDate: string,
    saved = false,
    endDate: string | null = null,
  ) =>
    getSinulleScore({
      relevance: { score: 100, reasons: [], hasExcludedMatch: false },
      dates: { startDate, endDate },
      saved,
      today: "2027-01-02",
    });
  it("favours open discoveries while retaining future shows in date order", () => {
    expect(score("2027-01-02")).toBeGreaterThan(score("2027-01-03"));
    expect(score("2027-01-03")).toBeGreaterThan(score("2027-10-01"));
  });
  it("brings saves back for the last two weeks, once open", () => {
    const today = "2027-01-02";
    expect(score(today, true)).toBeLessThan(score(today));
    expect(score(today, true, "2027-01-17")).toBeLessThan(score(today));
    expect(score(today, true, "2027-01-16")).toBe(score(today));
    expect(score("2027-01-03", true, "2027-01-16")).toBeLessThan(
      score("2027-01-03"),
    );
  });
  it("keeps older permanent displays behind equally relevant new ones", () => {
    expect(score("2024-01-02")).toBeLessThan(score("2027-01-01"));
  });
  it("keeps an overridden exclusion below an equally strong clean match", () => {
    const mixed = getSinulleScore({
      relevance: { score: 100, reasons: [], hasExcludedMatch: true },
      dates: { startDate: "2027-01-02", endDate: null },
      saved: false,
      today: "2027-01-02",
    });
    expect(mixed).toBeLessThan(score("2027-01-02"));
  });
  it("only lets urgency break ties", () => {
    const urgent = { score: 99, urgency: 100, exhibition: { id: 1 } };
    const better = { score: 100, urgency: 0, exhibition: { id: 2 } };
    expect(compareSinulle(urgent, better)).toBeGreaterThan(0);
    expect(compareSinulle({ ...urgent, score: 100 }, better)).toBeLessThan(0);
  });
});

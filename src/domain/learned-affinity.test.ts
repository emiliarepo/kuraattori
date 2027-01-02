import { describe, expect, it } from "vitest";

import {
  learnAffinity,
  museumInterest,
  type RatedVisit,
} from "./learned-affinity";
import { isSinulleEligible } from "./ranking";
import {
  getRelevance,
  type RelevanceExhibition,
  type UserPreferences,
} from "./relevance";

const today = "2026-09-27";
const NYKYTAIDE = 1;
const KIASMA = 10;

const noPreferences: UserPreferences = {
  interestWeights: new Map(),
  excludedCategoryIds: new Set(),
  preferredRegions: new Set(),
  followedMuseumIds: new Set(),
};

const candidate: RelevanceExhibition = {
  categoryIds: [NYKYTAIDE],
  region: null,
  museumId: KIASMA,
  firstSeenAt: null,
};

function visits(
  count: number,
  rating: RatedVisit["rating"] = "4",
  visitedAt: string | null = today,
): RatedVisit[] {
  return Array.from({ length: count }, () => ({
    categoryIds: [NYKYTAIDE],
    museumId: KIASMA,
    rating,
    visitedAt,
  }));
}

function learnedPoints(
  rated: readonly RatedVisit[],
  exhibition = candidate,
): number {
  const reason = getRelevance(
    exhibition,
    { ...noPreferences, learnedAffinity: learnAffinity(rated, today) },
    today,
  ).reasons.find((r) => r.type === "learned");
  return reason?.points ?? 0;
}

describe("learned affinity from visit ratings", () => {
  it("gives a single four-star rating only a small effect", () => {
    const points = learnedPoints(visits(1));
    expect(points).toBeGreaterThan(0);
    expect(points).toBeLessThan(5);
  });

  it("distinguishes all five stars with a neutral middle", () => {
    const scores = (["1", "2", "3", "4", "5"] as const).map((rating) =>
      learnedPoints(visits(1, rating)),
    );
    expect(scores[2]).toBe(0);
    expect(new Set(scores).size).toBe(5);
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
  });

  it("counts a multi-tag visit only once even on a full match", () => {
    const tags = [1, 2, 3, 4];
    const broad = [{ ...visits(1)[0]!, categoryIds: tags }];
    expect(
      learnedPoints(broad, { ...candidate, categoryIds: tags }),
    ).toBeCloseTo(learnedPoints(visits(1)));
    expect(learnedPoints(broad)).toBeLessThan(learnedPoints(visits(1)));
  });

  it("saturates: each extra positive rating adds less than the one before", () => {
    const [one, two, three] = [1, 2, 3].map((n) => learnedPoints(visits(n)));
    expect(two! - one!).toBeLessThan(one!);
    expect(three! - two!).toBeLessThan(two! - one!);
  });

  it("caps at 28, below one Kiinnostaa category", () => {
    const points = learnedPoints(visits(100));
    expect(points).toBe(28);
    const kiinnostaa = getRelevance(
      { ...candidate, museumId: 99 },
      { ...noPreferences, interestWeights: new Map([[NYKYTAIDE, 1]]) },
      today,
    ).score;
    expect(points).toBeLessThan(kiinnostaa);
  });

  it("prefers repeated strong matches over a pile of unrelated starred tags", () => {
    const preferences: UserPreferences = {
      ...noPreferences,
      interestWeights: new Map([
        [1, 2],
        [2, 2],
        [3, 2],
        [4, 2],
      ]),
      learnedAffinity: learnAffinity(visits(4), today),
    };
    const score = (categoryIds: number[]) =>
      getRelevance(
        { ...candidate, museumId: 99, categoryIds },
        preferences,
        today,
      ).score;
    expect(score([1])).toBeGreaterThan(score([2, 3, 4]));
    expect(score([1])).toBeGreaterThan(
      score(Array.from({ length: 18 }, (_, i) => i + 1)),
    );
  });

  it("reorders close candidates", () => {
    const preferences: UserPreferences = {
      ...noPreferences,
      interestWeights: new Map([
        [NYKYTAIDE, 1],
        [2, 1],
      ]),
      learnedAffinity: learnAffinity(visits(2), today),
    };
    const liked = getRelevance(candidate, preferences, today).score;
    const other = getRelevance(
      { ...candidate, categoryIds: [2], museumId: 99 },
      preferences,
      today,
    ).score;
    expect(liked).toBeGreaterThan(other);
  });

  it("lowers the score after negative ratings, symmetrically", () => {
    expect(learnedPoints(visits(2, "2"))).toBeCloseTo(
      -learnedPoints(visits(2)),
    );
    expect(learnedPoints(visits(100, "2"))).toBe(-28);
  });

  it("halves an old rating's weight per year", () => {
    const fresh = learnAffinity(visits(1), today).categories.get(NYKYTAIDE);
    const yearOld = learnAffinity(
      visits(1, "4", "2025-09-27"),
      today,
    ).categories.get(NYKYTAIDE);
    expect(yearOld).toBeCloseTo(fresh! / 2, 2);
  });

  it("leaves Ei kiinnosta in charge: a strong liking never makes it eligible", () => {
    const relevance = getRelevance(
      candidate,
      {
        ...noPreferences,
        interestWeights: new Map([[2, 1]]),
        excludedCategoryIds: new Set([NYKYTAIDE]),
        learnedAffinity: learnAffinity(visits(100), today),
      },
      today,
    );
    expect(relevance.score).toBeGreaterThan(0);
    expect(
      isSinulleEligible({ relevance, status: null, hasInterests: true }),
    ).toBe(false);
  });

  it("adds a reason naming what contributed more, and none without ratings", () => {
    const rated = learnAffinity(visits(2), today);
    const byCategory = getRelevance(
      { ...candidate, museumId: 99 },
      { ...noPreferences, learnedAffinity: rated },
      today,
    ).reasons;
    expect(byCategory).toEqual([
      expect.objectContaining({ type: "learned", basis: "category" }),
    ]);
    const byMuseum = getRelevance(
      { ...candidate, categoryIds: [3] },
      { ...noPreferences, learnedAffinity: rated },
      today,
    ).reasons;
    expect(byMuseum).toEqual([
      expect.objectContaining({ type: "learned", basis: "museum" }),
    ]);
    expect(getRelevance(candidate, noPreferences, today).reasons).toEqual([]);
  });
});

it("counts distinct return days and other saves, never the candidate itself", () => {
  const visit = { museumId: 1, visitedOn: today };
  const bonus = museumInterest(
    [
      visit,
      visit,
      { ...visit, visitedOn: "2026-09-20" },
      { ...visit, visitedOn: "2024-01-01" },
    ],
    [
      { museumId: 1, exhibitionId: 5 },
      { museumId: 1, exhibitionId: 6 },
    ],
    today,
  );
  expect(bonus(1, [5, 6])).toBe(3);
  expect(bonus(1, [5])).toBe(6);
  expect(bonus(1, [7])).toBe(9);
  expect(bonus(2, [8])).toBe(0);
  expect(museumInterest([visit, visit], [], today)(1, [9])).toBe(0);
});

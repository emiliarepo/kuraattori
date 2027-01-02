import { describe, expect, it } from "vitest";
import { learnContent } from "./exhibition-content";
import { getRelevance } from "./relevance";
import { isSinulleEligible, rankSinulle } from "./ranking";

const today = "2027-01-02";
const show = {
  museumId: 1,
  titleFi: "Ilta ja valo",
  descriptionFi: "Moniaistinen installaatio",
};
const liked = {
  ...show,
  titleFi: "Sävellys",
  rating: "4" as const,
  visitedAt: today,
};
const second = { ...liked, titleFi: "Uusi päivä" };
describe("learning from exhibition text", () => {
  it("requires repeat evidence and respects negative, neutral and old ratings", () => {
    expect(learnContent([liked], today)(show)).toBeUndefined();
    expect(
      learnContent([liked, { ...second, rating: "3" }], today)(show),
    ).toBeUndefined();
    expect(
      learnContent([liked, { ...second, rating: "2" }], today)(show),
    ).toBeUndefined();
    const fresh = learnContent([liked, second], today)(show)!;
    expect(fresh.points).toBeGreaterThan(0);
    expect(
      learnContent(
        [liked, second].map((x) => ({ ...x, rating: "2" })),
        today,
      )(show)?.points,
    ).toBeCloseTo(-fresh.points);
    expect(
      learnContent(
        [liked, second].map((x) => ({ ...x, visitedAt: "2026-01-02" })),
        today,
      )(show)!.points,
    ).toBeLessThan(fresh.points);
    expect(
      learnContent(
        [liked, second],
        today,
      )({ ...show, descriptionFi: "Videopeli ja musiikkia." }),
    ).toBeUndefined();
  });
  it("recognises full titles at the same museum and ignores short, partial or disliked titles", () => {
    const titleFi = "Auringon kokoelma";
    const related = {
      ...show,
      descriptionFi: "Näyttely jatkaa sarjaa Auringon kokoelma.",
    };
    const match = learnContent([{ ...liked, titleFi }], today);
    expect(match(related)?.basis).toBe("related");
    expect(match({ ...related, museumId: 2 })).toBeUndefined();
    expect(
      match({ ...related, descriptionFi: "Auringon kokoelmakuvasto" }),
    ).toBeUndefined();
    expect(
      learnContent([{ ...liked, titleFi: "kokoelma" }], today)(related),
    ).toBeUndefined();
    expect(
      learnContent([{ ...liked, titleFi, rating: "2" }], today)(related),
    ).toBeUndefined();
  });
  it("can surface untagged work without bypassing explicit exclusions or visit status", () => {
    const contentMatch = learnContent([liked, second], today)(show);
    const relevance = getRelevance(
      {
        contentMatch,
        categoryIds: [],
        region: null,
        museumId: 1,
        firstSeenAt: null,
      },
      {
        interestWeights: new Map([[1, 1]]),
        excludedCategoryIds: new Set(),
        preferredRegions: new Set(),
        followedMuseumIds: new Set(),
      },
      today,
    );
    const input = { relevance, status: null, hasInterests: true };
    expect(isSinulleEligible(input)).toBe(true);
    expect(isSinulleEligible({ ...input, status: "visited" })).toBe(false);
    expect(
      isSinulleEligible({
        ...input,
        relevance: { ...relevance, hasExcludedMatch: true },
      }),
    ).toBe(false);
  });
  it("spreads close matches across museums but retains strong picks and all candidates", () => {
    const pick = (id: number, venue: number, score: number) => ({
      exhibition: { id },
      museum: { id: venue },
      score,
      urgency: 0,
    });
    const picks = [
      pick(1, 1, 100),
      pick(2, 1, 99),
      pick(3, 1, 98),
      pick(4, 2, 94),
      pick(5, 3, 60),
    ];
    expect(rankSinulle(picks).map((x) => x.exhibition.id)).toEqual([
      1, 4, 2, 3, 5,
    ]);
    expect(picks[1]?.score).toBe(99);
  });
});

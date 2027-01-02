import type { ContentMatch } from "./exhibition-content";
import type { ExhibitionFormat } from "./exhibition-formats";
import { daysBetween } from "./dates";
import { NO_LEARNED_AFFINITY, type LearnedAffinity } from "./learned-affinity";

const FIRST_CATEGORY_POINTS = 40;
const ADDITIONAL_CATEGORY_POINTS = 15;
const REGION_POINTS = 20;
const MUSEUM_POINTS = 15;
const NEW_POINTS = 10;
const NEW_WITHIN_DAYS = 14;
// In Sinulle, extra tags are supporting evidence. Three starred tags
// should not outweigh a favourite museum and a history of good visits.
const SINULLE_EXTRA_POINTS = 2;
const LEARNED_CATEGORY_MAX = 20;
const LEARNED_MUSEUM_MAX = 10;
const LEARNED_CAP = 28;
const LEARNED_SATURATION = 6;

/** `1` = Kiinnostaa, `2` = Erityisesti. `-1` ("Ei kiinnosta") never scores; see `excludedCategoryIds`. */
export type InterestWeight = 1 | 2;

export type RelevanceReason =
  | ({ readonly type: "content" } & ContentMatch)
  | {
      readonly type: "keyword";
      readonly keyword: string;
      readonly points: number;
    }
  | {
      readonly type: "format";
      readonly format: ExhibitionFormat;
      readonly points: number;
    }
  | {
      readonly type: "category";
      readonly categoryId: number;
      readonly weight: InterestWeight;
      readonly points: number;
    }
  | { readonly type: "region"; readonly points: number }
  | { readonly type: "museum"; readonly points: number }
  | { readonly type: "new"; readonly points: number }
  | {
      readonly type: "learned";
      /** Negative after low ratings; such a reason lowers the score but is never shown. */
      readonly points: number;
      /** Whichever of the two contributed more. */
      readonly basis: "category" | "museum";
    };

export interface RelevanceResult {
  readonly score: number;
  readonly reasons: readonly RelevanceReason[];
  /** The exhibition has a category the user marked "Ei kiinnosta". */
  readonly hasExcludedMatch: boolean;
}

export interface RelevanceExhibition {
  readonly contentMatch?: ContentMatch;
  readonly keywordMatch?: { keyword: string; inTitle: boolean };
  readonly preferredFormat?: ExhibitionFormat;
  readonly categoryIds: readonly number[];
  readonly region: string | null;
  readonly museumId: number;
  /** Null when "first seen" carries no signal, e.g. right after the initial import. */
  readonly firstSeenAt: string | null;
}

export interface UserPreferences {
  readonly interestWeights: ReadonlyMap<number, InterestWeight>;
  readonly excludedCategoryIds: ReadonlySet<number>;
  readonly preferredRegions: ReadonlySet<string>;
  readonly followedMuseumIds: ReadonlySet<number>;
  /** Only on the user's own pages; absent means no learned signal. */
  readonly learnedAffinity?: LearnedAffinity;
}

function saturate(net: number, max: number): number {
  return (
    Math.sign(net) * max * (1 - Math.exp(-Math.abs(net) / LEARNED_SATURATION))
  );
}

function learnedReason(
  exhibition: RelevanceExhibition,
  affinity: LearnedAffinity,
): RelevanceReason | null {
  const tags = [...new Set(exhibition.categoryIds)];
  const categoryNet = tags.reduce(
    (sum, categoryId) => sum + (affinity.categories.get(categoryId) ?? 0),
    0,
  );
  const category = saturate(
    categoryNet / Math.sqrt(tags.length || 1),
    LEARNED_CATEGORY_MAX,
  );
  const museum = saturate(
    affinity.museums.get(exhibition.museumId) ?? 0,
    LEARNED_MUSEUM_MAX,
  );
  const points = Math.max(
    -LEARNED_CAP,
    Math.min(LEARNED_CAP, category + museum),
  );
  if (points === 0) return null;
  return {
    type: "learned",
    points,
    basis: Math.abs(museum) > Math.abs(category) ? "museum" : "category",
  };
}

export function getRelevance(
  exhibition: RelevanceExhibition,
  preferences: UserPreferences,
  today: string,
): RelevanceResult {
  const reasons: RelevanceReason[] = [];

  if (exhibition.keywordMatch)
    reasons.push({
      type: "keyword",
      keyword: exhibition.keywordMatch.keyword,
      points: exhibition.keywordMatch.inTitle ? 65 : 36,
    });
  if (exhibition.preferredFormat)
    reasons.push({
      type: "format",
      format: exhibition.preferredFormat,
      points: 24,
    });
  if (exhibition.contentMatch)
    reasons.push({ type: "content", ...exhibition.contentMatch });
  const tags = [...new Set(exhibition.categoryIds)];
  const matches = tags
    .map((categoryId) => ({
      categoryId,
      weight: preferences.interestWeights.get(categoryId),
    }))
    .filter(
      (match): match is { categoryId: number; weight: InterestWeight } =>
        match.weight !== undefined,
    )
    .sort((a, b) => b.weight - a.weight);

  const extra = preferences.learnedAffinity
    ? SINULLE_EXTRA_POINTS
    : ADDITIONAL_CATEGORY_POINTS;
  // A catalogue entry tagged with most topics is a weak predictor of taste.
  // Leave focused listings alone and soften the contribution of broader ones.
  const specificity =
    preferences.learnedAffinity && tags.length > 4
      ? Math.sqrt(4 / tags.length)
      : 1;
  matches.slice(0, 3).forEach(({ categoryId, weight }, index) => {
    const points =
      (index === 0 ? FIRST_CATEGORY_POINTS : extra) * weight * specificity;
    if (points > 0)
      reasons.push({ type: "category", categoryId, weight, points });
  });

  if (
    exhibition.region !== null &&
    preferences.preferredRegions.has(exhibition.region)
  ) {
    reasons.push({ type: "region", points: REGION_POINTS });
  }

  if (preferences.followedMuseumIds.has(exhibition.museumId)) {
    reasons.push({ type: "museum", points: MUSEUM_POINTS });
  }

  if (
    exhibition.firstSeenAt !== null &&
    daysBetween(exhibition.firstSeenAt, today) <= NEW_WITHIN_DAYS
  ) {
    reasons.push({ type: "new", points: NEW_POINTS });
  }

  const learned = learnedReason(
    exhibition,
    preferences.learnedAffinity ?? NO_LEARNED_AFFINITY,
  );
  if (learned !== null) reasons.push(learned);

  return {
    score: reasons.reduce((sum, reason) => sum + reason.points, 0),
    reasons,
    hasExcludedMatch: exhibition.categoryIds.some((categoryId) =>
      preferences.excludedCategoryIds.has(categoryId),
    ),
  };
}

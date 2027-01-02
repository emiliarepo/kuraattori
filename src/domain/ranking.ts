import { daysBetween, type ExhibitionDates } from "./dates";
import { ENDING_SOON_DAYS } from "./urgency";
import type { RelevanceResult } from "./relevance";
import type { UserExhibitionStatus } from "./status";

export interface SinulleEligibilityInput {
  readonly relevance: RelevanceResult;
  readonly status: UserExhibitionStatus | null;
  readonly hasInterests: boolean;
}

/**
 * With interests set, eligibility requires a matching topic, format, keyword or strong content match (urgency alone
 * cannot qualify an exhibition). Without interests, it falls back to region.
 * A category the user marked "Ei kiinnosta" excludes the exhibition, unless
 * it also matches a category weighted "Erityisesti" (2).
 */
export function isSinulleEligible(input: SinulleEligibilityInput): boolean {
  if (input.status === "hidden" || input.status === "visited") return false;
  if (input.relevance.score <= 0) return false;

  if (input.relevance.hasExcludedMatch) {
    const hasStrongMatch = input.relevance.reasons.some(
      (reason) => reason.type === "category" && reason.weight === 2,
    );
    if (!hasStrongMatch) return false;
  }

  if (
    input.relevance.reasons.some(
      (reason) =>
        reason.type === "format" ||
        reason.type === "keyword" ||
        (reason.type === "content" && reason.points >= 8),
    )
  )
    return true;
  if (input.hasInterests) {
    return input.relevance.reasons.some((reason) => reason.type === "category");
  }
  return input.relevance.reasons.some((reason) => reason.type === "region");
}

/** Soft demotions keep a small catalogue useful. Saved shows rejoin
 * discovery during their final fortnight, once open. */
export function getSinulleScore(input: {
  readonly relevance: RelevanceResult;
  readonly dates: ExhibitionDates;
  readonly today: string;
  readonly saved: boolean;
  readonly museumInterest?: number;
}): number {
  const { dates, today, saved, relevance } = input;
  const untilOpen = daysBetween(today, dates.startDate);
  const closing =
    untilOpen <= 0 &&
    dates.endDate !== null &&
    daysBetween(today, dates.endDate) <= ENDING_SOON_DAYS;
  const upcomingPenalty = untilOpen > 0 ? 20 + Math.min(40, untilOpen / 2) : 0;
  const savedPenalty = saved && !closing ? 32 : 0;
  // Permanent displays remain available, but make room for fresh discoveries.
  const permanentPenalty =
    dates.endDate === null ? Math.min(12, Math.max(0, -untilOpen) / 60) : 0;
  // A strong match may rescue a disliked topic, but the explicit dislike still counts.
  const exclusionPenalty = relevance.hasExcludedMatch ? 20 : 0;
  return (
    relevance.score +
    (input.museumInterest ?? 0) -
    upcomingPenalty -
    savedPenalty -
    permanentPenalty -
    exclusionPenalty
  );
}

export function compareSinulle(
  a: { score: number; urgency: number; exhibition: { id: number } },
  b: { score: number; urgency: number; exhibition: { id: number } },
) {
  return (
    b.score - a.score ||
    b.urgency - a.urgency ||
    a.exhibition.id - b.exhibition.id
  );
}

/** A small, bounded cost for showing the same venue repeatedly gives other
 * museums a turn among close matches. No quota, and no loss in small regions. */
export function rankSinulle<
  T extends {
    score: number;
    urgency: number;
    exhibition: { id: number };
    museum: { id: number };
  },
>(picks: readonly T[]) {
  const counts = new Map<number, number>();
  return [...picks]
    .sort(compareSinulle)
    .map((pick) => {
      const previous = counts.get(pick.museum.id) ?? 0;
      counts.set(pick.museum.id, previous + 1);
      return { ...pick, score: pick.score - Math.min(2, previous) * 8 };
    })
    .sort(compareSinulle);
}

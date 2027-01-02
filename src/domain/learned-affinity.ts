import { daysBetween } from "./dates";
import { ratingSignal, type VisitRating } from "./visit-rating";

/** A rating's weight halves every year: tastes drift, and a recent rating says more than an old one. */
export const RATING_HALF_LIFE_DAYS = 365;

export interface RatedVisit {
  readonly categoryIds: readonly number[];
  readonly museumId: number;
  readonly rating: VisitRating;
  /** `YYYY-MM-DD`; null counts as today. */
  readonly visitedAt: string | null;
}

/** Decayed net ratings per category and per museum. */
export interface LearnedAffinity {
  readonly categories: ReadonlyMap<number, number>;
  readonly museums: ReadonlyMap<number, number>;
}

export const NO_LEARNED_AFFINITY: LearnedAffinity = {
  categories: new Map(),
  museums: new Map(),
};

export function learnAffinity(
  visits: readonly RatedVisit[],
  today: string,
): LearnedAffinity {
  const categories = new Map<number, number>();
  const museums = new Map<number, number>();
  const add = (map: Map<number, number>, id: number, amount: number) =>
    map.set(id, (map.get(id) ?? 0) + amount);

  for (const visit of visits) {
    const ageDays =
      visit.visitedAt === null
        ? 0
        : Math.max(0, daysBetween(visit.visitedAt, today));
    const amount =
      ratingSignal(visit.rating) * 0.5 ** (ageDays / RATING_HALF_LIFE_DAYS);
    // Unit-length tag vectors keep one broad exhibition from voting once per tag.
    const tags = new Set(visit.categoryIds);
    for (const categoryId of tags)
      add(categories, categoryId, amount / Math.sqrt(tags.size));
    add(museums, visit.museumId, amount);
  }
  return { categories, museums };
}

/** A return trip is stronger evidence than seeing several shows in one outing.
 * Only use this person's positive visits and active saves, never site traffic.
 * Limit the effect to less than an explicit museum follow. */
export function museumInterest(
  visits: readonly { museumId: number; visitedOn: string }[],
  saves: readonly { museumId: number; exhibitionId: number }[],
  today: string,
) {
  const days = new Map<number, Set<string>>();
  for (const { museumId, visitedOn } of visits) {
    if (
      visitedOn > today ||
      daysBetween(visitedOn, today) > RATING_HALF_LIFE_DAYS
    )
      continue;
    const set = days.get(museumId) ?? new Set<string>();
    set.add(visitedOn);
    days.set(museumId, set);
  }
  const saved = new Map<number, Set<number>>();
  for (const { museumId, exhibitionId } of saves) {
    const set = saved.get(museumId) ?? new Set<number>();
    set.add(exhibitionId);
    saved.set(museumId, set);
  }
  return (museumId: number, memberIds: readonly number[]) => {
    const returns = Math.max(0, (days.get(museumId)?.size ?? 0) - 1);
    const ids = saved.get(museumId);
    const others = ids
      ? ids.size - memberIds.filter((id) => ids.has(id)).length
      : 0;
    return Math.min(10, 3 * returns + 3 * Math.min(2, others));
  };
}

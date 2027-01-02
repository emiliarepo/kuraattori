export const STARS = ["1", "2", "3", "4", "5"] as const;
export type VisitRating = (typeof STARS)[number];

export function ratingSignal(rating: VisitRating): number {
  return Number(rating) - 3;
}

/** One day the user saw an exhibition. A visited exhibition has one or more, on distinct days. */
export interface Visit {
  readonly id: number;
  /** ISO date in Europe/Helsinki. */
  readonly visitedOn: string;
  readonly note: string | null;
}

export const VISIT_NOTE_MAX_LENGTH = 500;

/** A visit can't predate the exhibition or lie in the future. */
export function isVisitDateAllowed(
  visitedOn: string,
  startDate: string,
  today: string,
): boolean {
  return visitedOn >= startDate && visitedOn <= today;
}

/** Leaving Käyty deletes every visit; ask first when that loses more than a bare date. */
export function clearingLosesHistory(
  visits: readonly Pick<Visit, "note">[],
): boolean {
  return visits.length > 1 || visits.some((visit) => visit.note);
}

/** Noon UTC stays on the same day in Helsinki, so `Intl` formatting in that zone shows `visitedOn`. */
export function visitDate(visitedOn: string): Date {
  return new Date(`${visitedOn}T12:00:00Z`);
}

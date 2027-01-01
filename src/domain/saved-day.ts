import { addDays, getPhase, type ExhibitionDates } from "./dates";
import { MAX_DAY_STOPS } from "./day-plan";
import { hoursOn, weekdayIndex, type WeeklyHours } from "./opening-hours";

export interface DayExhibition extends ExhibitionDates {
  id: number;
  city: string | null;
  hours: WeeklyHours | null;
}

export function nextSaturday(today: string) {
  const saturday = 5;
  return addDays(today, (saturday - weekdayIndex(today) + 7) % 7 || 7);
}

/** Weekly hours repeat, so one week covers every possible opening day. */
export function firstVisitDay(
  exhibition: ExhibitionDates,
  hours: WeeklyHours | null | undefined,
  today: string,
) {
  const first = exhibition.startDate > today ? exhibition.startDate : today;
  for (let offset = 0; offset < 7; offset++) {
    const date = addDays(first, offset);
    if (exhibition.endDate && date > exhibition.endDate) break;
    if (hoursOn(hours, date) !== null) return date;
  }
  return null;
}

export function savedCities(items: readonly DayExhibition[], today: string) {
  const counts = new Map<string, number>();
  for (const item of items) {
    const phase = getPhase(item, today);
    if (!item.city || phase === "ended") continue;
    const available =
      phase === "current" && hoursOn(item.hours, today) !== null;
    counts.set(item.city, (counts.get(item.city) ?? 0) + Number(available));
  }
  return [...counts.keys()].sort(
    (a, b) => counts.get(b)! - counts.get(a)! || a.localeCompare(b, "fi"),
  );
}

export function savedDay(
  items: readonly DayExhibition[],
  city: string,
  date: string,
  today: string,
) {
  if (date < today || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const matches = items.filter(
    (item) => item.city === city && getPhase(item, date) === "current",
  );
  const eligible = matches.filter((item) => hoursOn(item.hours, date) !== null);
  const selected = eligible.slice(0, MAX_DAY_STOPS);
  return {
    ids: selected.map((item) => item.id),
    count: eligible.length,
    closed: matches.length - eligible.length,
    unknownHours: selected.some((item) => !item.hours),
  };
}

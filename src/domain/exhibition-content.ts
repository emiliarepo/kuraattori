import { formatPatterns, words } from "./exhibition-formats";
import { RATING_HALF_LIFE_DAYS } from "./learned-affinity";
import { daysBetween } from "./dates";
import { ratingSignal, type VisitRating } from "./visit-rating";

interface Show {
  museumId: number;
  titleFi: string;
  descriptionFi: string | null;
}

const media = [
  formatPatterns.installation,
  formatPatterns.media,
  formatPatterns.retrospective,
  /maalau[skt]|maalaustaide|taidemaal/iu,
  /veisto[sk]/iu,
  /valokuvatai|valokuvanäyttely|valokuvaaj/iu,
  /lasitai|keramiik|keramiis/iu,
  /taidegrafii|grafiikan|grafiikka/iu,
  /tekstiilitai|kuitutai|ryijy/iu,
];

// The start of a description usually covers the exhibition itself. The rest
// often lists an artist's other work or a museum's wider programme.
function opening(show: Show) {
  return show.titleFi + " " + (show.descriptionFi ?? "").slice(0, 1200);
}

export interface ContentMatch {
  points: number;
  basis: "medium" | "related";
}

/** Learn from this user's rated shows once per request. No cross-user data. */
export function learnContent(
  visits: readonly (Show & { rating: VisitRating; visitedAt: string | null })[],
  today: string,
) {
  const evidence = media.map((pattern) => ({ pattern, count: 0, net: 0 }));
  const titles = new Map<number, Map<string, number>>();
  for (const visit of visits) {
    const age = visit.visitedAt
      ? Math.max(0, daysBetween(visit.visitedAt, today))
      : 0;
    const signal =
      ratingSignal(visit.rating) * 0.5 ** (age / RATING_HALF_LIFE_DAYS);
    if (!signal) continue;
    const text = opening(visit);
    const matches = evidence.filter((x) => x.pattern.test(text));
    for (const entry of matches) {
      entry.count++;
      entry.net += signal / Math.sqrt(matches.length);
    }
    const title = words(visit.titleFi);
    if (signal > 0 && title.length >= 12 && title.includes(" ")) {
      const atVenue = titles.get(visit.museumId) ?? new Map<string, number>();
      atVenue.set(title, Math.max(atVenue.get(title) ?? 0, signal));
      titles.set(visit.museumId, atVenue);
    }
  }
  const learned = evidence.filter((x) => x.count >= 2 && Math.abs(x.net) >= 1);
  return (show: Show): ContentMatch | undefined => {
    const atVenue = titles.get(show.museumId);
    const text = opening(show);
    if (atVenue) {
      const normalized = " " + words(text) + " ";
      let strength = 0;
      for (const [title, signal] of atVenue) {
        if (normalized.includes(" " + title + " "))
          strength = Math.max(strength, signal);
      }
      if (strength >= 0.5)
        return { basis: "related", points: Math.min(24, 22 * strength) };
    }
    // Average matching media so listing several cannot stack bonuses.
    const matches = learned.filter((x) => x.pattern.test(text));
    if (!matches.length) return undefined;
    const net = matches.reduce((sum, x) => sum + x.net, 0) / matches.length;
    return { basis: "medium", points: 14 * Math.tanh(net / 3) };
  };
}

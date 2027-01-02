import { haversineKm, type Coordinates } from "./day-plan";

type LocatedPick = { score: number; location: Coordinates | null };

// A short walk earns at most 10 points. A trip across town (~8 km)
// is neutral. Even a distant show can win on a strong topic match.
export function byProximity<T extends LocatedPick>(
  picks: readonly T[],
  origin: Coordinates | null,
) {
  if (!origin) return picks;
  return picks
    .map((pick) => ({
      pick,
      adjusted:
        pick.score +
        (pick.location
          ? Math.max(
              -20,
              Math.min(10, (8 - haversineKm(origin, pick.location)) * 1.6),
            )
          : 0),
    }))
    .sort((a, b) => b.adjusted - a.adjusted)
    .map(({ pick }) => pick);
}

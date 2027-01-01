import { describe, expect, it } from "vitest";

import { MAX_DAY_STOPS } from "./day-plan";
import {
  firstVisitDay,
  nextSaturday,
  savedCities,
  savedDay,
  type DayExhibition,
} from "./saved-day";

const today = "2026-09-25";
const saturday = "2026-09-26";
const open = { open: "10:00", close: "18:00" };
const show: DayExhibition = {
  id: 1,
  city: "Turku",
  startDate: today,
  endDate: null,
  hours: [null, null, null, null, open, null, null],
};

describe("saved museum day", () => {
  it("offers cities with ongoing or future shows, favouring the most matches today", () => {
    expect(
      savedCities(
        [
          { ...show, city: "Helsinki", startDate: saturday },
          { ...show, city: "Tampere", endDate: "2026-09-24" },
          { ...show, city: null },
          show,
          { ...show, id: 2 },
        ],
        today,
      ),
    ).toEqual(["Turku", "Helsinki"]);
  });

  it("includes both run boundaries, separates closures and keeps uncertain hours visible", () => {
    const items = [
      { ...show, endDate: today },
      { ...show, id: 2, city: "Helsinki" },
      { ...show, id: 3, startDate: saturday, hours: null },
      { ...show, id: 4 },
    ];
    expect(savedDay(items, "Turku", today, today)).toEqual({
      ids: [1, 4],
      count: 2,
      closed: 0,
      unknownHours: false,
    });
    expect(savedDay(items, "Turku", saturday, today)).toEqual({
      ids: [3],
      count: 1,
      closed: 1,
      unknownHours: true,
    });
    expect(savedDay(items, "Helsinki", saturday, today)?.ids).toEqual([]);
    expect(savedDay(items, "Turku", "", today)).toBeNull();
    expect(savedDay(items, "Turku", "2026-09-24", today)).toBeNull();
  });

  it("keeps list order and the full count when the itinerary fills up", () => {
    const items = Array.from({ length: MAX_DAY_STOPS + 2 }, (_, i) => ({
      ...show,
      id: 10 - i,
    }));
    const day = savedDay(items, "Turku", today, today);
    expect(day?.count).toBe(8);
    expect(day?.ids).toEqual([10, 9, 8, 7, 6, 5]);
  });

  it("always offers a future Saturday, even on Saturday and at year end", () => {
    expect(nextSaturday(today)).toBe(saturday);
    expect(nextSaturday(saturday)).toBe("2026-10-03");
    expect(nextSaturday("2026-12-31")).toBe("2027-01-02");
  });

  it("starts at the next possible visit without going past closing day", () => {
    expect(firstVisitDay(show, show.hours, today)).toBe(today);
    expect(firstVisitDay(show, show.hours, saturday)).toBe("2026-10-02");
    expect(firstVisitDay({ ...show, startDate: saturday }, null, today)).toBe(
      saturday,
    );
    expect(
      firstVisitDay({ ...show, endDate: saturday }, show.hours, saturday),
    ).toBeNull();
    expect(
      firstVisitDay({ ...show, endDate: today }, null, saturday),
    ).toBeNull();
  });
});

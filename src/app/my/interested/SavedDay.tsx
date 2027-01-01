"use client";

import Link from "next/link";
import { useState } from "react";

import { Icon } from "~/app/_components/Icon";
import { dayPlanHref } from "~/app/_lib/day-plan-params";
import { MAX_DAY_STOPS, MIN_DAY_STOPS } from "~/domain/day-plan";
import {
  nextSaturday,
  savedCities,
  savedDay,
  type DayExhibition,
} from "~/domain/saved-day";
import { useI18n } from "~/i18n/client";

export function SavedDay({
  items,
  today,
}: {
  items: readonly DayExhibition[];
  today: string;
}) {
  const { t } = useI18n();
  const copy = t.pages.my.savedDay;
  const cities = savedCities(items, today);
  const [pickedCity, setCity] = useState("");
  const [date, setDate] = useState(today);
  const city = cities.includes(pickedCity) ? pickedCity : cities[0];

  if (!city)
    return (
      <Link href="/exhibitions" className="btn btn-primary mb-6">
        {t.landing.browse}
      </Link>
    );

  const day = savedDay(items, city, date, today);
  const shortcuts = [
    { date: today, label: t.pages.hours.label },
    { date: nextSaturday(today), label: copy.saturday },
  ];

  return (
    <section
      aria-labelledby="saved-day"
      className="bg-cobalt text-cream mb-4 grid items-center gap-4 p-4 sm:p-6 lg:grid-cols-[1fr_auto_auto] lg:gap-8"
    >
      <div>
        <h2 id="saved-day" className="text-headline text-3xl sm:text-4xl">
          {t.pages.trip.planDay}
        </h2>
        <div aria-live="polite" className="mt-2 text-sm">
          {!day ? (
            <p>{copy.pickDate}</p>
          ) : (
            <>
              <p className="font-bold tabular-nums">
                {copy.matches(day.count)}
              </p>
              {day.closed > 0 && <p>{copy.closed(day.closed)}</p>}
              {day.unknownHours && <p>{t.pages.hours.unknown}</p>}
              {day.count > MAX_DAY_STOPS && <p>{copy.limit(MAX_DAY_STOPS)}</p>}
              {day.count < MIN_DAY_STOPS && <p>{copy.addMore}</p>}
            </>
          )}
        </div>
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-3">
        <label className="text-kicker flex min-w-0 flex-col gap-1">
          {t.pages.day.city}
          <select
            value={city}
            onChange={(event) => setCity(event.target.value)}
            className="bg-cream text-ink min-h-11 w-full min-w-0 px-2 text-base font-normal tracking-normal normal-case"
          >
            {cities.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label className="text-kicker flex min-w-0 flex-col gap-1">
          {t.pages.day.date}
          <input
            type="date"
            min={today}
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="bg-cream text-ink min-h-11 w-full min-w-0 px-2 text-base font-normal tracking-normal normal-case scheme-light"
          />
        </label>
        <div className="col-span-2 flex flex-wrap gap-2">
          {shortcuts.map((shortcut) => (
            <button
              type="button"
              key={shortcut.date}
              aria-pressed={shortcut.date === date}
              onClick={() => setDate(shortcut.date)}
              className="btn aria-pressed:bg-cream aria-pressed:text-cobalt border px-3 text-xs"
            >
              {shortcut.label}
            </button>
          ))}
        </div>
      </div>
      {day && (
        <Link
          prefetch={false}
          href={dayPlanHref({ city, date, ids: day.ids })}
          className="btn bg-orange text-ink hover:bg-cream hover:text-cobalt gap-3"
        >
          {day.count < MIN_DAY_STOPS ? copy.choose : copy.route}
          <Icon name="arrow" />
        </Link>
      )}
    </section>
  );
}

"use client";

import { addDays } from "~/domain/dates";
import { INTL_LOCALE } from "~/i18n/locales";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useOptimistic,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  browseFiltersToParams,
  ENDING_WITHIN_OPTIONS,
  parseBrowseFilters,
  type BrowseFilters,
} from "~/app/_lib/browse-filters";
import { usePendingNavigation } from "~/app/_components/PendingNavigation";
import { useBackToClose } from "~/app/_lib/use-back-to-close";
import { Icon } from "~/app/_components/Icon";
import { ENDING_SOON_DAYS } from "~/domain/urgency";
import { useI18n } from "~/i18n/client";

export type FilterOption = { id: number; label: string; lang?: "fi" };

function toggleId(ids: readonly number[], id: number) {
  return ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id];
}

function FilterFields({
  filters,
  cities,
  museums,
  categories,
  showMuseumCardFilter,
  update,
}: {
  update: (patch: Partial<BrowseFilters>) => void;
  filters: BrowseFilters;
  cities: readonly string[];
  museums: readonly FilterOption[];
  categories: readonly FilterOption[];
  showMuseumCardFilter: boolean;
}) {
  const { t } = useI18n();
  const [museumFilter, setMuseumFilter] = useState("");
  const normalizedMuseumFilter = museumFilter.trim().toLowerCase();

  return (
    <div className="flex flex-col gap-6 font-sans">
      <fieldset className="flex flex-col gap-2">
        <legend className="text-kicker mb-1">{t.pages.browse.state}</legend>
        <label className="flex min-h-11 shrink-0 items-center gap-2 text-sm sm:min-h-0">
          <input
            type="radio"
            name="state"
            value="current"
            checked={!filters.on && filters.state === "current"}
            onChange={() => update({ state: "current" })}
            className="accent-signal h-4 w-4 flex-none"
          />
          {t.pages.browse.stateCurrent}
        </label>
        <label className="flex min-h-11 shrink-0 items-center gap-2 text-sm sm:min-h-0">
          <input
            type="radio"
            name="state"
            value="upcoming"
            checked={filters.state === "upcoming"}
            onChange={() => update({ state: "upcoming" })}
            className="accent-signal h-4 w-4 flex-none"
          />
          {t.pages.browse.stateUpcoming}
        </label>
      </fieldset>

      <label className="text-kicker flex flex-col gap-1.5">
        {t.pages.browse.city}
        <select
          name="city"
          value={filters.city ?? ""}
          onChange={(event) => update({ city: event.target.value || null })}
          className="border-rule-soft bg-bg focus:border-fg min-h-11 w-full min-w-0 rounded-3xl border px-4 py-2 text-base font-normal tracking-normal normal-case"
        >
          <option value="">{t.pages.browse.allCities}</option>
          {cities.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
      </label>

      <label className="text-kicker flex flex-col gap-1.5">
        {t.pages.browse.endingWithin}
        <select
          name="ending"
          value={filters.endingWithinDays ?? ""}
          onChange={(event) =>
            update({ endingWithinDays: Number(event.target.value) || null })
          }
          className="border-rule-soft bg-bg focus:border-fg min-h-11 w-full min-w-0 rounded-3xl border px-4 py-2 text-base font-normal tracking-normal normal-case"
        >
          <option value="">{t.pages.browse.endingWithinAny}</option>
          {ENDING_WITHIN_OPTIONS.map((days) => (
            <option key={days} value={days}>
              {t.pages.browse.endingWithinDays(days)}
            </option>
          ))}
        </select>
      </label>

      {showMuseumCardFilter && (
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold sm:min-h-0">
          <input
            type="checkbox"
            name="card"
            value="1"
            checked={filters.museumCardOnly}
            onChange={(event) =>
              update({ museumCardOnly: event.target.checked })
            }
            className="accent-signal h-4 w-4 flex-none"
          />
          {t.pages.browse.museumCardOnly}
        </label>
      )}

      {museums.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-kicker mb-1">{t.pages.browse.museums}</legend>
          <input
            type="search"
            value={museumFilter}
            onChange={(event) => setMuseumFilter(event.target.value)}
            placeholder={t.pages.browse.museumFilter}
            aria-label={t.pages.browse.museumFilter}
            className="border-rule-soft bg-bg focus:border-fg min-h-11 w-full min-w-0 rounded-3xl border px-4 py-2 text-base font-normal tracking-normal normal-case"
          />
          <div className="flex max-h-48 flex-col overflow-y-auto sm:gap-2">
            {museums.map((museum) => (
              <label
                key={museum.id}
                className={
                  museum.label.toLowerCase().includes(normalizedMuseumFilter)
                    ? "flex min-h-11 shrink-0 items-center gap-2 text-sm sm:min-h-0"
                    : "hidden"
                }
              >
                <input
                  type="checkbox"
                  name="museum"
                  value={museum.id}
                  checked={filters.museumIds.includes(museum.id)}
                  onChange={() =>
                    update({
                      museumIds: toggleId(filters.museumIds, museum.id),
                    })
                  }
                  className="accent-signal h-4 w-4 flex-none"
                />
                <span lang={museum.lang}>{museum.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {categories.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-kicker mb-1">
            {t.pages.browse.categories}
          </legend>
          <div className="flex max-h-48 flex-col overflow-y-auto sm:gap-2">
            {categories.map((category) => (
              <label
                key={category.id}
                className="flex min-h-11 shrink-0 items-center gap-2 text-sm sm:min-h-0"
              >
                <input
                  type="checkbox"
                  name="category"
                  value={category.id}
                  checked={filters.categoryIds.includes(category.id)}
                  onChange={() =>
                    update({
                      categoryIds: toggleId(filters.categoryIds, category.id),
                    })
                  }
                  className="accent-signal h-4 w-4 flex-none"
                />
                <span lang={category.lang}>{category.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

export function FilterSheet(props: {
  today: string;
  filters: BrowseFilters;
  cities: readonly string[];
  museums: readonly FilterOption[];
  categories: readonly FilterOption[];
  showMuseumCardFilter: boolean;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [filters, showFilters] = useOptimistic(props.filters);
  const [draft, setDraft] = useState<string | null>(null);
  const search = draft ?? filters.search ?? "";
  const { pending, start } = usePendingNavigation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [formKey, setFormKey] = useState(0);
  const [calendar, setCalendar] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const releaseHistoryEntry = useBackToClose(sheetOpen, () =>
    dialogRef.current?.close(),
  );

  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    function discardDraft() {
      clearTimeout(searchTimer.current);
      setDraft(null);
    }
    window.addEventListener("popstate", discardDraft);
    return () => {
      clearTimeout(searchTimer.current);
      window.removeEventListener("popstate", discardDraft);
    };
  }, []);

  function href(next: BrowseFilters) {
    const query = browseFiltersToParams(next).toString();
    return query ? `/exhibitions?${query}` : "/exhibitions";
  }

  function apply(next: BrowseFilters) {
    clearTimeout(searchTimer.current);
    setDraft(null);
    start(() => {
      showFilters(next);
      router.replace(href(next), { scroll: false });
    });
  }

  function applySearch(value: string) {
    update({ search: value.trim() || null });
  }

  function update(patch: Partial<BrowseFilters>) {
    apply({
      ...filters,
      ...("state" in patch || "endingWithinDays" in patch
        ? { on: undefined }
        : {}),
      search: search.trim() || null,
      page: 1,
      ...patch,
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    update({});
    if (sheetOpen) {
      releaseHistoryEntry();
      dialogRef.current?.close();
    }
  }

  function handleReset() {
    setCalendar(false);
    setFormKey((key) => key + 1);
    apply(parseBrowseFilters({}));
  }

  const weekday = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    weekday: "short",
    timeZone: "UTC",
  });
  const caption = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    dateStyle: "full",
    timeZone: "UTC",
  });
  function choose(on?: string) {
    update({ on, state: "current", endingWithinDays: null });
  }
  const filterCount =
    filters.museumIds.length +
    filters.categoryIds.length +
    Number(!!filters.city) +
    Number(filters.museumCardOnly) +
    Number(
      !!filters.endingWithinDays &&
        filters.endingWithinDays !== ENDING_SOON_DAYS,
    );
  const periods = [
    {
      label: t.pages.browse.stateCurrent,
      state: "current",
      endingWithinDays: null,
    },
    {
      label: t.pages.home.endingSoon,
      state: "current",
      endingWithinDays: ENDING_SOON_DAYS,
    },
    {
      label: t.pages.browse.stateUpcoming,
      state: "upcoming",
      endingWithinDays: null,
    },
  ] as const;

  return (
    <>
      <nav
        aria-label={t.pages.browse.state}
        className="browse-periods sm:col-span-2"
      >
        {periods.map(({ label, state, endingWithinDays }) => {
          const active =
            !filters.on &&
            filters.state === state &&
            filters.endingWithinDays === endingWithinDays;
          const next = href({
            ...filters,
            search: search.trim() || null,
            on: undefined,
            state,
            endingWithinDays,
            page: 1,
          });
          return (
            <Link
              key={label}
              prefetch={false}
              href={next}
              onNavigate={() => {
                setCalendar(false);
                clearTimeout(searchTimer.current);
                setDraft(null);
              }}
              aria-current={active ? "page" : undefined}
              className={`btn px-3 text-xs sm:px-5 sm:text-sm ${active ? "btn-primary" : "btn-secondary"}`}
            >
              {label}
            </Link>
          );
        })}
        <button
          type="button"
          className="btn btn-secondary gap-2"
          aria-label={
            filters.on ? t.pages.browse.allDays : t.pages.browse.pickDay
          }
          aria-expanded={calendar || !!filters.on}
          onClick={() => {
            if (filters.on) choose();
            setCalendar(!(calendar || filters.on));
          }}
        >
          <Icon name="calendar" />
          <span className="hidden sm:inline">
            {filters.on ? t.pages.browse.allDays : t.pages.browse.pickDay}
          </span>
        </button>
      </nav>
      {(calendar || filters.on) && (
        <section className="date-picker sm:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-headline text-2xl">
              {filters.on
                ? caption.format(new Date(filters.on))
                : t.pages.browse.pickDay}
            </h2>
            <input
              aria-label={t.pages.browse.pickDay}
              type="date"
              min={props.today}
              max="9999-12-31"
              value={filters.on ?? ""}
              onChange={(event) => {
                if (event.target.validity.valid)
                  choose(event.target.value || undefined);
              }}
            />
          </div>
          <div className="week-strip">
            {Array.from({ length: 7 }, (_, i) => {
              const date = addDays(props.today, i);
              return (
                <button
                  key={date}
                  type="button"
                  aria-label={caption.format(new Date(date))}
                  aria-pressed={date === filters.on}
                  onClick={() => choose(date)}
                >
                  {weekday.format(new Date(date))}
                  <b>{Number(date.slice(8))}</b>
                </button>
              );
            })}
          </div>
          <p className="text-muted text-sm">{t.pages.browse.knownHours}</p>
        </section>
      )}
      <aside className="mb-6 min-w-0 max-sm:flex max-sm:gap-2 sm:sticky sm:top-6 sm:mb-0 sm:max-h-[calc(100dvh-3rem)] sm:overflow-y-auto sm:overscroll-contain sm:pr-3">
        <form
          role="search"
          className="relative min-w-0 flex-1 sm:mb-6"
          onSubmit={(event) => {
            event.preventDefault();
            applySearch(search);
          }}
        >
          <Icon
            name="search"
            className="text-muted pointer-events-none absolute top-3 left-3 size-5"
          />
          <input
            type="search"
            name="q"
            maxLength={200}
            aria-label={t.pages.browse.search}
            value={search}
            onChange={(event) => {
              const value = event.target.value;
              clearTimeout(searchTimer.current);
              setDraft(value);
              if (!value) applySearch(value);
              else
                searchTimer.current = setTimeout(() => applySearch(value), 350);
            }}
            placeholder={t.pages.browse.searchPlaceholder}
            className="border-rule-soft bg-bg focus:border-fg min-h-11 w-full min-w-0 rounded-3xl border py-2 pr-3 pl-10 text-base"
          />
        </form>
        <div className="hidden sm:block">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 className="text-headline text-3xl">{t.pages.browse.filters}</h2>
            <span role="status" className="text-muted font-sans text-xs">
              {pending ? t.ui.updating : ""}
            </span>
          </div>
          <form
            key={formKey}
            onSubmit={handleSubmit}
            className="flex flex-col gap-6"
          >
            <FilterFields {...props} filters={filters} update={update} />
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="text-muted hover:text-fg py-1 font-sans text-sm underline underline-offset-4"
              >
                {t.pages.browse.resetFilters}
              </button>
            </div>
          </form>
        </div>

        <div className="sm:hidden">
          <button
            type="button"
            onClick={() => {
              dialogRef.current?.showModal();
              setSheetOpen(true);
            }}
            className={`btn relative size-11 p-0 ${filterCount ? "btn-primary" : "btn-secondary"}`}
            aria-haspopup="dialog"
            aria-expanded={sheetOpen}
            aria-label={t.pages.browse.openFilters}
          >
            <Icon name="settings" />
            {filterCount > 0 && (
              <span className="bg-signal text-on-signal absolute -top-1 -right-1 grid size-5 place-items-center rounded-full text-xs">
                {filterCount}
              </span>
            )}
          </button>
          <span className="sr-only" role="status">
            {pending ? t.ui.updating : ""}
          </span>
          <dialog
            ref={dialogRef}
            aria-label={t.pages.browse.filters}
            onClose={() => setSheetOpen(false)}
            className="border-rule-soft bg-bg text-fg fixed inset-x-0 bottom-0 m-0 max-h-[85vh] w-full max-w-none overflow-y-auto rounded-t-3xl border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop:bg-black/40"
          >
            <form
              key={formKey}
              onSubmit={handleSubmit}
              className="flex flex-col gap-6"
            >
              <h2 className="text-headline text-3xl">
                {t.pages.browse.filters}
              </h2>
              <FilterFields {...props} filters={filters} update={update} />
              <div className="bg-bg border-rule-soft sticky bottom-0 -mx-4 flex flex-col gap-2 border-t px-4 pt-3">
                <button
                  type="submit"
                  disabled={pending}
                  className="btn btn-primary"
                >
                  {pending ? t.ui.updating : t.pages.browse.applyFilters}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-muted hover:text-fg py-1 font-sans text-sm underline underline-offset-4"
                >
                  {t.pages.browse.resetFilters}
                </button>
                <button
                  type="button"
                  onClick={() => dialogRef.current?.close()}
                  className="py-1 font-sans text-sm font-semibold underline underline-offset-4"
                >
                  {t.pages.browse.closeFilters}
                </button>
              </div>
            </form>
          </dialog>
        </div>
      </aside>
    </>
  );
}

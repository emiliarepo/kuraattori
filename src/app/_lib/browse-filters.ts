export type BrowseState = "current" | "upcoming";

export interface BrowseFilters {
  readonly on?: string;
  readonly search: string | null;
  readonly city: string | null;
  readonly museumIds: readonly number[];
  readonly categoryIds: readonly number[];
  readonly museumCardOnly: boolean;
  readonly state: BrowseState;
  readonly endingWithinDays: number | null;
  /** How many `PAGE_SIZE` pages are loaded, so "Näytä lisää" survives back navigation and a reload. */
  readonly page: number;
}

const DEFAULT_STATE: BrowseState = "current";
const DEFAULT_PAGE = 1;
/** A generous cap on server-side "load more" pages per request, not a realistic browsing depth. */
const MAX_PAGE = 20;

export const ENDING_WITHIN_OPTIONS = [7, 14, 30, 60] as const;

function nullIfBlank(value: string | undefined): string | null {
  if (!value) return null;
  return value;
}

function parseIds(value: string | undefined): number[] {
  if (!value) return [];
  return [
    ...new Set(
      value
        .split(",")
        .map((part) => Number(part))
        .filter((id) => Number.isInteger(id) && id > 0),
    ),
  ];
}

/** Reads a Next.js `searchParams` object (values may be repeated) into typed Browse filters. */
export function parseBrowseFilters(
  searchParams: Record<string, string | string[] | undefined>,
): BrowseFilters {
  const get = (key: string): string | undefined => {
    const value = searchParams[key];
    return Array.isArray(value) ? value[0] : value;
  };

  const endingWithinDays = Number(get("ending"));
  const on = get("on");
  const validDay =
    on &&
    /^\d{4}-\d{2}-\d{2}$/.test(on) &&
    Number.isFinite(Date.parse(on)) &&
    new Date(on).toISOString().slice(0, 10) === on
      ? on
      : undefined;
  const page = Number(get("page"));
  return {
    on: validDay,
    search: nullIfBlank(get("q")?.trim()),
    city: get("city") ?? null,
    museumIds: parseIds(get("museum")),
    categoryIds: parseIds(get("category")),
    museumCardOnly: get("card") === "1",
    state:
      !validDay && get("state") === "upcoming" ? "upcoming" : DEFAULT_STATE,
    endingWithinDays:
      !validDay && Number.isInteger(endingWithinDays) && endingWithinDays > 0
        ? endingWithinDays
        : null,
    page:
      Number.isInteger(page) && page > DEFAULT_PAGE
        ? Math.min(page, MAX_PAGE)
        : DEFAULT_PAGE,
  };
}

/** The query string for a filter set, omitting anything already at its default. */
export function browseFiltersToParams(filters: BrowseFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.on) params.set("on", filters.on);
  if (filters.search) params.set("q", filters.search);
  if (filters.city) params.set("city", filters.city);
  if (filters.museumIds.length)
    params.set("museum", filters.museumIds.join(","));
  if (filters.categoryIds.length)
    params.set("category", filters.categoryIds.join(","));
  if (filters.museumCardOnly) params.set("card", "1");
  if (filters.state !== DEFAULT_STATE) params.set("state", filters.state);
  if (filters.endingWithinDays)
    params.set("ending", String(filters.endingWithinDays));
  if (filters.page !== DEFAULT_PAGE) params.set("page", String(filters.page));
  return params;
}

/** The corresponding input for `exhibition.list`. */
export function browseFiltersToListInput(filters: BrowseFilters) {
  return {
    on: filters.on,
    search: filters.search ?? undefined,
    city: filters.city ?? undefined,
    museumIds: filters.museumIds.length ? [...filters.museumIds] : undefined,
    categoryIds: filters.categoryIds.length
      ? [...filters.categoryIds]
      : undefined,
    museumCardOnly: filters.museumCardOnly || undefined,
    state: filters.state,
    endingWithinDays: filters.endingWithinDays ?? undefined,
  };
}

/** A chosen city or museum is more specific than the masthead regions, so it replaces them instead of intersecting to nothing. */
export function regionsForBrowse(
  filters: BrowseFilters,
  activeRegions: readonly string[],
): readonly string[] {
  return filters.city || filters.museumIds.length > 0 ? [] : activeRegions;
}

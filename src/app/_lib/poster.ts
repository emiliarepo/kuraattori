import {
  toRowView,
  type ExhibitionRowView,
  type ExhibitionWithDetails,
} from "~/app/_lib/row";
import {
  getDaysRemaining,
  getPhase,
  type ExhibitionDates,
} from "~/domain/dates";
import { type I18n } from "~/i18n";
import { formatDate } from "~/i18n/format";

export const POSTER_LIMIT = 5;

export function posterSlide(
  view: ExhibitionRowView,
  dates: ExhibitionDates,
  today: string,
  { locale, t }: I18n,
) {
  const {
    exhibitionId,
    href,
    imageSources,
    imageAlt,
    title,
    museum,
    city,
    status,
    whyLabel,
  } = view;
  const phase = getPhase(dates, today);
  const days = phase === "current" ? getDaysRemaining(dates, today) : null;
  const date = dates.endDate
    ? `${formatDate(dates.startDate, locale)} – ${formatDate(dates.endDate, locale)}`
    : view.timeBar.remainingLabel;

  // A separator belongs to the imported title. Never infer an artist from a name.
  const parts = /^(.+?)(?:\s+[–—-]\s+|:\s+)(.+)$/.exec(title.text);
  const category = view.categories[0];
  const subtitle = parts
    ? { text: parts[2]!, lang: title.lang }
    : category && { text: category.label, lang: category.lang };

  return {
    exhibitionId,
    href,
    imageSources,
    imageAlt,
    title,
    museum,
    city,
    status,
    whyLabel: subtitle ? whyLabel : null,
    headline: parts?.[1] ?? title.text,
    subtitle:
      subtitle ?? (whyLabel ? { text: whyLabel, lang: undefined } : null),
    date,
    days,
    phase,
    dayLabel:
      days === null
        ? null
        : days === 0
          ? t.time.endsToday
          : t.pages.days.caption(days),
  };
}

export type PosterSlide = ReturnType<typeof posterSlide>;

export function publicPosters(
  items: readonly ExhibitionWithDetails[],
  today: string,
  i18n: I18n,
) {
  const unique = new Map(items.map((item) => [item.id, item]));
  return [...unique.values()]
    .filter(
      (item) =>
        item.status !== "visited" &&
        item.status !== "hidden" &&
        getPhase(item, today) !== "ended",
    )
    .slice(0, POSTER_LIMIT)
    .map((item) =>
      posterSlide(toRowView(item, today, i18n), item, today, i18n),
    );
}

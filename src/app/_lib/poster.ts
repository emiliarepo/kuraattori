import {
  toRowView,
  type ExhibitionRowView,
  type ExhibitionWithDetails,
} from "~/app/_lib/row";
import { getPhase } from "~/domain/dates";
import type { I18n } from "~/i18n";
export const POSTER_LIMIT = 5;

export function posterSlide(view: ExhibitionRowView) {
  const {
    exhibitionId,
    href,
    title,
    museum,
    city,
    imageSources,
    imageAlt,
    status,
    whyLabel,
    ticketDate,
  } = view;
  return {
    exhibitionId,
    href,
    title,
    museum,
    city,
    imageSources,
    imageAlt,
    status,
    whyLabel,
    ticketDate,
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
    .map((item) => posterSlide(toRowView(item, today, i18n)));
}

import { localized } from "~/domain/localized";
import { type SavingsVisit } from "~/domain/savings";
import { visitDate } from "~/domain/visits";
import { type YearReviewVisit } from "~/domain/year-review";
import type { Locale } from "~/i18n/locales";
import type { RouterOutputs } from "~/trpc/react";

type MyListItem = RouterOutputs["my"]["list"][number];

/** One entry per visit: an exhibition seen on two days counts twice. */
export function toYearReviewVisits(
  items: readonly MyListItem[],
  locale: Locale,
): YearReviewVisit[] {
  return items.flatMap((item) =>
    item.visits.map((visit) => ({
      title: localized(item, "title", locale).text,
      museumId: item.museum.id,
      museumName: localized(item.museum, "name", locale).text,
      city: item.museum.city,
      visitedAt: visitDate(visit.visitedOn),
      categories: item.categories.map(
        (category) => localized(category, "name", locale).text,
      ),
    })),
  );
}

/** One entry per visit day, at the venue actually visited. */
export function toSavingsVisits(items: readonly MyListItem[]): SavingsVisit[] {
  return items.flatMap((item) =>
    item.visits.map((visit) => ({
      title: item.titleFi,
      visitedAt: visitDate(visit.visitedOn),
      museumCardEligible: item.visitedCardEligible,
      admissionAdultCents: item.visitedAdmissionAdultCents,
      museumId: item.visitedMuseumId,
    })),
  );
}

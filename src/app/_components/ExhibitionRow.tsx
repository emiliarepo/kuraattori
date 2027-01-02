"use client";

import { HoverPrefetchLink } from "~/app/_components/HoverPrefetchLink";

import { ImageFallback } from "~/app/_components/ImageFallback";
import { VisitRating } from "~/app/_components/VisitRating";
import type { ExhibitionRowView } from "~/app/_lib/row";
import { visitDate } from "~/domain/visits";
import { useI18n } from "~/i18n/client";
import { INTL_LOCALE } from "~/i18n/locales";

export function ExhibitionRow({
  exhibitionId,
  href,
  title,
  museum,
  city,
  imageSources,
  imageAlt,
  visits,
  rating,
}: ExhibitionRowView) {
  const { t, locale } = useI18n();
  const latest = visits[0];
  const visitedLabel = latest
    ? t.pages.detail.visitedOn(
        new Intl.DateTimeFormat(INTL_LOCALE[locale], {
          timeZone: "Europe/Helsinki",
          day: "numeric",
          month: "numeric",
          year: "numeric",
        }).format(visitDate(latest.visitedOn)),
      ) +
      (visits.length > 1
        ? ` · ${t.pages.detail.visitCount(visits.length)}`
        : "")
    : null;
  const visitNote = visits.find((visit) => visit.note)?.note;
  return (
    <li className="journal-row">
      <HoverPrefetchLink href={href} className="journal-link">
        <div className="journal-thumbnail">
          <ImageFallback
            sources={imageSources}
            alt={imageAlt}
            title={title.text}
            aspectRatio="4 / 3"
          />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{visitedLabel}</p>
          <h3
            lang={title.lang}
            className="text-headline mt-1 text-[clamp(1.25rem,2.4vw,2.125rem)]"
          >
            {title.text}
          </h3>
          <p className="mt-1 text-sm">
            <span lang={museum.lang}>{museum.text}</span>
            {city && ", " + city}
          </p>
          {visitNote && (
            <p className="mt-2 line-clamp-2 text-base wrap-anywhere">
              {visitNote}
            </p>
          )}
        </div>
      </HoverPrefetchLink>
      <VisitRating exhibitionId={exhibitionId} initialRating={rating} />
    </li>
  );
}

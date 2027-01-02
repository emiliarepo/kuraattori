"use client";

import { HoverPrefetchLink } from "~/app/_components/HoverPrefetchLink";

import { CategoryList, type Category } from "~/app/_components/CategoryList";
import { ImageFallback } from "~/app/_components/ImageFallback";
import { StatusHeart } from "~/app/_components/StatusHeart";
import { type ExhibitionStatus } from "~/app/_components/StatusActions";
import { TimeBar, type TimeBarProps } from "~/app/_components/TimeBar";
import { VisitRating } from "~/app/_components/VisitRating";
import { type LocalizedText } from "~/domain/localized";
import { type VisitRating as Rating } from "~/domain/rating-nudges";
import { visitDate, type Visit } from "~/domain/visits";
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
  categories,
  timeBar,
  status,
  whyLabel,
  visits = [],
  rating = null,
  signedIn = false,
  ratable = false,
}: {
  exhibitionId: number;
  href: string;
  title: LocalizedText;
  museum: LocalizedText;
  city: string;
  imageSources: readonly string[];
  imageAlt: string;
  categories: readonly Category[];
  timeBar: TimeBarProps;
  status?: ExhibitionStatus | null;
  whyLabel?: string | null;
  /** Newest first. */
  visits?: readonly Pick<Visit, "visitedOn" | "note">[];
  rating?: Rating | null;
  signedIn?: boolean;
  ratable?: boolean;
}) {
  const { t, locale } = useI18n();
  const showRating = signedIn && ratable && status === "visited";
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
  if (showRating)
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
  return (
    <li className="group/row border-rule-soft border-t first:border-t-0">
      <div className="relative">
        <HoverPrefetchLink
          href={href}
          className={`group flex gap-4 py-5 group-first/row:pt-0 sm:gap-6`}
        >
          <div className="w-24 flex-shrink-0 sm:w-48">
            <ImageFallback
              sources={imageSources}
              alt={imageAlt}
              title={title.text}
              aspectRatio="4 / 3"
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {whyLabel && (
              <p className="text-kicker text-signal pr-12">{whyLabel}</p>
            )}
            <p
              lang={title.lang}
              className={`text-headline line-clamp-3 text-2xl group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4 sm:text-4xl ${signedIn ? "pr-12" : ""}`}
            >
              {title.text}
            </p>
            <p className="text-muted font-serif text-lg leading-snug italic">
              <span lang={museum.lang}>{museum.text}</span>
              {city && `, ${city}`}
            </p>
            <CategoryList categories={categories} />
            <div className="mt-1 max-w-sm">
              <TimeBar {...timeBar} />
            </div>
            {status === "visited" ? (
              <>
                <p className="text-kicker mt-0.5">{visitedLabel}</p>
                {visitNote && (
                  <p className="text-muted line-clamp-2 text-sm">{visitNote}</p>
                )}
              </>
            ) : (
              status && (
                <p className="text-kicker mt-0.5">{t.ui.status[status]}</p>
              )
            )}
          </div>
        </HoverPrefetchLink>
        {signedIn && (
          <StatusHeart
            exhibitionId={exhibitionId}
            title={title.text}
            status={status ?? null}
            className="absolute top-5 right-0 z-10 group-first/row:top-0"
          />
        )}
      </div>
    </li>
  );
}

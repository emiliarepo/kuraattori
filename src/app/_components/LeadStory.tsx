"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { HoverPrefetchLink } from "~/app/_components/HoverPrefetchLink";
import { Icon } from "~/app/_components/Icon";
import { ImageFallback } from "~/app/_components/ImageFallback";
import { StatusHeart } from "~/app/_components/StatusHeart";
import { type PosterSlide } from "~/app/_lib/poster";
import { useI18n } from "~/i18n/client";
import styles from "./LeadStory.module.css";

function numberLabel(value: number) {
  return String(value).padStart(2, "0");
}

function headlineSize(headline: string) {
  const words = headline.split(/\s+/);
  const longest = Math.max(...words.map((word) => word.length));
  const twoLines = words.length > 1 && headline.length > 8;
  const maxWidth = twoLines ? 17 : 32;
  return `max(2rem, min(${maxWidth}cqw, ${218 / longest}cqw, ${412 / headline.length}cqw))`;
}

export function LeadStory({
  slides,
  signedIn = false,
  label,
}: {
  slides: readonly PosterSlide[];
  signedIn?: boolean;
  label?: string;
}) {
  const { t } = useI18n();
  const home = t.pages.home;
  const [index, setIndex] = useState(0);
  const start = useRef<React.Touch | null>(null);
  const slide = slides[index];
  if (!slide) return null;
  const { title, headline, subtitle, city, museum, days, dayLabel } = slide;
  const kicker =
    label ??
    (slide.phase === "upcoming" ? home.upcoming : t.pages.detail.exhibitions);
  const move = (step: number) =>
    setIndex((index + step + slides.length) % slides.length);

  return (
    <section
      aria-label={home.featured}
      className={styles.poster}
      onTouchStart={(event) => {
        start.current = event.touches.length === 1 ? event.touches[0]! : null;
      }}
      onTouchEnd={(event) => {
        const from = start.current;
        start.current = null;
        const to = event.changedTouches[0];
        if (!from || !to) return;
        const dx = to.clientX - from.clientX;
        if (
          Math.abs(dx) > 55 &&
          Math.abs(dx) > 1.5 * Math.abs(to.clientY - from.clientY)
        )
          move(dx < 0 ? 1 : -1);
      }}
      onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || slides.length < 2)
          return;
        if (event.key === "ArrowRight") move(1);
        if (event.key === "ArrowLeft") move(-1);
      }}
    >
      <div className={styles.copy}>
        <p className={styles.kicker}>
          {[kicker, city].filter(Boolean).join(" / ")}
        </p>
        <div className={styles.story} aria-live="polite" aria-atomic="true">
          <h2
            className={styles.headline}
            lang={title.lang}
            aria-label={title.text}
            style={{ fontSize: headlineSize(headline) }}
          >
            {headline}
          </h2>
          {subtitle && (
            <p lang={subtitle.lang} className={styles.subtitle}>
              {subtitle.text}
            </p>
          )}
          <p className="flex items-center gap-2.5">
            <Icon name="pin" className="size-[1.15em] shrink-0" />
            <span lang={museum.lang}>{museum.text}</span>
          </p>
          <p className="mt-1 flex items-center gap-2.5 tabular-nums">
            <Icon name="calendar" className="size-[1.15em] shrink-0" />
            {slide.date}
          </p>
          {slide.whyLabel && (
            <p className="mt-2 text-sm font-medium">{slide.whyLabel}</p>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          <HoverPrefetchLink
            key={slide.href}
            className="btn bg-cream text-cobalt hover:bg-orange hover:text-ink gap-5"
            href={slide.href}
          >
            {home.openExhibition}
            <Icon name="arrow" />
          </HoverPrefetchLink>
          {signedIn ? (
            <StatusHeart
              key={slide.exhibitionId}
              exhibitionId={slide.exhibitionId}
              title={title.text}
              status={slide.status}
              poster
            />
          ) : (
            <Link
              href={`/sign-in?callbackUrl=${encodeURIComponent(slide.href)}`}
              prefetch={false}
              aria-label={`${home.signInToSave}: ${title.text}`}
              className="poster-heart"
            >
              <Icon name="heart" />
            </Link>
          )}
        </div>
        {slides.length > 1 && (
          <div className={styles.pager}>
            <span className="whitespace-nowrap tabular-nums">
              {numberLabel(index + 1)} / {numberLabel(slides.length)}
            </span>
            <div className="flex flex-1 gap-1">
              {slides.map(({ exhibitionId, title }, i) => (
                <button
                  key={exhibitionId}
                  className={styles.segment}
                  type="button"
                  lang={title.lang}
                  aria-label={title.text}
                  aria-pressed={i === index}
                  onClick={() => setIndex(i)}
                />
              ))}
            </div>
            <div className="-mr-2 flex gap-1 sm:gap-0">
              {([-1, 1] as const).map((step) => (
                <button
                  key={step}
                  type="button"
                  aria-label={
                    step === 1 ? home.nextExhibition : home.previousExhibition
                  }
                  className="hover:bg-orange hover:text-ink grid size-11 place-items-center rounded-full"
                  onClick={() => move(step)}
                >
                  <Icon
                    name="arrow"
                    className={step === 1 ? "size-7" : "size-7 rotate-180"}
                  />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <HoverPrefetchLink
        key={slide.href}
        href={slide.href}
        className={styles.art}
        aria-label={title.text}
      >
        <ImageFallback
          priority
          sources={slide.imageSources}
          alt={slide.imageAlt}
          title={title.text}
          aspectRatio="auto"
        />
      </HoverPrefetchLink>
      {days !== null && (
        <div className={styles.burst}>
          <span>
            {days > 0 && <strong>{days}</strong>}
            {dayLabel}
          </span>
        </div>
      )}
    </section>
  );
}

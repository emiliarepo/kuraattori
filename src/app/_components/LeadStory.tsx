"use client";
import { useRef, useState } from "react";
import { Icon } from "./Icon";
import { Ticket } from "./Ticket";
import type { PosterSlide } from "~/app/_lib/poster";
import { useI18n } from "~/i18n/client";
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
  const resetDrag = (el: HTMLElement) => {
    start.current = null;
    el.removeAttribute("data-dragging");
    el.style.removeProperty("--drag");
  };
  const slide = slides[index];
  if (!slide) return null;
  const move = (step: number) =>
    setIndex((index + step + slides.length) % slides.length);

  return (
    <section
      aria-label={home.featured}
      className="deck"
      onTouchStart={(event) => {
        start.current = event.touches.length === 1 ? event.touches[0]! : null;
      }}
      onTouchMove={(event) => {
        const from = start.current;
        const to = event.touches[0];
        const el = event.currentTarget;
        if (!from || !to || event.touches.length !== 1 || slides.length < 2) {
          resetDrag(el);
          return;
        }
        const dx = to.clientX - from.clientX;
        if (Math.abs(to.clientY - from.clientY) > Math.abs(dx)) {
          if (Math.abs(to.clientY - from.clientY) > 10) resetDrag(el);
          return;
        }
        el.dataset.dragging = "true";
        el.style.setProperty(
          "--drag",
          Math.max(-120, Math.min(120, dx * 0.65)) + "px",
        );
      }}
      onTouchCancel={(event) => resetDrag(event.currentTarget)}
      onTouchEnd={(event) => {
        const from = start.current;
        resetDrag(event.currentTarget);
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
        if (event.key === "ArrowRight" || event.key === "ArrowLeft")
          event.preventDefault();
        if (event.key === "ArrowRight") move(1);
        if (event.key === "ArrowLeft") move(-1);
      }}
    >
      <div className="deck-stage">
        {[-1, 0, 1].map((step) => {
          if (step && slides.length === 1) return null;
          const card = slides[(index + step + slides.length) % slides.length]!;
          return (
            <div
              key={slides.length > 2 ? card.exhibitionId : step}
              className="deck-slot"
              data-offset={step}
            >
              <div aria-hidden={step !== 0}>
                <Ticket
                  item={card}
                  featured
                  preview={step !== 0}
                  signedIn={signedIn}
                />
              </div>
              {step !== 0 && (
                <button
                  type="button"
                  className="absolute inset-0"
                  tabIndex={-1}
                  aria-label={card.title.text}
                  onClick={() => move(step)}
                />
              )}
            </div>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">
        {slide.title.text}
      </p>
      {slides.length > 1 && (
        <div className="deck-controls">
          <button aria-label={home.previousExhibition} onClick={() => move(-1)}>
            <Icon name="arrow" className="size-[1.3125rem] rotate-180" />
          </button>
          <div className="flex flex-1">
            {slides.map(({ exhibitionId, title }, i) => (
              <button
                key={exhibitionId}
                lang={title.lang}
                aria-label={title.text}
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <span>
            {index + 1} / {slides.length}
          </span>
          <button aria-label={home.nextExhibition} onClick={() => move(1)}>
            <Icon name="arrow" />
          </button>
        </div>
      )}
      {label && (
        <div className="deck-reason grid">
          {/* Stack explanations in one cell so the longest one sets the height. */}
          {slides.map((item, i) => (
            <p
              aria-hidden={i !== index}
              key={item.exhibitionId}
              className={
                i === index
                  ? "col-start-1 row-start-1"
                  : "invisible col-start-1 row-start-1"
              }
            >
              {label}
              {item.whyLabel && " · " + item.whyLabel}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}

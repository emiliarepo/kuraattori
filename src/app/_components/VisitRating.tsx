"use client";

import { useRef, useState } from "react";

import { STARS, type VisitRating as Rating } from "~/domain/visit-rating";
import { useI18n } from "~/i18n/client";
import { api } from "~/trpc/react";

export function VisitRating({
  exhibitionId,
  initialRating,
}: {
  exhibitionId: number;
  initialRating: Rating | null;
}) {
  const { t } = useI18n();
  const [rating, setRating] = useState(initialRating);
  const [announcement, setAnnouncement] = useState("");
  const [failed, setFailed] = useState(false);
  const saved = useRef(initialRating);
  const latest = useRef(0);
  const mutation = api.userExhibition.setRating.useMutation();

  function handleClick(value: Rating) {
    const next = rating === value ? null : value;
    const request = ++latest.current;
    setRating(next);
    setFailed(false);
    setAnnouncement(
      next
        ? t.ui.rating.announceSet(t.ui.rating.stars(next))
        : t.ui.rating.announceCleared,
    );
    mutation.mutate(
      { exhibitionId, rating: next },
      {
        onSuccess: () => {
          saved.current = next;
        },
        onError: () => {
          if (request !== latest.current) return;
          setRating(saved.current);
          setFailed(true);
          setAnnouncement(t.ui.rating.saveError);
        },
      },
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3 font-sans text-sm">
      <RatingButtons rating={rating} onChoose={handleClick} />
      {mutation.isPending ? (
        <span className="text-muted">{t.ui.updating}</span>
      ) : (
        failed && <span className="text-signal">{t.ui.rating.saveError}</span>
      )}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

export function RatingButtons({
  rating,
  onChoose,
}: {
  rating: Rating | null;
  onChoose: (value: Rating) => void;
}) {
  const { t } = useI18n();
  const [preview, setPreview] = useState<Rating | null>(null);
  const filled = Number(preview ?? rating);
  return (
    <div
      role="group"
      aria-label={t.ui.rating.group}
      className="flex flex-wrap items-center gap-2"
    >
      <div
        className="border-rule-soft inline-flex rounded-full border"
        onMouseLeave={() => setPreview(null)}
      >
        {STARS.map((value) => {
          const label = t.ui.rating.stars(value);
          return (
            <button
              key={value}
              type="button"
              aria-pressed={rating === value}
              aria-label={label}
              title={label}
              onMouseEnter={() => setPreview(value)}
              onClick={() => {
                setPreview(null);
                onChoose(value);
              }}
              className="text-fg hover:bg-surface flex h-11 w-11 items-center justify-center rounded-full"
            >
              <svg
                aria-hidden="true"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
                fill={Number(value) <= filled ? "currentColor" : "none"}
              >
                <path d="m12 2 3 6.4 7 1-5 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-5 7-1Z" />
              </svg>
            </button>
          );
        })}
      </div>
    </div>
  );
}

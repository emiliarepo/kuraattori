"use client";

import { useState } from "react";

import { useI18n } from "~/i18n/client";

export type ExhibitionStatus = "interested" | "visited" | "hidden";

const STATUS_ORDER: readonly ExhibitionStatus[] = [
  "interested",
  "visited",
  "hidden",
];

export function StatusActions({
  status,
  onChange,
  disabledStatuses = [],
}: {
  status: ExhibitionStatus | null;
  onChange: (status: ExhibitionStatus | null) => void;
  disabledStatuses?: readonly ExhibitionStatus[];
}) {
  const { t } = useI18n();
  const [announcement, setAnnouncement] = useState("");

  function handleClick(value: ExhibitionStatus) {
    const next = status === value ? null : value;
    setAnnouncement(
      next
        ? t.ui.status.announceSet(t.ui.status[next])
        : t.ui.status.announceCleared,
    );
    onChange(next);
  }

  return (
    <div>
      <div role="group" className="flex flex-wrap gap-2">
        {STATUS_ORDER.map((value) => {
          const pressed = status === value;
          if (value === "visited" && pressed) return null;
          return (
            <button
              key={value}
              type="button"
              disabled={disabledStatuses.includes(value)}
              aria-pressed={pressed}
              onClick={() => handleClick(value)}
              className={`btn flex-auto px-3 disabled:cursor-not-allowed disabled:opacity-50 ${pressed ? "btn-primary" : "btn-secondary"}`}
            >
              {value === "visited"
                ? t.pages.detail.logVisit
                : t.ui.status[value]}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

"use client";

import { useOptimistic, useState, useTransition } from "react";

import { Icon } from "~/app/_components/Icon";
import { refreshStatusData } from "~/app/_components/refresh-status-action";
import { type ExhibitionStatus } from "~/app/_components/StatusActions";
import { useI18n } from "~/i18n/client";
import { api } from "~/trpc/react";

/** Toggles Kiinnostaa on/off; a visited exhibition just shows ✓ and ignores taps. */
export function StatusHeart({
  exhibitionId,
  title,
  status,
  className = "",
  poster = false,
}: {
  exhibitionId: number;
  title: string;
  status: ExhibitionStatus | null;
  className?: string;
  poster?: boolean;
}) {
  const { t } = useI18n();
  const [current, setCurrent] = useOptimistic(status);
  const [pending, startTransition] = useTransition();
  const [announcement, setAnnouncement] = useState("");
  const mutation = api.userExhibition.setStatus.useMutation();

  function handleClick() {
    if (current === "visited") return;
    const previous = current;
    const next = current === "interested" ? null : "interested";
    startTransition(async () => {
      setCurrent(next);
      try {
        await mutation.mutateAsync({
          exhibitionId,
          status: next,
          expected: previous,
        });
      } catch {
        setAnnouncement(t.pages.detail.statusError);
        return;
      }
      setAnnouncement(
        next
          ? t.ui.status.announceSet(t.ui.status.interested)
          : t.ui.status.announceCleared,
      );
      await refreshStatusData();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={current === "interested"}
        aria-label={t.ui.status.heartLabel(title)}
        disabled={pending || current === "visited"}
        className={`inline-flex shrink-0 items-center justify-center rounded-full transition-colors duration-150 aria-pressed:[&_svg]:fill-current ${
          poster
            ? "poster-heart"
            : "bg-bg text-fg hover:bg-orange hover:text-ink size-11"
        } ${className}`}
      >
        {current === "visited" ? (
          <span aria-hidden>✓</span>
        ) : (
          <Icon name="heart" />
        )}
      </button>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  );
}

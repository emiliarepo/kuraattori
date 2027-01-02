"use client";

import { useSyncExternalStore } from "react";
import { locateDevice } from "~/app/_lib/device-location";
import { POSTER_LIMIT, type PosterSlide } from "~/app/_lib/poster";
import type { personalPick } from "~/app/_lib/row";
import type { Coordinates } from "~/domain/day-plan";
import { byProximity } from "~/domain/proximity";
import { useI18n } from "~/i18n/client";
import { ExhibitionList } from "./ExhibitionList";
import { LeadStory } from "./LeadStory";
import { Rail } from "./Rail";

type PickView = ReturnType<typeof personalPick>;
// Share the same one-shot fix across the poster, rail and full list during
// client navigation. Never persist it or include it in a request.
type Fix = Coordinates | "pending" | "failed" | null;
let fix: Fix = null;
let expiry: number | undefined;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function update(next: Fix) {
  window.clearTimeout(expiry);
  fix = next;
  if (next && typeof next === "object")
    expiry = window.setTimeout(() => update(null), 15 * 60_000);
  listeners.forEach((listener) => listener());
}
function toggle() {
  if (fix === "pending") return;
  if (fix && fix !== "failed") {
    update(null);
    return;
  }
  update("pending");
  locateDevice(update, () => update("failed"));
}
function useFix() {
  return useSyncExternalStore(
    subscribe,
    () => fix,
    () => null,
  );
}
function usePicks<T extends PickView>(picks: readonly T[]) {
  const current = useFix();
  return byProximity(picks, typeof current === "object" ? current : null);
}
function LocationButton() {
  const current = useFix();
  const { t } = useI18n();
  const home = t.pages.home;
  return (
    <div className="my-3">
      <button
        type="button"
        className="btn btn-secondary"
        disabled={current === "pending"}
        onClick={toggle}
      >
        {current === "pending"
          ? t.pages.nearby.locating
          : current && current !== "failed"
            ? home.stopNearby
            : home.preferNearby}
      </button>
      {current === "failed" && (
        <p role="status" className="text-muted mt-2 text-sm">
          {home.nearbyFailed}
        </p>
      )}
    </div>
  );
}
function canSort(picks: PickView[]) {
  return picks.length > 1 && picks.some((p) => p.location);
}
export function PersonalLead({
  picks,
}: {
  picks: (PickView & { slide: PosterSlide })[];
}) {
  const { t } = useI18n();
  const slides = usePicks(picks)
    .slice(0, POSTER_LIMIT)
    .map((p) => p.slide);
  return (
    <>
      <LeadStory
        key={slides.map((s) => s.exhibitionId).join(",")}
        slides={slides}
        signedIn
        label={t.pages.home.forYou}
      />
      {canSort(picks) && (
        <div className="text-center">
          <LocationButton />
        </div>
      )}
    </>
  );
}
export function PersonalRail({
  picks,
  limit,
}: {
  picks: PickView[];
  limit: number;
}) {
  const { t } = useI18n();
  return (
    <Rail
      title={t.pages.home.forYou}
      emptyMessage={t.pages.browse.empty}
      more={{ href: "/feed/for-you", label: t.pages.home.seeAll }}
      signedIn
      items={usePicks(picks).slice(1, limit + 1)}
    />
  );
}
export function PersonalList({ picks }: { picks: PickView[] }) {
  const { t } = useI18n();
  const items = usePicks(picks).map((p) => p.view);
  return (
    <>
      {canSort(picks) && <LocationButton />}
      <ExhibitionList
        items={items}
        emptyMessage={t.pages.browse.empty}
        signedIn
      />
    </>
  );
}

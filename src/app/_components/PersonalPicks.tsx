"use client";

import { useFix } from "~/app/_lib/useProximity";
import { POSTER_LIMIT, type PosterSlide } from "~/app/_lib/poster";
import type { personalPick } from "~/app/_lib/row";
import { byProximity } from "~/domain/proximity";
import { useI18n } from "~/i18n/client";
import { ExhibitionList } from "./ExhibitionList";
import { LeadStory } from "./LeadStory";
import { Rail } from "./Rail";

type PickView = ReturnType<typeof personalPick>;
function usePicks<T extends PickView>(picks: readonly T[]) {
  const current = useFix();
  return byProximity(picks, typeof current === "object" ? current : null);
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
    <LeadStory
      key={slides.map((s) => s.exhibitionId).join(",")}
      slides={slides}
      signedIn
      label={t.pages.home.forYou}
    />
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
    <ExhibitionList
      items={items}
      emptyMessage={t.pages.browse.empty}
      signedIn
    />
  );
}

import { SavedDay } from "~/app/my/interested/SavedDay";
import { CalendarPrompt } from "~/app/my/interested/CalendarPrompt";
import { MyStatusPage } from "~/app/my/_status-page";
import { getI18n } from "~/i18n/server";
import { auth } from "~/server/auth";
import { api } from "~/trpc/server";

export default async function MyInterestedPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string | string[] }>;
}) {
  const { t } = await getI18n();
  const session = await auth();
  const feed = session?.user
    ? await api.profile.getExistingCalendarFeed()
    : null;

  return (
    <MyStatusPage
      status="interested"
      emptyMessage={t.pages.my.emptyInterested}
      searchParams={searchParams}
      renderHeader={(items, today) => (
        <>
          {items.length > 0 && (
            <SavedDay
              today={today}
              items={items.map(({ id, startDate, endDate, museum }) => ({
                id,
                startDate,
                endDate,
                city: museum.city,
                hours: museum.openingHours?.days ?? null,
              }))}
            />
          )}
          {feed && <CalendarPrompt token={feed.token} />}
        </>
      )}
    />
  );
}

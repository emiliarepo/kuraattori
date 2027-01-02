import { ExhibitionList } from "~/app/_components/ExhibitionList";
import { INTL_LOCALE } from "~/i18n/locales";
import { visitDate } from "~/domain/visits";
import { Section } from "~/app/_components/Section";
import { SignInPrompt } from "~/app/_components/SignInPrompt";
import { EmptyList } from "~/app/my/EmptyList";
import { toRowView } from "~/app/_lib/row";
import { todayInHelsinki } from "~/domain/dates";
import { sortForStatus, type MyStatus } from "~/domain/my-sort";
import { getI18n } from "~/i18n/server";
import { auth } from "~/server/auth";
import { api } from "~/trpc/server";

type MyListItem = Awaited<ReturnType<typeof api.my.list>>[number];

export async function MyStatusPage({
  status,
  emptyMessage,
  searchParams,
  renderHeader,
}: {
  status: MyStatus;
  emptyMessage: string;
  searchParams: Promise<{ sort?: string | string[] }>;
  renderHeader?: (items: MyListItem[], today: string) => React.ReactNode;
}) {
  const i18n = await getI18n();
  const { t, locale } = i18n;
  const session = await auth();
  if (!session?.user) return <SignInPrompt message={t.pages.signIn.my} />;

  const sort = sortForStatus(status, (await searchParams).sort);
  const items = await api.my.list({ status, sort, locale });
  const today = todayInHelsinki();
  if (!items.length)
    return (
      <>
        <EmptyList status={status} message={emptyMessage} />
        {renderHeader?.(items, today)}
      </>
    );
  if (status === "visited" && sort !== "name") {
    const monthLabel = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
      month: "long",
      year: "numeric",
      timeZone: "Europe/Helsinki",
    });
    const months = new Map<string, MyListItem[]>();
    for (const item of items) {
      const visit =
        sort === "visited-oldest" ? item.visits.at(-1) : item.visits[0];
      const label = visit
        ? monthLabel.format(visitDate(visit.visitedOn))
        : t.pages.my.visited;
      const group = months.get(label);
      if (group) group.push(item);
      else months.set(label, [item]);
    }
    return (
      <>
        {[...months].map(([label, group]) => (
          <section className="journal-month" key={label}>
            <h2 className="text-headline text-3xl">{label}</h2>
            <ExhibitionList
              items={group.map((item) => toRowView(item, today, i18n))}
              emptyMessage={emptyMessage}
              signedIn
              ratable
            />
          </section>
        ))}
        {renderHeader?.(items, today)}
      </>
    );
  }
  const endedAt =
    status === "interested" && sort === "ending"
      ? items.findIndex((item) => item.endDate !== null && item.endDate < today)
      : -1;

  return (
    <>
      {status !== "visited" && renderHeader?.(items, today)}
      {endedAt !== 0 && (
        <ExhibitionList
          items={items
            .slice(0, endedAt < 0 ? undefined : endedAt)
            .map((item) => toRowView(item, today, i18n))}
          emptyMessage={emptyMessage}
          signedIn
          ratable={status === "visited"}
        />
      )}
      {endedAt >= 0 && (
        <Section title={t.pages.my.ended}>
          <ExhibitionList
            items={items
              .slice(endedAt)
              .map((item) => toRowView(item, today, i18n))}
            emptyMessage={emptyMessage}
            signedIn
            ratable={status === "visited"}
          />
        </Section>
      )}
      {status === "visited" && renderHeader?.(items, today)}
    </>
  );
}

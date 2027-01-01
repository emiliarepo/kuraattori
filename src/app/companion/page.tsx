import Link from "next/link";
import { redirect } from "next/navigation";
import { Section } from "~/app/_components/Section";
import { todayInHelsinki } from "~/domain/dates";
import { formatHours } from "~/domain/opening-hours";
import { companionText as t } from "~/i18n/fi";
import { auth } from "~/server/auth";
import { getDb } from "~/server/db";
import { command } from "~/server/companion/commands";
import { discover } from "~/server/companion/service";
import { VisitForm } from "./VisitForm";

export const metadata = {
  title: t.title,
  robots: { index: false, follow: false },
};

export default async function CompanionPage({
  searchParams,
}: {
  searchParams: Promise<{ query?: string; date?: string; offset?: string }>;
}) {
  const session = await auth();
  if (!session?.user.id) redirect("/sign-in?callbackUrl=%2Fcompanion");
  const today = todayInHelsinki();
  const { query = "", date = today, offset = "0" } = await searchParams;
  const input = command.safeParse({
    action: "discover",
    query,
    from: date,
    to: date,
    offset: Number(offset),
  });
  const result =
    input.success && input.data.action === "discover" && date >= today
      ? await discover(await getDb(), session.user.id, input.data, today)
      : null;
  return (
    <div className="mx-auto max-w-3xl py-8" lang="fi">
      <h1 className="text-headline mb-6 text-4xl">{t.title}</h1>
      <nav
        aria-label={t.links}
        className="mb-4 flex flex-wrap gap-x-4 gap-y-2 font-sans text-sm font-semibold underline"
      >
        <Link href="/" prefetch={false}>
          {t.recommendations}
        </Link>
        <a href="/my/interested">{t.watch}</a>
        <a href="/my/visited">{t.history}</a>
        <a href="/settings/interests">{t.profile}</a>
        <a href="/trip">{t.trip}</a>
      </nav>
      <p className="text-muted mb-4 max-w-prose">{t.intro}</p>
      <form className="flex flex-wrap items-end gap-3 font-sans text-sm">
        <label className="grid min-w-0 flex-auto gap-1">
          {t.query}
          <input
            className="border-rule-soft bg-bg min-h-11 min-w-0 border px-3"
            name="query"
            maxLength={100}
            defaultValue={query}
          />
        </label>
        <label className="grid gap-1">
          {t.date}
          <input
            className="border-rule-soft bg-bg min-h-11 border px-3"
            type="date"
            name="date"
            min={today}
            required
            defaultValue={date}
          />
        </label>
        <button className="btn btn-primary">{t.search}</button>
      </form>
      {!result ? (
        <p>{t.invalid}</p>
      ) : (
        <Section title={date}>
          {!result.items.length && <p>{t.empty}</p>}
          {result.items.map((item) => {
            const day = item.hours[0]!;
            const hours =
              day.hours === "unknown"
                ? null
                : day.hours === "closed"
                  ? t.closed
                  : `${t.open} ${formatHours(day.hours)}`;
            return (
              <article
                key={item.exhibitionId}
                className="border-rule-soft border-b py-5 first:pt-0"
              >
                {(hours !== null || day.free) && (
                  <p className="text-kicker mb-2">
                    {[hours, day.free && t.free].filter(Boolean).join(" · ")}
                  </p>
                )}
                <h3 className="text-headline text-2xl">
                  <a className="hover:underline" href={item.path}>
                    {item.title}
                  </a>
                </h3>
                <p className="text-muted italic">
                  {[item.museum, item.city].filter(Boolean).join(", ")}
                </p>
                <p className="mt-2 font-sans text-sm">
                  {[
                    ...item.categories,
                    item.end && `${t.until} ${item.end}`,
                    item.status === "visited"
                      ? t.visited
                      : item.status === "interested"
                        ? t.interested
                        : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {item.exceptions && (
                  <p className="text-muted mt-2 text-sm">{item.exceptions}</p>
                )}
                {item.start <= today && (
                  <VisitForm
                    id={item.exhibitionId}
                    start={item.start}
                    today={today}
                  />
                )}
              </article>
            );
          })}
          {result.nextOffset !== null && (
            <a
              className="btn btn-secondary mt-4"
              href={`/companion?${new URLSearchParams({ query, date, offset: String(result.nextOffset) })}`}
            >
              {t.next}
            </a>
          )}
        </Section>
      )}
    </div>
  );
}

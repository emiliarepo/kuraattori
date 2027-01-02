import { Icon } from "~/app/_components/Icon";
import { type Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { ExhibitionList } from "~/app/_components/ExhibitionList";
import { MuseumAddress } from "~/app/_components/MuseumAddress";
import { OpeningHoursList } from "~/app/_components/OpeningHoursList";
import { FollowToggle } from "~/app/_components/FollowToggle";
import { Section } from "~/app/_components/Section";
import { dayPlanHref } from "~/app/_lib/day-plan-params";
import { toRowView } from "~/app/_lib/row";
import { todayInHelsinki } from "~/domain/dates";
import { localized } from "~/domain/localized";
import { getI18n } from "~/i18n/server";
import { auth } from "~/server/auth";
import { api } from "~/trpc/server";
import { siteUrl } from "~/app/_lib/site-url";

/** Shared with the page body: `generateMetadata` and the component both run per request, so this dedupes the query. */
const getMuseum = cache((slug: string) => api.museum.bySlug({ slug }));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [museum, { t, locale }] = await Promise.all([
    getMuseum(slug),
    getI18n(),
  ]);
  if (!museum) return {};
  const name = localized(museum, "name", locale).text;
  return {
    title: `${name} — ${t.app.name}`,
    description: [name, museum.city, t.pages.meta.museums]
      .filter(Boolean)
      .join(". "),
    alternates: { canonical: `/museums/${museum.slug}` },
    openGraph: {
      type: "website",
      title: `${name} — ${t.app.name}`,
      description: [name, museum.city, t.pages.meta.museums]
        .filter(Boolean)
        .join(". "),
      url: new URL(`/museums/${museum.slug}`, siteUrl),
    },
  };
}

export default async function MuseumDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const i18n = await getI18n();
  const { t, locale } = i18n;
  const { slug } = await params;
  const [museum, exhibitions, session] = await Promise.all([
    getMuseum(slug),
    api.museum.exhibitions({ slug }),
    auth(),
  ]);
  if (!museum) notFound();

  const today = todayInHelsinki();
  const signedIn = Boolean(session?.user);
  const followed = signedIn ? await api.museum.followed() : [];
  const isFollowing = followed.some((entry) => entry.id === museum.id);
  const name = localized(museum, "name", locale);
  const byPhase = {
    current: exhibitions.filter((item) => item.phase === "current"),
    upcoming: exhibitions.filter((item) => item.phase === "upcoming"),
    ended: exhibitions.filter((item) => item.phase === "ended"),
  };

  return (
    <div className="museum-page py-8">
      <Link href="/museums" className="back-museums">
        <Icon name="arrow" className="size-5 rotate-180" />
        {t.pages.museums.title}
      </Link>
      <header className="museum-hero">
        <div className="museum-intro">
          {museum.city && (
            <p className="text-signal flex items-center gap-2 font-semibold">
              <Icon name="pin" />
              {museum.city}
            </p>
          )}
          <h1 className="text-headline" lang={name.lang}>
            {name.text}
          </h1>
          {museum.address && (
            <MuseumAddress name={name.text} address={museum.address} />
          )}
          <div className="flex flex-wrap gap-3">
            {museum.city && (
              <Link
                href={dayPlanHref({ city: museum.city, date: today })}
                className="btn btn-primary gap-2"
              >
                <Icon name="calendar" />
                {t.pages.day.fromMuseum}
              </Link>
            )}
            {signedIn && (
              <FollowToggle
                museumId={museum.id}
                museumName={name.text}
                initialFollowing={isFollowing}
                className="rounded-full"
              />
            )}
          </div>
          {museum.websiteUrl && (
            <a
              className="hover:text-signal inline-flex min-h-11 items-center gap-1 text-sm font-semibold"
              href={museum.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t.pages.museums.website}
              <Icon name="arrow" className="size-4 -rotate-45" />
            </a>
          )}
        </div>
        <OpeningHoursList
          hours={museum.openingHours}
          freeDays={museum.freeDays}
          today={today}
        />
      </header>
      {(["current", "upcoming", "ended"] as const).map((phase) => {
        const items = byPhase[phase];
        if (!items.length && (phase !== "current" || exhibitions.length))
          return null;
        return (
          <Section
            key={phase}
            title={t.pages.museums[phase === "ended" ? "past" : phase]}
          >
            <ExhibitionList
              items={items.map((item) => toRowView(item, today, i18n))}
              emptyMessage={t.pages.museums.empty}
              signedIn={signedIn}
            />
          </Section>
        );
      })}
    </div>
  );
}

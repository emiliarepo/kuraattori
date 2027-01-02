import { type Metadata } from "next";
import { redirect } from "next/navigation";

import { PersonalList } from "~/app/_components/PersonalPicks";
import { personalPick } from "~/app/_lib/row";
import { todayInHelsinki } from "~/domain/dates";
import { getI18n } from "~/i18n/server";
import { auth } from "~/server/auth";
import { signInHereUrl } from "~/server/request-path";
import { api } from "~/trpc/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: `${t.pages.home.forYou} — ${t.app.name}` };
}

export default async function ForYouPage() {
  const session = await auth();
  if (!session?.user) redirect(await signInHereUrl("/feed/for-you"));
  const i18n = await getI18n();
  const { t, locale } = i18n;
  const today = todayInHelsinki();
  const items = await api.recommendation
    .forYou({ limit: 50, locale })
    .catch(() => []);
  return (
    <div className="py-8">
      <h1 className="page-title mb-6">{t.pages.home.forYou}</h1>
      <PersonalList
        picks={items.map((item) => personalPick(item, today, i18n))}
      />
    </div>
  );
}

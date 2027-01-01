import Link from "next/link";

import { BottomTabBar } from "~/app/_components/BottomTabBar";
import { Header } from "~/app/_components/Header";
import {
  PendingContent,
  PendingNavigationProvider,
} from "~/app/_components/PendingNavigation";
import { StaleDataNotice } from "~/app/_components/StaleDataNotice";
import { formatWeekdayDate } from "~/app/_lib/exhibition-format";
import { todayInHelsinki } from "~/domain/dates";
import { auth } from "~/server/auth";
import { api } from "~/trpc/server";
import { getI18n } from "~/i18n/server";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const { t, locale } = await getI18n();
  const session = await auth();
  // Falls back to 0 rather than crashing the masthead; the underlying
  // failure is already logged by the tRPC error-logging middleware.
  const [omatEndingSoonCount, lastImportAt] = await Promise.all([
    session?.user ? api.my.endingSoonCount().catch(() => 0) : 0,
    api.meta.lastImportAt().catch(() => null),
  ]);

  return (
    <PendingNavigationProvider>
      <Header omatEndingSoonCount={omatEndingSoonCount} />
      <main className="px-(--gutter)">
        <PendingContent>{children}</PendingContent>
      </main>
      <footer className="bg-cobalt text-cream mt-12 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 px-(--gutter) pt-6 pb-[calc(5rem+env(safe-area-inset-bottom))] text-xs font-semibold sm:pb-6">
        <span>{formatWeekdayDate(todayInHelsinki(), locale)}</span>
        <div className="flex gap-2">
          <Link href="/terms" className="hover:underline">
            {t.legal.terms}
          </Link>
          <span aria-hidden>·</span>
          <Link href="/privacy" className="hover:underline">
            {t.legal.privacy}
          </Link>
          <span aria-hidden>·</span>
          <a
            href="https://github.com/emiliarepo/kuraattori"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            GitHub
          </a>
        </div>
        <StaleDataNotice lastImportAt={lastImportAt} />
      </footer>
      <BottomTabBar omatEndingSoonCount={omatEndingSoonCount} />
    </PendingNavigationProvider>
  );
}

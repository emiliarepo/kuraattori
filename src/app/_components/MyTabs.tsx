"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useOptimistic } from "react";

import { usePendingNavigation } from "~/app/_components/PendingNavigation";

import { usePendingLink } from "~/app/_components/usePendingLink";
import { MY_SORTS, sortForStatus, type MyStatus } from "~/domain/my-sort";
import { useI18n } from "~/i18n/client";

export function MyTabs() {
  const { t } = useI18n();
  const TABS = [
    { href: "/my/interested", label: t.pages.my.interested },
    { href: "/my/visited", label: t.pages.my.visited },
    { href: "/my/passport", label: t.pages.my.passport.tab },
    { href: "/my/year", label: t.pages.my.yearTab },
    { href: "/my/hidden", label: t.pages.my.hidden },
  ] as const;
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const status = pathname.split("/")[2] as MyStatus | undefined;
  const sort =
    status && status in MY_SORTS
      ? sortForStatus(status, searchParams.get("sort"))
      : null;
  const { pending, start } = usePendingNavigation();
  const { target, onClick } = usePendingLink();
  const [shownSort, setShownSort] = useOptimistic(sort);

  return (
    <div className="collection-controls">
      <nav aria-label={t.ui.nav.mine} className="collection-tabs">
        {TABS.map((tab) => {
          const active = (target ?? pathname).startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              onClick={onClick}
              aria-current={active ? "page" : undefined}
              className="collection-tab"
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
      {status && status in MY_SORTS && sort && (
        <div className="collection-sort flex items-center justify-end gap-3">
          <span role="status" className="text-muted font-sans text-xs">
            {pending ? t.ui.updating : ""}
          </span>
          <label className="flex items-center gap-2 text-sm">
            {t.pages.my.sortLabel}
            <select
              value={shownSort ?? undefined}
              onChange={(event) => {
                const next = event.target.value as NonNullable<typeof sort>;
                const params = new URLSearchParams(searchParams);
                if (next === MY_SORTS[status][0]) params.delete("sort");
                else params.set("sort", next);
                const query = params.toString();
                start(() => {
                  setShownSort(next);
                  router.push(query ? `${pathname}?${query}` : pathname, {
                    scroll: false,
                  });
                });
              }}
              className="border-rule-soft bg-bg text-fg focus:border-fg h-11 rounded-full border px-3 text-sm"
            >
              {MY_SORTS[status].map((option) => (
                <option key={option} value={option}>
                  {t.pages.my.sortOptions[option]}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </div>
  );
}

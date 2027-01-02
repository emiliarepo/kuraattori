"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { usePendingLink } from "~/app/_components/usePendingLink";
import { useI18n } from "~/i18n/client";

export function ProfileTabs() {
  const { t } = useI18n();
  const TABS = [
    { href: "/settings/interests", label: t.profile.tabs.interests },
    { href: "/settings/regions", label: t.profile.tabs.regions },
    { href: "/settings/calendar", label: t.profile.tabs.calendar },
    { href: "/settings/account", label: t.profile.tabs.account },
  ] as const;
  const pathname = usePathname();
  const { target, onClick } = usePendingLink();

  return (
    <nav aria-label={t.ui.nav.profile} className="collection-tabs">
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
  );
}

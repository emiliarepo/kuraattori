"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon } from "~/app/_components/Icon";
import { isNavItemActive, NAV_ITEMS } from "~/app/_components/nav";
import { useI18n } from "~/i18n/client";

export function BottomTabBar({
  omatEndingSoonCount = 0,
}: {
  omatEndingSoonCount?: number;
}) {
  const { t } = useI18n();
  const pathname = usePathname();

  return (
    <nav
      aria-label={t.ui.nav.main}
      className="border-cream/40 bg-cobalt text-cream standalone:pb-[max(0.75rem,env(safe-area-inset-bottom))] fixed inset-x-0 bottom-0 z-20 flex border-t pb-[env(safe-area-inset-bottom)] font-sans font-semibold sm:hidden"
    >
      {NAV_ITEMS.map((item) => {
        const active = isNavItemActive(item.href, pathname);
        const showDot = item.key === "mine" && omatEndingSoonCount > 0;
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? "page" : undefined}
            aria-label={
              showDot ? t.ui.nav.omatEndingSoon(omatEndingSoonCount) : undefined
            }
            className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-2 text-center text-[clamp(0.625rem,3vw,0.75rem)] leading-tight transition-colors duration-150 focus-visible:-outline-offset-2 ${
              active ? "bg-cream text-cobalt font-bold" : ""
            }`}
          >
            <span className="relative">
              <Icon name={item.icon} className="size-5" />
              {showDot && (
                <span
                  aria-hidden="true"
                  className="bg-orange absolute -top-0.5 -right-2 size-2 rounded-full"
                />
              )}
            </span>
            {t.ui.nav[item.key]}
          </Link>
        );
      })}
    </nav>
  );
}

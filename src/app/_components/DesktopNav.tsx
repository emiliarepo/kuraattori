"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon } from "~/app/_components/Icon";
import { isNavItemActive, NAV_ITEMS } from "~/app/_components/nav";
import { useI18n } from "~/i18n/client";

export function DesktopNav({
  omatEndingSoonCount = 0,
}: {
  omatEndingSoonCount?: number;
}) {
  const { t } = useI18n();
  const pathname = usePathname();

  return (
    <nav
      aria-label={t.ui.nav.main}
      className="ml-auto hidden shrink-0 gap-[clamp(0.625rem,1.8vw,1.75rem)] text-[clamp(0.8125rem,1.15vw,1.125rem)] font-bold sm:flex"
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
            className={`flex min-h-11 items-center gap-1 border-b-2 hover:underline ${
              active ? "border-orange" : "border-transparent"
            }`}
          >
            {item.key === "mine" && (
              <Icon name="bookmark" className="hidden size-5 lg:block" />
            )}
            {t.ui.nav[item.key]}
            {showDot && (
              <span
                aria-hidden="true"
                className="inline-grid size-5 place-content-center rounded-full border text-xs"
              >
                {omatEndingSoonCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

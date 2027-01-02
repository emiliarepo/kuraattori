"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { usePendingLink } from "./usePendingLink";

export function CollectionTabs({
  tabs,
  label,
}: {
  tabs: readonly { href: string; label: string }[];
  label: string;
}) {
  const pathname = usePathname();
  const { target, onClick } = usePendingLink();
  const current = target ?? pathname;
  const activeTab = useRef<HTMLAnchorElement>(null);
  useLayoutEffect(() => {
    const tab = activeTab.current;
    const bar = tab?.parentElement;
    if (!tab || !bar) return;
    // Scroll only the tab strip; leave the page's restored scroll position alone.
    const reveal = () => {
      const bounds = bar.getBoundingClientRect();
      const rect = tab.getBoundingClientRect();
      if (rect.left < bounds.left || rect.right > bounds.right)
        bar.scrollBy({
          left: rect.left - bounds.left + (rect.width - bounds.width) / 2,
          behavior: "auto",
        });
    };
    // A font swap can move the active tab when an earlier label changes width.
    const observer = new ResizeObserver(reveal);
    observer.observe(bar);
    for (const link of bar.children) observer.observe(link);
    return () => observer.disconnect();
  }, [current]);
  return (
    <nav aria-label={label} className="collection-tabs">
      {tabs.map((tab) => {
        const active = current.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            ref={active ? activeTab : null}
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

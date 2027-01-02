"use client";

import { CollectionTabs } from "./CollectionTabs";

import { useI18n } from "~/i18n/client";

export function ProfileTabs() {
  const { t } = useI18n();
  const TABS = [
    { href: "/settings/interests", label: t.profile.tabs.interests },
    { href: "/settings/regions", label: t.profile.tabs.regions },
    { href: "/settings/calendar", label: t.profile.tabs.calendar },
    { href: "/settings/account", label: t.profile.tabs.account },
  ] as const;

  return <CollectionTabs tabs={TABS} label={t.ui.nav.profile} />;
}

"use client";

import Link from "next/link";
import { useId, useState } from "react";

import { useI18n } from "~/i18n/client";

export function UserMenu({
  label,
  signOutAction,
}: {
  label: string;
  signOutAction: () => Promise<void>;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 max-w-full items-center gap-1 font-sans text-[0.8125rem] hover:underline"
      >
        <span className="truncate">{label}</span>
        <span aria-hidden>▾</span>
      </button>
      {open && (
        <>
          <button
            type="button"
            aria-label={t.pages.browse.closeFilters}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-10"
          />
          <div
            id={panelId}
            role="dialog"
            aria-label={label}
            className="border-rule bg-bg text-fg absolute top-full right-0 z-20 w-48 border p-3 font-sans"
          >
            <Link
              href="/settings"
              onClick={() => setOpen(false)}
              className="hover:text-signal block py-1 text-sm font-semibold"
            >
              {t.ui.nav.profile}
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                className="hover:text-signal w-full py-1 text-left text-sm font-semibold"
              >
                {t.auth.signOut}
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}

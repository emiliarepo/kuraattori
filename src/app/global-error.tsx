"use client";

import "~/styles/globals.css";
import { Wordmark } from "~/app/_components/Wordmark";
import { fonts } from "~/app/fonts";

import { useState } from "react";

import { i18nFor } from "~/i18n";
import { LOCALE_COOKIE, resolveLocale } from "~/i18n/locales";

/**
 * Replaces the root layout, so it can't reuse `AppShell`/`Header` (which
 * fetch session and region data) or anything else that could itself fail —
 * only a static masthead and self-hosted fonts, loaded the same way
 * `RootLayout` does. The locale comes from the cookie alone, for the same
 * reason.
 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [{ t, locale }] = useState(() =>
    i18nFor(
      resolveLocale(
        null,
        typeof document === "undefined"
          ? null
          : new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`).exec(
              document.cookie,
            )?.[1],
        typeof navigator === "undefined" ? null : navigator.language,
      ),
    ),
  );
  return (
    <html lang={locale} className={fonts}>
      <body className="bg-bg text-fg">
        <header className="masthead">
          <Wordmark name={t.app.name} />
        </header>
        <main className="mx-auto flex max-w-5xl flex-col items-start gap-4 px-4 py-8 sm:px-6">
          <h1 className="text-headline text-4xl sm:text-5xl">
            {t.pages.error.title}
          </h1>
          <p className="text-muted text-lg italic">{t.pages.error.body}</p>
          <button type="button" onClick={reset} className="btn btn-primary">
            {t.pages.error.retry}
          </button>
        </main>
      </body>
    </html>
  );
}

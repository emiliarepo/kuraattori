import Link from "next/link";

import { formatEuros, type Savings } from "~/domain/savings";
import { getI18n } from "~/i18n/server";

export async function SavingsHeader({
  savings,
  sort,
}: {
  savings: Savings;
  sort: string | undefined;
}) {
  const { t, locale } = await getI18n();
  const amount = formatEuros(savings.savedCents, locale);
  return (
    <section
      aria-label={t.pages.my.savings.label}
      className="border-rule-soft mb-5 border-b pb-5"
    >
      {savings.years.length > 1 && (
        <nav
          aria-label={t.pages.my.savings.years}
          className="mb-3 flex flex-wrap gap-x-4"
        >
          {savings.years.map((year) => (
            <Link
              key={year}
              href={`/my/visited?${new URLSearchParams({ ...(sort && { sort }), year: String(year) }).toString()}`}
              aria-current={year === savings.year ? "page" : undefined}
              className={`text-kicker py-1 tabular-nums ${year === savings.year ? "text-signal" : ""}`}
            >
              {year}
            </Link>
          ))}
        </nav>
      )}
      <p aria-hidden className="text-headline text-5xl sm:text-6xl">
        {amount}
      </p>
      <p className="text-muted mt-2 text-lg italic">
        {t.pages.my.savings.sentence(amount, savings.year)}
      </p>
      {savings.unpricedTitles.length > 0 && (
        <p className="text-muted mt-3 text-sm">
          <span className="text-kicker">{t.pages.my.savings.unpriced}</span>{" "}
          {savings.unpricedTitles.join(" · ")}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <Link href="/my/passport" className="btn btn-primary">
          {t.pages.my.seePassport}
        </Link>
        <Link href={`/my/year/${savings.year}`} className="btn btn-secondary">
          {t.profile.year.cta(savings.year)}
        </Link>
      </div>
    </section>
  );
}

import Link from "next/link";

import { type Messages } from "~/i18n";

export function Actions({
  t,
  inverse = false,
}: {
  t: Messages;
  inverse?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <Link
        href="/exhibitions"
        className={
          inverse
            ? "btn bg-cream text-cobalt hover:bg-orange hover:text-ink"
            : "btn btn-primary"
        }
      >
        {t.landing.browse}
      </Link>
      <Link
        href="/sign-in"
        className={
          inverse
            ? "btn hover:bg-orange hover:text-ink border"
            : "btn btn-secondary"
        }
      >
        {t.landing.signIn}
      </Link>
    </div>
  );
}

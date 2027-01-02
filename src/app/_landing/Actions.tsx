import Link from "next/link";

import { type Messages } from "~/i18n";

export function Actions({ t }: { t: Messages }) {
  return (
    <div className="flex flex-wrap gap-3">
      <Link href="/exhibitions" className="btn btn-primary">
        {t.landing.browse}
      </Link>
      <Link href="/sign-in" className="btn btn-secondary">
        {t.landing.signIn}
      </Link>
    </div>
  );
}

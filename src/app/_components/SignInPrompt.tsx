import Link from "next/link";

import { getI18n } from "~/i18n/server";

export async function SignInPrompt({
  message,
  callbackUrl,
}: {
  message: string;
  callbackUrl?: string;
}) {
  const { t } = await getI18n();
  return (
    <p className="text-muted flex flex-wrap items-center gap-x-4 gap-y-3 text-base">
      {message}{" "}
      <Link
        href={
          callbackUrl
            ? `/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`
            : "/sign-in"
        }
        className="btn btn-primary"
      >
        {t.pages.signIn.cta}
      </Link>
    </p>
  );
}

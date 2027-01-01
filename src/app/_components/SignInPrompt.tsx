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
    <p className="text-muted font-serif text-lg italic">
      {message}{" "}
      <Link
        href={
          callbackUrl
            ? `/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`
            : "/sign-in"
        }
        className="text-fg hover:text-signal font-sans text-sm font-semibold not-italic underline underline-offset-4"
      >
        {t.pages.signIn.cta}
      </Link>
    </p>
  );
}

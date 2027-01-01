import { revalidatePath } from "next/cache";
import Link from "next/link";

import { DesktopNav } from "~/app/_components/DesktopNav";
import { Wordmark } from "~/app/_components/Wordmark";
import { RegionSelector } from "~/app/_components/RegionSelector";
import { UserMenu } from "~/app/_components/UserMenu";
import { getI18n } from "~/i18n/server";
import { auth, signOut } from "~/server/auth";
import { getActiveRegions } from "~/server/regions-preference";
import { api } from "~/trpc/server";

export async function Header({
  omatEndingSoonCount = 0,
}: {
  omatEndingSoonCount?: number;
}) {
  const { t } = await getI18n();
  const [session, allRegions, activeRegions] = await Promise.all([
    auth(),
    // Falls back to no regions rather than crashing the masthead; the
    // underlying failure is already logged by the tRPC error-logging
    // middleware. `getActiveRegions` degrades the same way on its own.
    api.system.regions().catch(() => []),
    getActiveRegions(),
  ]);

  return (
    <header className="masthead">
      <Link
        href="/"
        aria-label={t.app.name}
        className="flex min-h-11 items-center"
      >
        <Wordmark name={t.app.name} />
      </Link>
      <DesktopNav omatEndingSoonCount={omatEndingSoonCount} />
      <div className="hidden max-w-[14vw] min-w-0 text-sm font-semibold sm:block">
        {session?.user ? (
          <UserMenu
            label={
              session.user.name ?? session.user.email ?? t.profile.tabs.account
            }
            signOutAction={async () => {
              "use server";
              revalidatePath("/", "layout");
              await signOut({ redirectTo: "/" });
            }}
          />
        ) : (
          <Link
            href="/sign-in"
            className="inline-flex min-h-11 items-center hover:underline"
          >
            {t.auth.signInLink}
          </Link>
        )}
      </div>
      <div className="flex min-w-0 justify-end sm:w-[min(16vw,14rem)] sm:shrink-0">
        <RegionSelector
          key={session?.user?.id ?? "anon"}
          allRegions={allRegions}
          initialSelected={activeRegions}
          isSignedIn={!!session?.user}
        />
      </div>
    </header>
  );
}

import Link from "next/link";

import { Icon } from "~/app/_components/Icon";

export function Section({
  title,
  more,
  children,
}: {
  title: string;
  more?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <section className="mt-[clamp(1.5rem,3.3vw,3.5rem)]">
      <div className="mb-[clamp(0.875rem,2vw,2rem)] flex items-center justify-between gap-4">
        <h2 className="font-sans text-[clamp(1.55rem,3.8vw,3rem)] leading-tight font-semibold tracking-tight">
          {title}
        </h2>
        {more && (
          <Link
            href={more.href}
            aria-label={`${more.label}: ${title}`}
            className="hover:text-signal inline-flex min-h-11 shrink-0 items-center gap-2 text-sm font-semibold"
          >
            {more.label}
            <Icon name="arrow" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

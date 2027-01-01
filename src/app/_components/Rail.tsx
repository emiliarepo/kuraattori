import { EmptyState } from "~/app/_components/EmptyState";
import { ExhibitionCard } from "~/app/_components/ExhibitionCard";
import { RailScrollContainer } from "~/app/_components/RailScrollContainer";
import { Section } from "~/app/_components/Section";
import { type ExhibitionRowView } from "~/app/_lib/row";

export type RailItem = { view: ExhibitionRowView; lead?: React.ReactNode };

export function Rail({
  title,
  items,
  emptyMessage,
  more,
  signedIn = false,
}: {
  title: string;
  items: readonly RailItem[];
  emptyMessage: string;
  more?: { href: string; label: string };
  signedIn?: boolean;
}) {
  const reserveReason = items.some(({ view }) => view.whyLabel);
  return (
    <Section title={title} more={more}>
      {items.length === 0 ? (
        <EmptyState message={emptyMessage} />
      ) : (
        <RailScrollContainer title={title} className="rail card-rail pb-3">
          {items.map(({ view, lead }) => (
            <li key={view.href} className="flex min-w-0">
              <ExhibitionCard
                item={view}
                lead={lead}
                reserveReason={reserveReason}
                signedIn={signedIn}
              />
            </li>
          ))}
        </RailScrollContainer>
      )}
    </Section>
  );
}

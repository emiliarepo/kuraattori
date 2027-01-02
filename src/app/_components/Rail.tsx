import { EmptyState } from "~/app/_components/EmptyState";
import { ExhibitionCard } from "~/app/_components/ExhibitionCard";
import { RailScrollContainer } from "~/app/_components/RailScrollContainer";
import { Section } from "~/app/_components/Section";
import { type ExhibitionRowView } from "~/app/_lib/row";

export type RailItem = { view: ExhibitionRowView };

export function Rail({
  title,
  items,
  emptyMessage,
  more,
  signedIn = false,
  grid = false,
}: {
  title: string;
  items: readonly RailItem[];
  emptyMessage: string;
  more?: { href: string; label: string };
  signedIn?: boolean;
  grid?: boolean;
}) {
  const reserveReason = items.some(({ view }) => view.whyLabel);
  const cards = items.map(({ view }) => (
    <li key={view.href} className="flex min-w-0">
      <ExhibitionCard
        item={view}
        reserveReason={reserveReason}
        signedIn={signedIn}
      />
    </li>
  ));
  return (
    <Section title={title} more={more}>
      {items.length === 0 ? (
        <EmptyState message={emptyMessage} />
      ) : grid ? (
        <ul className="ticket-grid">{cards}</ul>
      ) : (
        <RailScrollContainer title={title} className="rail card-rail pb-3">
          {cards}
        </RailScrollContainer>
      )}
    </Section>
  );
}

import { CategoryList } from "~/app/_components/CategoryList";
import { HoverPrefetchLink } from "~/app/_components/HoverPrefetchLink";
import { ImageFallback } from "~/app/_components/ImageFallback";
import { StatusHeart } from "~/app/_components/StatusHeart";
import { TimeBar } from "~/app/_components/TimeBar";
import { type ExhibitionRowView } from "~/app/_lib/row";

export function ExhibitionCard({
  item,
  lead,
  signedIn = false,
  reserveReason = Boolean(item.whyLabel),
  gallery = false,
}: {
  item: ExhibitionRowView;
  lead?: React.ReactNode;
  signedIn?: boolean;
  reserveReason?: boolean;
  gallery?: boolean;
}) {
  return (
    <div className="@container relative h-full w-full">
      <HoverPrefetchLink
        href={item.href}
        className="group flex h-full w-full flex-col gap-1.5 focus-visible:-outline-offset-2 motion-safe:hover:[&_img]:brightness-90"
      >
        <ImageFallback
          sources={item.imageSources}
          alt={item.imageAlt}
          title={item.title.text}
          aspectRatio={gallery ? "4 / 3" : "1 / 1"}
        />
        {lead}
        {reserveReason && (
          <p className="text-kicker text-signal mt-1 min-h-[1lh] truncate">
            {item.whyLabel}
          </p>
        )}
        <p
          lang={item.title.lang}
          title={item.title.text}
          className="text-headline mt-1 line-clamp-2 text-[clamp(1.5rem,14cqw,3rem)] group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4"
        >
          {item.title.text}
        </p>
        <p
          className={
            gallery
              ? "text-muted line-clamp-2 font-serif text-lg leading-tight italic"
              : "text-muted line-clamp-2 text-[clamp(0.6875rem,5cqw,1rem)] leading-snug font-semibold"
          }
        >
          <span lang={item.museum.lang}>{item.museum.text}</span>
          {item.city && (gallery ? `, ${item.city}` : ` · ${item.city}`)}
        </p>
        <CategoryList
          categories={item.categories}
          className="truncate text-xs leading-snug"
        />
        {!lead && (
          <div className="mt-auto pt-2">
            <TimeBar {...item.timeBar} stacked />
          </div>
        )}
      </HoverPrefetchLink>
      {signedIn && (
        <StatusHeart
          exhibitionId={item.exhibitionId}
          title={item.title.text}
          status={item.status}
          className="absolute top-2 right-2"
        />
      )}
    </div>
  );
}

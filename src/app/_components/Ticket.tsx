"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { HoverPrefetchLink } from "./HoverPrefetchLink";
import { StatusHeart } from "./StatusHeart";
import { ImageFallback } from "./ImageFallback";
import { Icon } from "./Icon";
import { useI18n } from "~/i18n/client";
import type { ExhibitionRowView } from "~/app/_lib/row";

export type TicketItem = Pick<
  ExhibitionRowView,
  | "exhibitionId"
  | "href"
  | "title"
  | "museum"
  | "city"
  | "imageSources"
  | "imageAlt"
  | "status"
  | "whyLabel"
  | "ticketDate"
>;

export function Ticket({
  item,
  signedIn,
  featured = false,
  preview = false,
  reserveReason = false,
  categories,
  urgent = false,
}: {
  item: TicketItem;
  signedIn: boolean;
  featured?: boolean;
  preview?: boolean;
  reserveReason?: boolean;
  urgent?: boolean;
  categories?: ExhibitionRowView["categories"];
}) {
  const router = useRouter();
  const { t } = useI18n();
  const title = useRef<HTMLHeadingElement>(null);
  // Only measure the three deck titles. The photo absorbs any unused space.
  useLayoutEffect(() => {
    const el = title.current;
    if (!featured || !el) return;
    const box = el.parentElement!;
    const fit = () => {
      el.style.removeProperty("font-size");
      el.style.removeProperty("-webkit-line-clamp");
      const css = getComputedStyle(box);
      const limit =
        parseFloat(css.maxHeight) -
        parseFloat(css.paddingTop) -
        parseFloat(css.paddingBottom) -
        parseFloat(css.rowGap) -
        (box.lastElementChild as HTMLElement).offsetHeight;
      let size = parseFloat(getComputedStyle(el).fontSize);
      while (el.offsetHeight > limit && size > 16) {
        size -= 0.5;
        el.style.fontSize = size + "px";
      }
      if (el.offsetHeight > limit)
        el.style.webkitLineClamp = String(
          Math.max(
            1,
            Math.floor(limit / parseFloat(getComputedStyle(el).lineHeight)),
          ),
        );
    };
    const observer = new ResizeObserver(fit);
    observer.observe(box.parentElement!);
    void document.fonts.ready.then(() => {
      if (el.isConnected) fit();
    });
    return () => observer.disconnect();
  }, [featured, item]);
  const content = (
    <>
      <div className="ticket-photo">
        <ImageFallback
          key={item.exhibitionId}
          sources={item.imageSources}
          preferArchive={featured}
          title={item.title.text}
          alt={item.imageAlt}
          aspectRatio="auto"
          priority={featured && !preview}
          ambient={featured && !preview}
        />
      </div>
      <div className="ticket-copy">
        {reserveReason && (
          <span className="ticket-reason">
            {urgent && <span className="bg-signal ticket-alert" aria-hidden />}
            {item.whyLabel}
          </span>
        )}
        {featured ? (
          <h2 ref={title} lang={item.title.lang} className="ticket-title">
            {item.title.text}
          </h2>
        ) : (
          <span className="ticket-title" lang={item.title.lang}>
            {item.title.text}
          </span>
        )}
        <span className="ticket-venue">
          <span>
            <span lang={item.museum.lang}>{item.museum.text}</span>
            {item.city && `, ${item.city}`}
          </span>
        </span>
        {categories && categories.length > 0 && (
          <span className="ticket-categories">
            {categories.map((category, i) => (
              <span key={category.label} lang={category.lang}>
                {i > 0 && " · "}
                {category.label}
              </span>
            ))}
          </span>
        )}
      </div>
    </>
  );
  return (
    <div className="ticket" data-stock={item.exhibitionId % 6}>
      {preview ? (
        <div className="ticket-face">{content}</div>
      ) : (
        <HoverPrefetchLink
          href={item.href}
          className="ticket-face"
          aria-label={featured ? t.pages.home.openExhibition : undefined}
        >
          {content}
        </HoverPrefetchLink>
      )}
      <div className="ticket-stub">
        <span>{item.ticketDate}</span>
        {preview ? (
          <span className="ticket-save">
            <Icon name="bookmark" />
          </span>
        ) : signedIn ? (
          <StatusHeart
            key={item.exhibitionId}
            exhibitionId={item.exhibitionId}
            title={item.title.text}
            status={item.status}
            className="ticket-save"
          />
        ) : !featured ? (
          <button
            type="button"
            className="ticket-save"
            aria-label={t.pages.home.signInToSave + ": " + item.title.text}
            onClick={() =>
              router.push(
                "/sign-in?callbackUrl=" + encodeURIComponent(item.href),
              )
            }
          >
            <Icon name="bookmark" />
          </button>
        ) : (
          <Link
            href={`/sign-in?callbackUrl=${encodeURIComponent(item.href)}`}
            prefetch={false}
            aria-label={`${t.pages.home.signInToSave}: ${item.title.text}`}
            className="ticket-save"
          >
            <Icon name="bookmark" />
          </Link>
        )}
      </div>
    </div>
  );
}

"use client";

import { exhibitionPalette } from "~/domain/palette";
import { useEffect, useRef, useState } from "react";

/** Tries each of `sources` in turn, then shows the title as a typographic placeholder. */
export function ImageFallback({
  sources,
  alt,
  title,
  aspectRatio = "4 / 3",
  priority = false,
  ambient = false,
  preferArchive = ambient,
}: {
  sources: readonly string[];
  alt: string;
  title: string;
  aspectRatio?: string;
  /** The lead story image: loads eagerly at high priority instead of lazily. */
  priority?: boolean;
  ambient?: boolean;
  preferArchive?: boolean;
}) {
  const [failed, setFailed] = useState(0);
  // The same-origin archive lets the browser sample pixels without a CORS request.
  const ordered = preferArchive
    ? [...sources].sort(
        (a, b) => Number(b.startsWith("/img/")) - Number(a.startsWith("/img/")),
      )
    : sources;
  const src = ordered[failed];
  const image = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    const img = image.current;
    if (!ambient || !src || !img) return;
    const root = document.body;
    const keys = ["--wash-a", "--wash-b", "--wash-base"];
    function paint() {
      if (!img?.naturalWidth) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 48;
        canvas.height = 28;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 48, 28);
        const colors = exhibitionPalette(ctx.getImageData(0, 0, 48, 28).data);
        colors.forEach((channels, i) =>
          root.style.setProperty(keys[i]!, "rgb(" + channels.join(",") + ")"),
        );
      } catch {
        /* Remote-only images keep the default wash. */
      }
    }
    if (img.complete) paint();
    else img.addEventListener("load", paint);
    return () => {
      img.removeEventListener("load", paint);
      keys.forEach((k) => root.style.removeProperty(k));
    };
  }, [ambient, src]);
  // The mount check and onError can both report the same failure.
  const skip = (index: number) => setFailed((n) => (n === index ? n + 1 : n));

  // A same-tick 404 can fire the native error event before React attaches
  // the onError listener, so also check the already-failed state on mount.
  function handleImageRef(img: HTMLImageElement | null) {
    image.current = img;
    if (img?.complete && img.naturalWidth === 0) skip(failed);
  }

  if (!src) {
    return (
      <div
        className="bg-surface flex items-center justify-center overflow-hidden p-3"
        style={{ aspectRatio }}
      >
        <p className="text-headline text-fg text-center text-base">{title}</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden" style={{ aspectRatio }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- hotlinked museot.fi images and pre-resized archive copies */}
      <img
        key={src}
        ref={handleImageRef}
        src={src}
        alt={alt}
        onError={() => skip(failed)}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={priority ? "high" : undefined}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

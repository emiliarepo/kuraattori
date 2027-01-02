type RGB = [number, number, number];

export function luminance(rgb: RGB) {
  function linear(channel: number) {
    const v = channel / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }
  return (
    0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2])
  );
}

// Bound both gradient stops against the dimmest foreground. Interpolating
// their sRGB channels cannot raise luminance above the brighter endpoint.
function shade(hue: number, saturation: number, lightness: number): RGB {
  const max = (luminance([242, 226, 205]) + 0.05) / 5.2 - 0.05;
  for (let l = lightness; l > 0; l -= 0.006) {
    function channel(offset: number) {
      const k = (offset + hue / 30) % 12;
      return Math.round(
        255 * (l - saturation * l * Math.max(-1, Math.min(k - 3, 9 - k, 1))),
      );
    }
    const rgb: RGB = [channel(0), channel(8), channel(4)];
    if (luminance(rgb) <= max) return rgb;
  }
  return [0, 0, 0];
}

/** Dominant hue and a distinct accent from a 48 by 28 RGBA thumbnail. */
export function exhibitionPalette(pixels: Uint8ClampedArray): RGB[] {
  const bins = Array.from({ length: 24 }, (_, i) => ({
    weight: 0,
    hue: i * 15,
  }));
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const r = pixels[i]!,
      g = pixels[i + 1]!,
      b = pixels[i + 2]!;
    const hi = Math.max(r, g, b),
      delta = hi - Math.min(r, g, b);
    if (delta < 19 || hi < 45 || pixels[i + 3]! < 128) continue;
    const hue =
      (360 +
        60 *
          (hi === r
            ? (g - b) / delta
            : hi === g
              ? (b - r) / delta + 2
              : (r - g) / delta + 4)) %
      360;
    bins[Math.round(hue / 15) % 24]!.weight += (delta / 255) ** 1.4;
  }
  bins.sort((a, b) => b.weight - a.weight);
  const first = bins[0]!;
  if (first.weight < 6)
    return [
      [45, 53, 71],
      [81, 75, 92],
      [17, 20, 29],
    ];
  const accent = bins.find(({ weight, hue }) => {
    const distance = Math.abs(hue - first.hue);
    return weight > first.weight * 0.085 && distance >= 45 && distance <= 315;
  });
  const sat = Math.min(0.76, 0.38 + first.weight / 650);
  return [
    shade(first.hue, sat, 0.35),
    shade(accent?.hue ?? (first.hue + 322) % 360, sat * 0.83, 0.31),
    shade(first.hue, sat * 0.64, 0.105),
  ];
}

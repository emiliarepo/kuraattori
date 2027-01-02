import { describe, it, expect } from "vitest";
import { exhibitionPalette, luminance } from "./palette";

describe("exhibition backgrounds", () => {
  it("keeps dark, bright and monochrome images readable", () => {
    for (const r of [0, 64, 160, 255])
      for (const g of [0, 100, 255])
        for (const b of [0, 85, 255]) {
          const pixels = new Uint8ClampedArray(48 * 28 * 4);
          for (let i = 0; i < pixels.length; i += 4)
            pixels.set([r, g, b, 255], i);
          for (const stop of exhibitionPalette(pixels)) {
            expect(
              (luminance([242, 226, 205]) + 0.05) / (luminance(stop) + 0.05),
            ).toBeGreaterThanOrEqual(5.2);
          }
        }
  });
  it("ignores transparent pixels", () => {
    expect(exhibitionPalette(new Uint8ClampedArray(100).fill(0))).toEqual(
      exhibitionPalette(new Uint8ClampedArray()),
    );
  });
});

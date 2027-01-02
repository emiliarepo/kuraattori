import localFont from "next/font/local";

const display = localFont({
  src: "./fraunces.woff2",
  weight: "100 900",
  variable: "--font-fraunces",
});
const sans = localFont({
  src: "./figtree.woff2",
  weight: "300 900",
  variable: "--font-figtree",
});
export const fonts = `${display.variable} ${sans.variable}`;

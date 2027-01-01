import { Inter, Newsreader } from "next/font/google";
import localFont from "next/font/local";

const barlow = localFont({
  src: "./barlow-condensed-800.ttf",
  weight: "800",
  variable: "--font-barlow",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  variable: "--font-newsreader",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const fonts = `${newsreader.variable} ${inter.variable} ${barlow.variable}`;

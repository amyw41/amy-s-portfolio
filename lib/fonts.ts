import { Geist } from "next/font/google";
import localFont from "next/font/local";

// Rebrand v2 typeface — home page only for now (Home/index.tsx applies the
// class to its frame); every other route stays on the root layout's Roboto.
// Geist is a variable font, so no weight list is needed. Its letter-spacing
// lives with it in Home.module.css (--home-tracking).
export const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

// The "annotation hand": Amy's own handwriting ("Amy Hand"), traced from her
// drawn alphabet (docs/rebrand/handwriting/) into a thin monoline font. Used
// for the doodle labels only (e.g. Home/ScrollHint.tsx's "scroll down!").
// Lowercase only: capitals map to her lowercase letters.
export const amyHand = localFont({
  src: "../app/fonts/AmyHand.woff2",
  variable: "--font-annotation",
  display: "swap",
});

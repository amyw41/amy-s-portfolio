import type { Metadata, Viewport } from "next";
import { Roboto } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { content } from "@/lib/content";
import Taskbar from "@/components/ui/Taskbar/Taskbar";
import PageTransition from "@/components/ui/PageTransition/PageTransition";
import MotionDebug from "@/components/ui/MotionDebug/MotionDebug";
import UiSound from "@/components/ui/UiSound/UiSound";
import SmoothScroll from "@/components/ui/SmoothScroll/SmoothScroll";
import Footer from "@/components/sections/Footer";
import CaseZoomProvider from "@/components/ui/CaseZoom";
import "./globals.css";

// weight: back to just 300/400 — briefly included "500" so About's
// heading elements could genuinely render lighter than a phantom 500 (see
// About.module.css's .heading comment for that whole story), but loading
// a real 500 face changed the browser's fallback match for EVERY other
// element on the site requesting a heavier weight it doesn't have too:
// e.g. Tailwind's font-medium/font-semibold/font-bold on the case-study
// pages (CaseStudyKit.tsx's meta labels included) used to fall back to
// the nearest available real face, which was 400 — with 500 now loaded,
// that same fallback search lands on 500 instead, silently making all of
// that text render heavier than it used to ("something happened to the
// weight of the headers"). Nothing in About actually needs a genuine 500
// anymore (.heading/.whatsInsideHeading are 300, .companyName is 400), so
// dropping it back to 300/400 undoes the site-wide side effect with no
// loss.
const roboto = Roboto({
  subsets: ["latin"],
  weight: ["300", "400"],
  variable: "--font-roboto",
  display: "swap",
});

export const metadata: Metadata = {
  title: content.en.hero.title,
  description: content.en.hero.tagline,
  metadataBase: new URL("https://amyz.wang"),
  openGraph: {
    title: content.en.hero.title,
    description: content.en.hero.tagline,
    url: "https://amyz.wang",
    siteName: content.en.hero.title,
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: content.en.hero.title,
    description: content.en.hero.tagline,
    images: ["/og.png"],
  },
};

// Phones (design-system.md, "Phones feel native"): the page paints edge to
// edge under the notch and home indicator (viewport-fit=cover; anything
// fixed pads itself back with env(safe-area-inset-*)), and the browser's
// status bar / toolbar takes the page's white. The site has one colour
// scheme, so one theme colour, and colorScheme "light" keeps Android's
// forced dark mode from inverting it. Zoom stays allowed.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning on both tags — this hydration mismatch isn't
    // caused by anything in this app's own render output; it's browser
    // extensions (Grammarly, a "chrome-extension-installed" flag, etc.)
    // injecting their own attributes (data-gr-ext-installed, data-new-gr-c-s-
    // check-loaded, data-cap-chrome-extension-installed) straight onto
    // <html>/<body> before React hydrates, which React then reports as a
    // server/client mismatch even though nothing about the actual page is
    // wrong. suppressHydrationWarning only silences the warning for these
    // two elements' own attributes — it doesn't suppress mismatches
    // anywhere inside them, so a real hydration bug in the page content
    // would still surface normally.
    <html lang="en" className={roboto.variable} suppressHydrationWarning>
      <body suppressHydrationWarning>
        {/* ?slow / ?intro debug params — see lib/motion.ts. */}
        <MotionDebug />
        <UiSound />
        <SmoothScroll />
        {/* The zoom from the home page into a case study (and back) lives
         * here so it survives the route change — see CaseZoom.tsx. */}
        <CaseZoomProvider>
        {/* Rendered once here (not per-page) so every route except "/" gets
         * it automatically — see Taskbar.tsx's own comment for why this
         * can't just be a `usePathname` check inline in this (Server
         * Component) layout. */}
        <Taskbar />
        {/* Fades each route's content in on navigation — see
         * PageTransition.tsx's own comment. Outside Taskbar on purpose:
         * Taskbar has its own independent mount fade and shouldn't remount
         * (and re-fade) every time the route changes between two non-home
         * pages the way PageTransition's pathname-keyed content does. */}
        <PageTransition>
          {children}
          <Footer />
        </PageTransition>
        {/* Vercel Analytics — tracks pageviews on the deployed site only; a
         * no-op locally and on any host other than Vercel, so it's safe to
         * leave mounted everywhere rather than gating it by environment. */}
        </CaseZoomProvider>
        <Analytics />
      </body>
    </html>
  );
}

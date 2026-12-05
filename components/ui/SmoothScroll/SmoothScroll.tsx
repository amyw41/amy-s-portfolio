"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { SMOOTH_SCROLL_LERP } from "@/lib/motion";

// The page's Lenis while it's on, so "back to top" can scroll through it
// (Lenis takes over the page's scrolling, so a native smooth scrollTo is
// ignored).
let active: Lenis | null = null;

/** Scroll the page back to the top: smoothly, through Lenis when it's on;
 * instantly under reduced motion. */
export function scrollToTop() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (active) active.scrollTo(0, { immediate: reduced });
  else window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
}

/** Pages that get the smooth scroll (Amy, 2026-12-03, after franceszhao.ca
 * and rachelchen.tech): the long reading pages, the case studies. Not home
 * (the jar / work switch reads the wheel itself), Play, or About (one screen,
 * nothing to scroll; Amy 2026-12-05). */
function wantsSmoothScroll(pathname: string) {
  return pathname !== "/" && !pathname.startsWith("/playground") && !pathname.startsWith("/about");
}

/**
 * Smooth scrolling (Lenis): with a mouse wheel or trackpad the page glides
 * a little after each tick instead of jumping (SMOOTH_SCROLL_LERP).
 * Touch keeps the phone's own scrolling, and reduced motion turns it off.
 * Scrollable boxes inside the page (the map's popup, the stamp's back)
 * scroll natively.
 */
export default function SmoothScroll() {
  const pathname = usePathname();
  const on = wantsSmoothScroll(pathname);
  useEffect(() => {
    if (!on || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({
      lerp: SMOOTH_SCROLL_LERP,
      smoothWheel: true,
      syncTouch: false,
      allowNestedScroll: true,
      autoRaf: true,
    });
    active = lenis;
    return () => {
      if (active === lenis) active = null;
      lenis.destroy();
    };
  }, [on]);
  return null;
}

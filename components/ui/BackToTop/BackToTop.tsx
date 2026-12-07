"use client";

import { scrollToTop } from "@/components/ui/SmoothScroll/SmoothScroll";
import { useEffect, useRef, useState } from "react";
import styles from "./BackToTop.module.css";
import ScrollHint from "@/components/sections/Home/ScrollHint";
import { content } from "@/lib/content";
import { amyHand } from "@/lib/fonts";

const copy = content.en.footer;
/** Scrolled at least this far (px) counts as "not at the top". */
const AWAY_PX = 8;

/**
 * The case studies' "back to top": the footer's curly-arrow doodle, floating
 * in the window's bottom right corner from the moment the page leaves the
 * top (it pen-draws on as it appears, and fades out back at the top).
 * Drawn white with a difference blend, so it reads black on the white page
 * and white over the dark cover and the black footer. Clicking scrolls
 * smoothly to the top (instantly with reduced motion). When the footer
 * scrolls up to it, it docks in the footer's top right corner (the spot
 * FooterStrip marks with data-back-to-top-dock) and scrolls away with it.
 */
export default function BackToTop() {
  const [away, setAway] = useState(false);
  const placeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const place = placeRef.current;
    let frame = 0;
    // The lift applied last frame. Taken off the measured position instead
    // of clearing the transform to measure: clearing it and then measuring
    // forced a fresh layout of the whole page on every scrolled frame
    // (2026-12-04).
    let lift = 0;
    const update = () => {
      frame = 0;
      setAway(window.scrollY > AWAY_PX);
      if (!place) return;
      // Docked: once the footer's spot has come up to where this floats,
      // it rides up with the footer instead of floating over it.
      const dock = document.querySelector<HTMLElement>("[data-back-to-top-dock]");
      const rect = place.getBoundingClientRect();
      const natural = rect.top - lift;
      // Grey on the page, white again once it's over the black footer
      // (Amy, 2026-12-07): any part of it below the footer's top edge.
      const footer = dock?.closest("footer");
      place.toggleAttribute("data-on-footer", !!footer && footer.getBoundingClientRect().top < rect.bottom);
      const next = dock ? Math.min(0, dock.getBoundingClientRect().top - natural) : 0;
      if (next === lift) return;
      lift = next;
      place.style.transform = lift ? `translateY(${lift}px)` : "";
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div ref={placeRef} className={`${amyHand.variable} ${styles.place}`}>
      <ScrollHint
        shown={away}
        up
        short
        onActivate={scrollToTop}
        label={copy.backToTop}
        ariaLabel={copy.backToTopLabel}
        className={styles.hint}
      />
    </div>
  );
}

"use client";

import { scrollToTop } from "@/components/ui/SmoothScroll/SmoothScroll";
import { Fragment, type Ref } from "react";
import styles from "./FooterStrip.module.css";
import FooterLink from "./FooterLink";
import FooterCarousel from "./FooterCarousel";
import ScrollHint from "@/components/sections/Home/ScrollHint";
import FooterCredit from "./FooterCredit";
import { content } from "@/lib/content";
import { amyHand } from "@/lib/fonts";

const copy = content.en.footer;
const LINKS = [copy.links.linkedin, copy.links.twitter, copy.links.email];

/**
 * The rebrand's footer: a black panel, half the window tall, the last
 * section of the page. The links stacked top left, the
 * credit bottom left, "back to top" (the curly-arrow doodle) top right, and
 * a carousel of the jar's items in the middle. Ends the home page's work
 * view and every case study. `className` places it (margins, reach);
 * `onBackToTop` is what "back to top" does (default: scroll the window to
 * the top; home goes back to the jar).
 */
export default function FooterStrip({
  className = "",
  onBackToTop,
  showBackToTop = true,
  minimal = false,
  ref,
}: {
  /** No "back to top" (home's phone and tablet layout, Amy 2026-12-02);
   * the links stay (top left, Amy 2026-12-03). */
  minimal?: boolean;
  /** Off where the page has its own "back to top" (the case studies' floating
   * one, components/ui/BackToTop). */
  showBackToTop?: boolean;
  /** The footer element (home measures it for the lift). */
  ref?: Ref<HTMLElement>;
  className?: string;
  onBackToTop?: () => void;
}) {
  const backToTop = onBackToTop ?? scrollToTop;
  return (
    <footer ref={ref} className={`${amyHand.variable} ${styles.strip} ${className}`}>
      <nav className={styles.links} aria-label={content.en.sidebar.social.label}>
        {LINKS.map((link, i) => (
          <Fragment key={link.href}>
            {i > 0 && <span className={styles.linkDot} aria-hidden="true">·</span>}
            <FooterLink href={link.href} label={link.label} seed={40 + i} />
          </Fragment>
        ))}
      </nav>
      {showBackToTop && !minimal && (
      <div className={styles.backToTop}>
        <ScrollHint
          shown
          up
          short
          onActivate={backToTop}
          label={copy.backToTop}
          ariaLabel={copy.backToTopLabel}
          className={styles.backToTopHint}
        />
      </div>
      )}
      {/* Without its own, the spot where a floating "back to top" docks
       * (components/ui/BackToTop) as the footer scrolls up to it. */}
      {!showBackToTop && !minimal && <div className={`${styles.backToTop} ${styles.dock}`} data-back-to-top-dock />}
      <FooterCarousel />
      <FooterCredit />
    </footer>
  );
}

"use client";

import StarLogo from "@/components/ui/StarLogo/StarLogo";
import FooterStrip from "@/components/ui/FooterStrip";
import { amyHand, geist } from "@/lib/fonts";
import ExperienceCard from "./ExperienceCard";
import MapStage from "./MapStage";
import Postcard from "./Postcard";
import styles from "./Roadmap.module.css";
import type { CSSProperties } from "react";
import {
  EASE_OUT,
  ROADMAP_IN_CARD_DELAY_S,
  ROADMAP_IN_HINT_DELAY_S,
  ROADMAP_IN_HINT_S,
  ROADMAP_IN_PAPER_FROM_SCALE,
  ROADMAP_IN_PAPER_S,
  ROADMAP_IN_RISE_PX,
  ROADMAP_IN_STAMP_DELAY_S,
  ROADMAP_IN_STAMP_FROM_SCALE,
  ROADMAP_IN_STAMP_S,
  ROADMAP_IN_TAPE_DELAY_S,
  ROADMAP_IN_TAPE_S,
} from "@/lib/motion";

// The load-in's timings (lib/motion.ts ROADMAP_IN_*), for the CSS.
const LOAD_IN_VARS = {
  "--in-ease": `cubic-bezier(${EASE_OUT.join(", ")})`,
  "--in-rise": `${ROADMAP_IN_RISE_PX}px`,
  "--in-paper-s": `${ROADMAP_IN_PAPER_S}s`,
  "--in-paper-from-scale": ROADMAP_IN_PAPER_FROM_SCALE,
  "--in-stamp-delay": `${ROADMAP_IN_STAMP_DELAY_S}s`,
  "--in-stamp-s": `${ROADMAP_IN_STAMP_S}s`,
  "--in-stamp-from-scale": ROADMAP_IN_STAMP_FROM_SCALE,
  "--in-card-delay": `${ROADMAP_IN_CARD_DELAY_S}s`,
  "--in-tape-delay": `${ROADMAP_IN_TAPE_DELAY_S}s`,
  "--in-tape-s": `${ROADMAP_IN_TAPE_S}s`,
  "--in-hint-delay": `${ROADMAP_IN_HINT_DELAY_S}s`,
  "--in-hint-s": `${ROADMAP_IN_HINT_S}s`,
} as CSSProperties;

// The way home: Amy's star logo, the same as home's sidebar (36px tall), in
// the top left corner (Amy, 2026-12-07: instead of the case studies' ←).
function BackHome() {
  return (
    <div className={styles.back}>
      <StarLogo size={36} />
    </div>
  );
}

/**
 * The About page, "Amy's roadmap" (docs/rebrand/design-system.md "About
 * page"), after Amy's sketch: one scene in the middle of the window, her
 * photo taped on as a stamp, overlapping the map's paper, and the star
 * logo back home in the top left. Like a canvas: no footer, except on
 * phones, where it's one scrolling column ending in the site's footer.
 */
export default function Roadmap() {
  return (
    <div className={`${geist.variable} ${amyHand.variable} ${styles.page}`} style={LOAD_IN_VARS}>
      <div className={styles.frame}>
        <BackHome />
        <main className={styles.scene}>
          <div className={styles.stampSpot}>
            {/* First, so the open photo's dark covers it. */}
            <ExperienceCard />
            <Postcard />
          </div>
          <MapStage />
        </main>
      </div>
      <div className={styles.footer}>
        <FooterStrip minimal />
      </div>
    </div>
  );
}

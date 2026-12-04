"use client";

import Link from "next/link";
import FooterStrip from "@/components/ui/FooterStrip";
import { gaegu, geist } from "@/lib/fonts";
import ExperienceCard from "./ExperienceCard";
import MapStage from "./MapStage";
import Postcard from "./Postcard";
import styles from "./Roadmap.module.css";
import { buildWobblyLinePath } from "@/lib/wobbly";

// The way home: the same hand-drawn ← as the case studies' (CaseStudyKit.tsx
// BackArrow), in the top left corner where theirs sits (Amy, 2026-12-02:
// instead of "★ Home").
const BACK = 18;
const BACK_PATHS = [
  buildWobblyLinePath(131, [BACK - 1, BACK / 2], [1.5, BACK / 2], 0.2),
  buildWobblyLinePath(132, [7, 3.5], [1.5, BACK / 2], 0.15) + " " + buildWobblyLinePath(133, [1.5, BACK / 2], [7, BACK - 3.5], 0.15),
];

function BackHome() {
  return (
    <Link href="/" className={styles.back} aria-label="Back home">
      <svg width={BACK} height={BACK} viewBox={`0 0 ${BACK} ${BACK}`} fill="none" aria-hidden="true">
        {BACK_PATHS.map((d, i) => (
          <path key={i} d={d} stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </svg>
    </Link>
  );
}

/**
 * The About page, "Amy's roadmap" (docs/rebrand/design-system.md "About
 * page"), after Amy's sketch: one scene in the middle of the window, her
 * photo taped on as a stamp, overlapping the map's paper, and the case
 * studies' ← back home in the top left. Like a canvas: no footer, except on
 * phones, where it's one scrolling column ending in the site's footer.
 */
export default function Roadmap() {
  return (
    <div className={`${geist.variable} ${gaegu.variable} ${styles.page}`}>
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

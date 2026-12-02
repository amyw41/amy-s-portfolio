"use client";

import Link from "next/link";
import { gaegu, geist } from "@/lib/fonts";
import MapStage from "./MapStage";
import Postcard from "./Postcard";
import styles from "./Roadmap.module.css";
import { FoilText, foilHostText, useFoil } from "@/components/ui/Foil";

/** The way home: Amy's star and "Home", just above the photo, with the
 * site's foil hover on the word (components/ui/Foil), like the sidebar. */
function HomeLink() {
  const foil = useFoil(681);
  return (
    <Link href="/" className={styles.home} aria-label="Back to the home page">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/logos/black-star.png" alt="" draggable={false} />
      {/* The word is the foil's host, so the gradient lines up with it. */}
      <span className={foilHostText} {...foil.handlers}>
        <FoilText foil={foil}>Home</FoilText>
      </span>
    </Link>
  );
}

/**
 * The About page, "Amy's roadmap" (docs/rebrand/design-system.md "About
 * page"), after Amy's sketch: one scene in the middle of the window, her
 * photo taped on like a print, overlapping the map's paper, with "★ home"
 * above it. Like a canvas: no footer.
 */
export default function Roadmap() {
  return (
    <div className={`${geist.variable} ${gaegu.variable} ${styles.page}`}>
      <div className={styles.frame}>
        <main className={styles.scene}>
          <div className={styles.stampSpot}>
            <HomeLink />
            <Postcard />
          </div>
          <MapStage />
        </main>
      </div>
    </div>
  );
}

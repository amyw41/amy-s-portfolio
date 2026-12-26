"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import Image, { getImageProps } from "next/image";
import { motion, useInView, useReducedMotion, type Variants } from "framer-motion";
import styles from "./WorkGrid.module.css";
import AutoplayVideo from "@/components/sections/Projects/AutoplayVideo";
import { preloadVideo } from "@/components/sections/Projects/videoPreload";
import MediaFade from "@/components/ui/MediaFade/MediaFade";
import ScrollHint from "./ScrollHint";
import FooterStrip from "@/components/ui/FooterStrip";
import { useCaseZoom } from "@/components/ui/CaseZoom";
import { PROJECTS } from "@/lib/projects";
import { content } from "@/lib/content";
import { EXTRAS_PHOTOS } from "@/lib/extras";
import {
  EASE_IN,
  EASE_OUT,
  GRID_COVER_WAIT_MS,
  GRID_TILE_RISE_PX,
  GRID_TILE_S,
  GRID_TILE_SCALE,
  GRID_TILE_WAIT_OPACITY,
  GRID_STEADY_FRAMES,
  GRID_STEADY_MAX_MS,
  JAR_DROP_STEADY_FRAME_MS,
  EASE_OVERSHOOT,
  HEADING_DROP_PX,
  HEADING_DROP_S,
  slowTransition,
  JAR_LIFT_IN_MS,
  JAR_LIFT_OUT_MS,
  TILE_LIFT_PX,
  WORK_HOVER_IN_MS,
  WORK_HOVER_OUT_MS,
  WORK_HOVER_SCALE,
  WORK_EXIT_RISE_PX,
  WORK_EXIT_S,
} from "@/lib/motion";

const copy = content.en.projects;

// A sidebar-hovered tile's lift (WorkGrid.module.css .lifted) — same timing
// as the jar item's.
const LIFT_VARS = {
  "--tile-lift": `${TILE_LIFT_PX}px`,
  "--lift-in-ms": `${JAR_LIFT_IN_MS}ms`,
  "--lift-out-ms": `${JAR_LIFT_OUT_MS}ms`,
  "--hover-scale": WORK_HOVER_SCALE,
  "--hover-in-ms": `${WORK_HOVER_IN_MS}ms`,
  "--hover-out-ms": `${WORK_HOVER_OUT_MS}ms`,
} as CSSProperties;

/** The sidebar's Works list hovers "extras" for the Extras page: that lifts
 * the whole extras column. */
const EXTRAS_ID = "extras";

interface Tile {
  id: string;
  href: string;
  title: string;
  year: number | null;
  cover: string | null;
  video: string | null;
  /** width / height of the media, for a card shaped to it (the extras —
   * portrait posters show whole instead of cropped). null: the standard
   * 3:2 cover. */
  aspect: number | null;
  /** The cover's background before its media loads: the project's own
   * light tint. null: the default grey (extras). */
  tint: string | null;
}

const projectTile = (p: (typeof PROJECTS)[number]): Tile => ({
  id: p.slug,
  href: `/${p.slug}`,
  title: p.headline ?? p.title,
  year: p.year,
  cover: p.cover,
  // Plays over the cover once the card's on screen (AutoplayVideo).
  video: p.video ?? null,
  aspect: null,
  tint: p.tint,
});

// The case studies shown big (left column), in lib/projects.ts's authoring
// order. Which ones are small instead is the `small` flag on each project's
// seed there.
const BIG_TILES: Tile[] = PROJECTS.filter((p) => !p.small).map(projectTile);

// The right column, small: the smaller case studies first (SkinSprout,
// `small: true` in lib/projects.ts), then the teaser extra(s) — the ones
// flagged `teaser` in lib/extras.ts (just the Birthday website for now),
// each linking to its own spot on the Play page, no year, shaped to its
// media. The rest of the extras are on the Play page only.
const SMALL_TILES: Tile[] = [
  ...PROJECTS.filter((p) => p.small).map(projectTile),
  ...EXTRAS_PHOTOS.filter((photo) => photo.teaser).map((photo) => ({
    id: `extra-${photo.id}`,
    href: `/playground#extra-${photo.id}`,
    title: photo.caption,
    year: null,
    cover: photo.isVideo ? null : photo.src,
    video: photo.isVideo ? photo.src : null,
    aspect: photo.width / photo.height,
    tint: null,
  })),
];

/**
 * Which work-view layout:
 * - "equal": every case study the same size, two equal columns, in
 *   lib/projects.ts's order (= the sidebar's), then any teaser extras; "jump
 *   to jar" small in the bottom-right corner under them. (Current.)
 * - "split": the bigger case studies big on the left (2/3), the `small` ones
 *   and the teaser extras small on the right (1/3), "jump to jar" at the
 *   bottom of the right column. To go back to it: set this to "split", put
 *   `small: true` on the smaller projects (lib/projects.ts) and
 *   `teaser: true` on the extras to show (lib/extras.ts).
 */
const WORK_LAYOUT: "equal" | "split" = "equal";

/** false: no visible "What's inside?" (Amy, 2026-12-25); the cards start at
 * the top, level with the sidebar's star, and the heading stays for screen
 * readers. true brings it back above the cards. */
const SHOW_HEADING: boolean = false;

/** "equal": every card in one grid, in order. */
const EQUAL_TILES: Tile[] = [...PROJECTS.map(projectTile), ...SMALL_TILES.filter((t) => t.id.startsWith("extra-"))];

/** The cover's `sizes`, big and small cards. Shared by the cards and the
 * preload below, so the preload fetches the very file the card will ask for
 * (next/image serves a resized copy per width, not the original). */
const BIG_SIZES = "(max-width: 1071px) 100vw, 680px";
const SMALL_SIZES = "(max-width: 1071px) 50vw, 340px";

/** Every card's cover and video, so they can all be loaded before the
 * cards come in. */
const COVERS = EQUAL_TILES.map((t) => t.cover).filter((src): src is string => !!src);
const VIDEOS = EQUAL_TILES.map((t) => t.video).filter((src): src is string => !!src);
let coversLoading: Promise<unknown> | null = null;
/** Loads and decodes every card's cover, and fetches every card's video
 * into memory (videoPreload.ts), once per visit. Home calls this while the
 * jar is sitting idle, so by the time you scroll down they're ready and
 * the cards come in at once, their videos already playing rather than
 * showing the still cover first. Reduced motion: no videos play, so none
 * are fetched. */
export function preloadWorkCovers(): Promise<unknown> {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  coversLoading ??= Promise.all([
    ...COVERS.map((src) => {
      // The same srcset/sizes the card's <Image> gets, so the browser picks
      // (and caches) the same resized copy. Preloading the original file
      // instead was wasted: the cards then fetched their own copies the
      // moment they appeared (2026-11-20).
      const { props } = getImageProps({ src, alt: "", fill: true, sizes: BIG_SIZES });
      const img = new window.Image();
      if (props.sizes) img.sizes = props.sizes;
      if (props.srcSet) img.srcset = props.srcSet;
      img.src = props.src;
      return img.decode().catch(() => undefined);
    }),
    ...(reduced ? [] : VIDEOS.map(preloadVideo)),
  ]);
  return coversLoading;
}

/**
 * Work mode's stage (brief Part 2.4): "what's inside?", then two columns of
 * cards: the case studies big on the left (their videos play once on
 * screen), and the smaller ones (SkinSprout) small on the right, above a
 * teaser extra (the Birthday website) shaped to its media (the rest of the
 * extras are on the Play page). It scrolls inside the stage; at the bottom,
 * a thin black footer strip has the credit and the links; "jump to jar"
 * sits at the bottom of the right column.
 *
 * Arriving, the cards all come in together, once their covers have loaded
 * (or after GRID_COVER_WAIT_MS at most), so none pops in on its own. Leaving (back to jar), the whole view
 * slides up and fades out at once — Home/index.tsx waits for that before
 * showing the jar.
 */
export default function WorkGrid({
  focusedId = null,
  onJumpToJar,
  stacked = false,
}: {
  focusedId?: string | null;
  /** Phones: part of the page under the sidebar, not a view that swaps in
   * for the jar. In the page's flow, and nothing animates in. */
  stacked?: boolean;
  /** "jump to jar" (bottom of the right column) was clicked. */
  onJumpToJar?: () => void;
}) {
  const reduced = useReducedMotion() ?? false;
  // A card hovered with the mouse, or a case study hovered in the sidebar:
  // that card's cover alone zooms out a little (zoomedOut); the others stay
  // as they are (2026-12-25, Amy: replaces the white wash). No lift here
  // (2026-11-26, Amy: lifting is only for the jar's items). "Extras" picks
  // the teaser extra(s).
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const pickedId = hoveredId ?? focusedId;
  const isolating =
    pickedId !== null && (pickedId === EXTRAS_ID || [...BIG_TILES, ...SMALL_TILES].some((t) => t.id === pickedId));
  const isPicked = (tile: Tile) =>
    isolating && (tile.id === pickedId || (pickedId === EXTRAS_ID && tile.id.startsWith("extra-")));


  // "jump to jar" draws on when it's on screen (the page scrolls on
  // desktop, the work view on a phone; the screen covers both).
  const viewRef = useRef<HTMLDivElement>(null);
  const jumpRef = useRef<HTMLDivElement>(null);
  const jumpInView = useInView(jumpRef, { amount: 0.6 });

  const zoom = useCaseZoom();

  // The cards wait for every cover to load (up to GRID_COVER_WAIT_MS), then
  // come in at once.
  const [coversReady, setCoversReady] = useState(false);
  useEffect(() => {
    let done = false;
    let raf = 0;
    // Covers in: wait for the page to draw smoothly again (the cards are
    // painted, invisibly, meanwhile), then they come in.
    const finish = () => {
      if (done) return;
      done = true;
      let last = performance.now();
      const t0 = last;
      let steady = 0;
      const tick = (now: number) => {
        steady = now - last < JAR_DROP_STEADY_FRAME_MS ? steady + 1 : 0;
        last = now;
        if (steady >= GRID_STEADY_FRAMES || now - t0 > GRID_STEADY_MAX_MS) setCoversReady(true);
        else raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const timer = window.setTimeout(finish, GRID_COVER_WAIT_MS);
    preloadWorkCovers().then(finish);
    return () => {
      done = true;
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, []);

  // The cards' videos start once the cards have come in (their posters show
  // until then), so starting the video decoders doesn't stall the rise.
  const [tilesIn, setTilesIn] = useState(stacked);

  // The footer is far below the cards, so it's built just after they've
  // come in, at the next quiet moment, not as the work view mounts: building
  // it then (its carousel holds every jar item) was a big share of the
  // stutter as the work arrived (2026-11-26). A placeholder holds its place
  // until then.
  const [footerReady, setFooterReady] = useState(false);
  useEffect(() => {
    if (!coversReady) return;
    const run = () => setFooterReady(true);
    const idle = typeof window.requestIdleCallback === "function";
    const id: number = idle ? window.requestIdleCallback(run, { timeout: 400 }) : window.setTimeout(run, 200);
    return () => (idle ? window.cancelIdleCallback(id) : window.clearTimeout(id));
  }, [coversReady]);


  const variants = useMemo<{ view: Variants; tile: Variants }>(
    () => ({
      view: {
        shown: { opacity: 1, y: 0 },
        gone: reduced
          ? { opacity: 0, transition: { duration: 0 } }
          : {
              opacity: 0,
              y: -WORK_EXIT_RISE_PX,
              transition: slowTransition({ duration: WORK_EXIT_S, ease: EASE_IN }),
            },
      },
      tile: {
        // Not quite 0: a fully transparent card isn't painted, so it would be
        // painted on the rise's first frames instead of while it waits.
        hidden: reduced
          ? { opacity: 0 }
          : { opacity: GRID_TILE_WAIT_OPACITY, y: GRID_TILE_RISE_PX, scale: GRID_TILE_SCALE },
        shown: () => ({
          opacity: 1,
          y: 0,
          scale: 1,
          transition: reduced
            ? { duration: 0 }
            : slowTransition({ duration: GRID_TILE_S, ease: EASE_OUT }),
        }),
      },
    }),
    [reduced],
  );

  function card(tile: Tile, small: boolean) {
    const zoomedOut = isPicked(tile);
    return (
      <motion.li
        key={tile.id}
        className={styles.tileItem}

        variants={variants.tile}
        initial={stacked ? false : "hidden"}
        animate={stacked || coversReady ? "shown" : "hidden"}
        onAnimationComplete={(def) => {
          if (def === "shown") setTilesIn(true);
        }}
      >
        <Link
          href={tile.href}
          data-work-card={tile.id}
          // Fetch the case study on hover, so the zoom lands without a wait.
          onPointerEnter={(e) => {
            if (!tile.id.startsWith("extra-")) zoom?.prefetch(tile.href);
            if (e.pointerType === "mouse") setHoveredId(tile.id);
          }}
          // Also on move: the cards can arrive under a pointer that's
          // already there (no enter).
          onPointerMove={(e) => {
            if (e.pointerType === "mouse" && hoveredId !== tile.id) setHoveredId(tile.id);
          }}
          onPointerLeave={() => setHoveredId((id) => (id === tile.id ? null : id))}
          // A case study zooms in from its cover (components/ui/CaseZoom);
          // extras (to the Play page) just navigate.
          onClick={(e) => {
            const cover = e.currentTarget.querySelector<HTMLElement>(`.${styles.cover}`);
            if (!zoom || !cover || tile.id.startsWith("extra-") || !tile.cover) return;
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            if (zoom.start({ href: tile.href, slug: tile.id, from: cover, src: tile.cover })) e.preventDefault();
          }}
          className={`${styles.tile} ${small ? styles.small : ""} ${zoomedOut ? styles.zoomedOut : ""}`}
          style={LIFT_VARS}
        >
          <span
            className={styles.cover}
            style={{
              ...(tile.aspect ? { aspectRatio: tile.aspect } : null),
              ...(tile.tint ? { background: tile.tint } : null),
            }}
          >
            {/* Loads in softly: a pulsing grey, then a fade (no blur here,
             * see MediaFade's `blur`). */}
            <MediaFade blur={false}>
            {tile.cover && tile.video ? (
              <AutoplayVideo
                src={tile.video}
                poster={tile.cover}
                sizes={small ? SMALL_SIZES : BIG_SIZES}
                hold={!tilesIn}
              />
            ) : tile.cover ? (
              <Image
                src={tile.cover}
                alt=""
                fill
                sizes={small ? SMALL_SIZES : BIG_SIZES}
                className={styles.media}
              />
            ) : tile.video ? (
              <video
                className={styles.media}
                src={tile.video}
                muted
                loop
                playsInline
                autoPlay={!reduced}
                preload="metadata"
                aria-hidden="true"
              />
            ) : null}
            </MediaFade>
          </span>
          <span className={styles.caption}>
            <span className={styles.title}>{tile.title}</span>
            {/* Name and year side by side, no dot (Amy, 2026-12-03). */}
            {tile.year !== null && <span className={styles.year}>{tile.year}</span>}
          </span>
        </Link>
      </motion.li>
    );
  }

  return (
    // data-work-view: while it's here, the desktop home page scrolls as one
    // (Home.module.css).
    <motion.div
      ref={viewRef}
      className={`${styles.work} ${stacked ? styles.stacked : ""}`}
      variants={variants.view}
      initial="shown"
      animate="shown"
      exit="gone"
      data-work-view
    >
      <div>
        {/* Drops in from above with a little overshoot, as the jar leaves
         * (brief Part 2.4: the camera panning down into the jar). */}
        <motion.h2
          className={SHOW_HEADING ? styles.heading : styles.headingHidden}
          initial={stacked ? false : reduced ? { opacity: 0 } : { opacity: 0, y: -HEADING_DROP_PX }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduced ? { duration: 0.2 } : slowTransition({ duration: HEADING_DROP_S, ease: EASE_OVERSHOOT })}
        >
          {copy.heading}
        </motion.h2>

        {WORK_LAYOUT === "equal" ? (
          // Two equal columns, every case study the same size; "jump to jar"
          // tucked into the bottom-right corner under them, just above the
          // footer. It draws on once it scrolls into view.
          <>
            <ul className={styles.equalGrid}>{EQUAL_TILES.map((tile) => card(tile, false))}</ul>
          </>
        ) : (
          // Two columns: the bigger case studies on the left (2/3), the smaller
          // ones and the teaser extra(s) small on the right (1/3), each stacked.
          <div className={styles.columns}>
            <ul className={styles.bigList}>{BIG_TILES.map((tile) => card(tile, false))}</ul>
            {/* The rest of the extras are on the Play page. */}
            <div className={styles.smallColumn}>
              <ul className={styles.smallList}>{SMALL_TILES.map((tile) => card(tile, true))}</ul>
              {/* The way back to the jar, in the column's empty space at the
               * bottom. It draws on once it scrolls into view. */}
              <div ref={jumpRef} className={styles.jump}>
                <ScrollHint
                  shown={jumpInView}
                  onActivate={() => onJumpToJar?.()}
                  label={content.en.sidebar.modes.jumpToJar}
                  ariaLabel={content.en.sidebar.modes.toJarLabel}
                  up
                  className={styles.jumpToJar}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* The end of the list: the footer, scrolling up into view after the
       * cards. */}
      {footerReady ? (
        <FooterStrip className={styles.footerPlace} minimal={stacked} onBackToTop={() => onJumpToJar?.()} />
      ) : (
        <div className={styles.footerPlace} style={{ height: "50dvh", background: "#000" }} aria-hidden="true" />
      )}
    </motion.div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import Matter from "matter-js";
import { JAR_INTERIOR_POINTS, JAR_WALL_THICKNESS, computeJarWallRects, createJarWallBodies, type JarWallRect } from "./jar-shape";
import { computeAlphaBBox, dilateAlphaMask, type AlphaBBox } from "./alpha-bbox";
import { getOutlineMask } from "@/lib/outline";
import { PLACEMENT_ORDER, LAYER_ORDER, TARGET_X_FRACTION } from "./jar-layout";
import type { JarItemDef } from "./items.manifest";
import { JAR_PHYSICS_DELAY_MS } from "./motion-timing";
import { JAR_BOUNCE_CLINK_WINDOW_MS, JAR_BOUNCE_CLINKS, JAR_CLINK_LEAD_MS, JAR_CLINK_RING_MS } from "@/lib/motion";

const { Engine, Bodies, Body, Composite, Constraint, Events, Query, Sleeping } = Matter;

/** Container width the reference viewport assumes. Every px constant below
 * is multiplied by (actual container width / this). Uncapped, so the jar
 * keeps growing on screens wider than the reference. */
const REFERENCE_WIDTH = 480;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** Coalesces a burst of ResizeObserver callbacks into one rebuild. */
const RESIZE_DEBOUNCE_MS = 150;

/** Fixed physics timestep. A variable delta would make the sim
 * non-deterministic — the same load could settle into a different pile from
 * frame timing jitter alone. */
const STEP_MS = 1000 / 60;
/** The live loop's own cap. The fall is precomputed (deterministic) and
 * replayed, so the live loop only ever handles drags, rustle and jostle —
 * where dropping a little sim time after a slow frame is invisible, but
 * catching up hundreds of steps in one frame makes that frame (and the next)
 * long, which is exactly the stutter you'd see while the jar moves. */
const LIVE_MAX_STEPS_PER_FRAME = 4;
/** The replay's cap. It's a recording, so after a slow frame it's better to
 * run a touch behind than to skip ahead — skipping showed as items jumping
 * hundreds of px in one frame when the jar's setup delayed the first frames
 * (e.g. right after it lands coming back from work mode). */
const REPLAY_MAX_STEPS_PER_FRAME = 4;

const RUSTLE_RADIUS = 80;
const RUSTLE_FORCE = 0.0009;
/** The pointer-velocity term: a fast mouse swipe imparts a little of its
 * own motion into nearby items, on top of the plain proximity push above —
 * makes a quick swipe read as a swat rather than every rustle feeling the
 * same regardless of how fast the cursor is moving. */
const RUSTLE_FOLLOW = 0.00004;
/** Caps a single tick's cursor delta so a sudden pointer teleport (cursor
 * re-entering the stage far from where it left) can't be read as an
 * enormous instantaneous swipe. */
const MAX_POINTER_SPEED = 25;

/** Safety net in px/step (scaled). A body pinched between two wall segments
 * can pick up an enormous solver-correction velocity in one step and rocket
 * out of the jar. Set above ordinary fall speed so it never limits that. */
const MAX_BODY_SPEED = 24;
/** How opaque (0-255) a pixel must be to be grabbable: ~10%, so faint
 * halos and soft shadows around an item don't count. Stricter than
 * ALPHA_THRESHOLD, which sizes the physics shapes (and so the pile) and
 * stays as it is. */
const CLICK_ALPHA_THRESHOLD = 26;
/** Below this much movement since the last frame (px / rad), an item's
 * transform isn't rewritten — a settled pile costs nothing per frame. */
const POSE_EPSILON_PX = 0.01;
const POSE_EPSILON_RAD = 0.0001;

/** Caps angular velocity in rad/step. Not scaled by container size, since
 * rotation rate is unitless. frictionAir bleeds off spin over time but does
 * not stop one frame's solver impulse from being huge. */
const MAX_ANGULAR = 0.35;

/** How far above the viewport top a respawned item reappears, px at
 * REFERENCE_WIDTH. Same for every item, unlike spawnYById's load-in
 * stagger, so respawns don't take wildly different times. */
const RESPAWN_LEAD_PX = 24;

/** Nudges a still-pinned body back toward its lane each tick. GAIN is the
 * proportional term, SPEED caps the result (px/step at REFERENCE_WIDTH) so a
 * far-drifted body isn't flung back in one tick. GAIN is deliberately weak
 * enough to lose a tug-of-war with the collision solver.
 *
 * SMOOTHING low-pass-filters our own outgoing command against what we
 * commanded last tick, which stops two overlapping pinned lanes from
 * shaking: pure proportional control meets each neighbour shove with a
 * full-strength snap back, forever.
 *
 * Filter our own command, never the body's post-solver velocity. This is a
 * per-tick setVelocity, not a force, so feeding the adversarial solver's
 * output back in can flip sign tick to tick and amplify the shake. */
const PIN_CORRECT_GAIN = 0.3;
const PIN_CORRECT_SPEED = 10;
const PIN_CORRECT_SMOOTHING = 0.18;

/** Overrides Matter's default sleep threshold (0.08), which is too strict
 * here: resting chamfered rectangles never reach a perfectly static
 * contact, and the solver's sub-pixel corrections keep resetting the
 * 60-tick sleep counter, so bodies creep indefinitely.
 *
 * Units are speed² + angularSpeed². A real fall or tumble is in the tens to
 * hundreds (MAX_BODY_SPEED alone contributes 24² = 576), settle-jitter is
 * around 1–2, so there is a wide safe band between them. */
const SETTLE_MOTION_THRESHOLD = 16;

/** An item's alpha-bbox longest edge renders at BASE_SIZE * sizeScale, at
 * REFERENCE_WIDTH. Stacks with the 0.8x entity scale on .jarWrapper
 * (Hero.module.css): that shrinks jar art and items together, this shrinks
 * items relative to the jar art. */
const BASE_SIZE = 160;

/** Collision hitbox as a fraction of the rendered size. Lower lets items
 * overlap more heavily before their bodies touch. Global, not per-item —
 * per-item character lives in density/friction/restitution/frictionAir.
 *
 * Tuning: lower if the pile starts bouncing (landing items shoving settled
 * neighbours), raise toward ~0.7 if items overlap so much they look buried.
 * Individual sizeScale values are usually the better lever for burial. */
const BODY_SCALE = 0.54;

/** Warn (once per item) when a source file carries more than this much
 * untrimmed transparent padding, so it can be cropped at source. */
const PADDING_WARNING_THRESHOLD = 0.15;

/** Fallback if --outline-thickness (lib/tokens.css) can't be read. Keep
 * numerically equal to tokens.css's default so it is never visible. */
const FALLBACK_OUTLINE_THICKNESS_PX = 4;

/** Ring sample count for getOutlineMask (lib/outline.ts). A heavily
 * scaled-down item gets a large dilation radius, and a larger radius needs
 * denser sampling to avoid visible facets at thin protrusions like ballet's
 * straps or kitty-mirror's handle. */
const OUTLINE_SAMPLES = 24;

/** Reads --outline-thickness (lib/tokens.css) off :root, in px. Single
 * source of truth for both border techniques: 'box' items read it live via
 * CSS, 'blob' items use this to size the dilation radius baked into their
 * generated ring. */
function getOutlineThicknessPx(): number {
  if (typeof window === "undefined") return FALLBACK_OUTLINE_THICKNESS_PX;
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--outline-thickness").trim();
  const parsed = parseFloat(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : FALLBACK_OUTLINE_THICKNESS_PX;
}

/** Vertical gap between consecutive items' spawn positions, px at
 * REFERENCE_WIDTH. Guaranteeing a gap avoids handing Matter
 * already-interpenetrating bodies on frame 1, which can launch them clean
 * through the walls. */
const SPAWN_GAP = 30;
/** How far above the frame the first item's spawn cursor starts, same units
 * as SPAWN_GAP. Comparable to the stage's own height, so the spawn point
 * sits at or above .columns's overflow:clip boundary and items genuinely
 * fall in from off-screen rather than popping into view. */
const SPAWN_LEAD = 480;

interface RenderInfo {
  /** The div's size — i.e. the alpha bbox at display scale. This IS the
   * item's visible/collision footprint; the body is centred on it. */
  divW: number;
  divH: number;
  /** The full (padded) source image's size at the same display scale. */
  imgW: number;
  imgH: number;
  /** Where to position that full image inside the div so the alpha bbox
   * — not the file's own centre — lines up with the div's bounds. */
  imgLeft: number;
  imgTop: number;
  /** Geometry for the 'blob' border ring, in the same div-relative space as
   * imgLeft/imgTop: the alpha bbox plus the item's dilation radius on every
   * side. Left at 0 for 'box' items, which border via box-shadow. */
  ringLeft: number;
  ringTop: number;
  ringWidth: number;
  ringHeight: number;
}

interface PhysicsItem {
  id: string;
  body: Matter.Body;
  halfWidth: number;
  halfHeight: number;
}

/**
 * Dilation radius, in native source pixels, for a 'blob' item's outline
 * ring. Defined so that at any container scale s, ringPad collapses to
 * outlineThicknessPx * s, i.e. every item's ring reads the same thickness
 * on screen however small its bbox is relative to BASE_SIZE.
 *
 * Must be derived from the alpha bbox, never naturalWidth/Height — sizing
 * off the raw file would reintroduce the padding bug alpha-bbox sizing
 * exists to solve. computeRenderInfo reuses this exact value rather than
 * recomputing, so the ring raster and its displayed geometry cannot drift.
 */
function computeDilationRadius(item: JarItemDef, bbox: AlphaBBox, outlineThicknessPx: number): number {
  const bboxLongest = Math.max(bbox.bboxW, bbox.bboxH);
  if (bboxLongest <= 0) return outlineThicknessPx; // degenerate (fully transparent) file — arbitrary but harmless
  const itemDisplayScale = (BASE_SIZE * item.sizeScale) / bboxLongest;
  return outlineThicknessPx / itemDisplayScale;
}

interface BBoxPreloadResult {
  bbox: AlphaBBox;
  /** Kept so the deferred outline-mask pass can reuse this already-decoded
   * element instead of loading the same src twice. */
  img: HTMLImageElement;
}

/** preloadBBox results for the rest of the visit, keyed by src + crop. The
 * jar remounts every time it comes back from work mode, and re-decoding
 * and re-scanning every item's pixels each time was the slowest part of
 * that (hundreds of ms on the main thread) — the result never changes. */
const bboxCache = new Map<string, Promise<BBoxPreloadResult>>();

/** Decode plus alpha bbox only — no canvas dilation, no encoding. This is
 * the only preload work the fall itself has to wait on, since the bbox
 * drives every item's sizing and physics geometry. Ring rasters are
 * generated later; see the call site. Cached (bboxCache). */
function preloadBBox(item: JarItemDef): Promise<BBoxPreloadResult> {
  const key = `${item.src}|${item.cropRegion ? JSON.stringify(item.cropRegion) : ""}`;
  const cached = bboxCache.get(key);
  if (cached) return cached;
  const loading = loadBBox(item);
  bboxCache.set(key, loading);
  // A failed load shouldn't stick: let the next mount try again.
  loading.catch(() => bboxCache.delete(key));
  return loading;
}

/** One body's pose at one tick of the precomputed fall, plus whether it had
 * entered the jar yet (released from its lane pin) — so the live engine can
 * pick up from any tick of the replay, not just the end (see the handoff in
 * skipReplayOnInteraction). */
interface ReplayFrame {
  x: number;
  y: number;
  angle: number;
  entered: boolean;
}

/** Precomputed falls (setup's history), for the rest of the visit, keyed by
 * the jar's size and on-screen position — see the deterministic-settle
 * block for why the same key always gives the same recording. */
const fallCache = new Map<string, ReplayFrame[][]>();
/** An item's first contact with the jar's glass (floor or wall) during the
 * fall: the step it happened on (= replay frame index) and how hard, 0-1.
 * Recorded while the fall is precomputed, cached with it (same key), and
 * replayed as onImpact calls on the matching frames. */
interface GlassImpact {
  tick: number;
  strength: number;
}
const impactCache = new Map<string, GlassImpact[]>();
/** A frame-to-frame move below this (px/step at REFERENCE_WIDTH) is a
 * settling jiggle, not a fall: the pile counts as settled once every item
 * moves less. */
const SETTLE_MOVE_PX = 1.5;
/** Glass contacts gentler than this (0-1) are micro-touches: no clink. */
const MIN_CLINK_STRENGTH = 0.08;
/** The clink for an item that was dropped out of the jar and falls back in
 * (the respawn): never quieter than this (0-1), so it's always heard. */
const RESPAWN_CLINK_MIN_STRENGTH = 0.35;

/** Dilated click masks (setup's clickMasks), for the rest of the visit,
 * keyed by src + crop + dilation radius. Dilating a full-resolution mask is
 * the most expensive synchronous step of setup — seconds on a throttled
 * CPU — and it ran again every time the jar remounted. */
const clickMaskCache = new Map<string, { mask: Uint8Array; width: number; height: number; padR: number }>();

function loadBBox(item: JarItemDef): Promise<BBoxPreloadResult> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.src = item.src;
    // decode() decodes the image off the main thread; drawing a loaded but
    // undecoded image to the canvas would decode it on the main thread,
    // inside the scan, which made the scan a long stall.
    img
      .decode()
      .then(() => {
        try {
          resolve({ bbox: computeAlphaBBox(img, item.cropRegion), img });
        } catch (err) {
          reject(err instanceof Error ? err : new Error(String(err)));
        }
      })
      .catch(() => reject(new Error(`Failed to load ${item.src}`)));
  });
}

/** Safety valve, not the normal release path — landedIds/collisionStart
 * below releases a column pin on first contact with the floor or a landed
 * item. This only exists so a body can't stay pinned forever if a collision
 * is somehow missed, so it sits close to the floor and normally never
 * fires. Releasing much higher lets items graze each other on the way down
 * and drift toward centre before touching down. */
const PIN_RELEASE_Y_FRACTION = 0.92;
/** A pinned item inside the mouth that has barely moved down (under
 * PIN_STALL_SPEED px/step at REFERENCE_WIDTH) for PIN_STALL_TICKS steps in a
 * row is let go of its lane. The pin pushes it sideways towards its lane, so
 * one that comes to rest touching the glass (a dropped-out shoe falling back
 * in, tilted) was pressed into the wall and held up by friction, hanging
 * there for good (2026-12-09). Let go, it slides down off the wall. */
const PIN_STALL_SPEED = 0.3;
const PIN_STALL_TICKS = 20;
/** An item dropped out of the jar falls back in down its own lane pulled
 * towards the middle: RETURN_LANE_PULL of the way from its lane to the
 * jar's centre line (Amy, 2026-12-09: near the edge they caught on the
 * glass). The load-in's fall keeps the lanes as they are. */
const RETURN_LANE_PULL = 0.6;

/** jostle()'s kick at strength 1, px/step at REFERENCE_WIDTH: every body
 * gets JOSTLE_UP (±30%) upward and up to JOSTLE_SIDE either way, plus up to
 * JOSTLE_SPIN rad/step of spin unless its rotation is locked. Enough for the pile to
 * lift, knock together and resettle — still clamped by the per-tick
 * containment, so nothing leaves the jar. */
const JOSTLE_UP = 9;
const JOSTLE_SIDE = 2.5;
const JOSTLE_SPIN = 0.12;

/** Settling after an item leaves (live physics only — the load-in fall is
 * the precomputed recording and never sees this). A resting item is asleep,
 * and Matter never wakes a sleeper just because what it rests on went away,
 * so the pile used to hang in mid-air around the gap. Now, when a moving
 * item separates from a sleeping one, the sleeper wakes and gravity takes
 * it; if that drops it off its own neighbours, they wake too, so the pile
 * tumbles down into the gap as a chain. Separations slower than this
 * (px/step, at REFERENCE_WIDTH) are resting jitter and don't count. */
const SUPPORT_LOSS_WAKE_SPEED = 0.6;
/** A tumble is heard as at most this many soft clinks against the glass,
 * within this window after the last wake. */
const TUMBLE_CLINKS = 2;
const TUMBLE_CLINK_WINDOW_MS = 900;

export interface JarPhysicsOptions {
  /** false holds everything — measuring, spawning, the fall — until it
   * turns true (e.g. until the jar has landed after dropping in). Default
   * true. Setup measures the container's on-screen position, so it mustn't
   * run while the jar is mid-move under a transform. */
  start?: boolean;
  /** false skips generating the blob items' outline-ring rasters — canvas
   * work plus a PNG encode per item, the costliest thing the live loop does
   * — for a jar that never shows a ring (nothing ever `bordered`). Default
   * true. */
  outlines?: boolean;
  /** How long after setup starts before the fall shows, ms. Default
   * JAR_PHYSICS_DELAY_MS (waits out the hero's fade-in); 0 for a jar that's
   * already fully visible, like home's after it lands. */
  entranceDelayMs?: number;
  /** How far above the jar the first item spawns, px at REFERENCE_WIDTH.
   * Default SPAWN_LEAD; 0 spawns it just off the top of the window, so the
   * items arrive straight away. */
  spawnLead?: number;
  /** Gap between consecutive items' spawn points, px at REFERENCE_WIDTH —
   * smaller brings them in closer together. Default SPAWN_GAP. */
  spawnGap?: number;
  /** Downward speed the items spawn with, px/step at REFERENCE_WIDTH — as
   * if dropped from higher up, without the wait. Default 0. */
  spawnSpeed?: number;
  /** Called when an item hits the jar's glass, with how hard (0-1): each
   * item's first contact during the fall (on the replay's matching frame),
   * and the first few contacts after a jostle (the items bouncing as the
   * jar is lowered away). Nothing else — dragging or settling — calls it.
   * For the clink sound. */
  onImpact?: (strength: number) => void;
  /** The pile has settled (the fall's replay reached the point where nothing
   * moves more than a jiggle): no more clinks until the next fall or jostle,
   * and any still ringing should stop. */
  onImpactsEnd?: () => void;
  /** Start the fall's replay at the first frame where an item is in the
   * window, skipping the stretch where they're all still falling above it:
   * the same fall (and so the same settled pile) as from the default spawn
   * heights, with the items arriving straight away. Default false. */
  skipOffscreenFall?: boolean;
  /** true: only get ready — decode the items and precompute the fall into
   * the caches (bboxCache, fallCache) — then stop, without showing anything
   * or starting the replay, and call onWarm. A later run (start toggled off
   * and on, warmOnly false) at the same geometry then starts the fall at
   * once. For a load-in that should do the slow first-time work before the
   * jar is shown. Default false. */
  warmOnly?: boolean;
  /** Called when a warmOnly run has finished. */
  onWarm?: () => void;
  /** A fixed run of clinks for the fall instead of the recorded glass
   * contacts: started the moment the first item visibly hits the glass,
   * each at its own time (ms after that) and strength, so it sounds the
   * same every time. onImpactsEnd follows once the last has rung out
   * (JAR_CLINK_RING_MS). Default: none (the recorded contacts). */
  clinkPattern?: readonly { atMs: number; strength: number }[];
  /** An item dragged out beside the jar stays inside the window's left and
   * right edges as it falls (it can't drift off the side), so it's seen
   * all the way down until it leaves the bottom and respawns. Default
   * false. */
  keepInWindow?: boolean;
}

export function useJarPhysics(
  containerRef: RefObject<HTMLDivElement | null>,
  items: JarItemDef[],
  // Wraps the hero's title/tagline (see Hero/index.tsx) — its descendant
  // text elements become static solid bodies a dragged-out item can land
  // and rest on (see buildTextPlatformBodies below). Optional: without it,
  // a dragged item just falls straight past that column.
  textPlatformsRef?: RefObject<HTMLDivElement | null>,
  {
    start = true,
    outlines = true,
    entranceDelayMs = JAR_PHYSICS_DELAY_MS,
    spawnLead = SPAWN_LEAD,
    spawnGap = SPAWN_GAP,
    spawnSpeed = 0,
    onImpact,
    onImpactsEnd,
    skipOffscreenFall = false,
    warmOnly = false,
    onWarm,
    clinkPattern,
    keepInWindow = false,
  }: JarPhysicsOptions = {},
) {
  const [ready, setReady] = useState(false);
  // Read from inside setup's closures, which outlive any one render.
  const onImpactRef = useRef(onImpact);
  const onImpactsEndRef = useRef(onImpactsEnd);
  const onWarmRef = useRef(onWarm);
  useEffect(() => {
    onImpactRef.current = onImpact;
    onImpactsEndRef.current = onImpactsEnd;
    onWarmRef.current = onWarm;
  });
  // Set by setup once the world exists; a no-op before that (and after
  // cleanup).
  const jostleRef = useRef<(strength: number) => void>(() => {});
  const [renderInfo, setRenderInfo] = useState<Record<string, RenderInfo>>({});
  // Set once after the initial preload pass and never touched again (not
  // even by rebuildForResize) — a ring's raster is resolution-independent
  // of the container's own scale; only its display geometry (ringLeft/Top/
  // Width/Height, inside renderInfo) needs recomputing on resize.
  const [outlineMasks, setOutlineMasks] = useState<Record<string, string | null>>({});
  const [debugWalls, setDebugWalls] = useState<JarWallRect[]>([]);
  const [debugPhysicsEnabled, setDebugPhysicsEnabled] = useState(false);

  const itemElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const refCallbacksRef = useRef<Map<string, (el: HTMLDivElement | null) => void>>(new Map());
  const zIndexRef = useRef<Map<string, number>>(new Map());
  const maxZRef = useRef(0);

  useEffect(() => {
    // Reading location.search must happen post-mount (SSR has no URL to
    // read), so this genuinely can't be derived during render.
    const debug = new URLSearchParams(window.location.search).get("debug");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDebugPhysicsEnabled(debug === "physics");
  }, []);

  // Stable per-id ref callbacks so JarStage can pass `ref={registerItemEl(id)}`
  // without recreating a new function (and re-triggering the ref) every render.
  const registerItemEl = useMemo(() => {
    return (id: string) => {
      let cb = refCallbacksRef.current.get(id);
      if (!cb) {
        cb = (el) => {
          if (el) {
            itemElsRef.current.set(id, el);
            // The div doesn't exist yet when LAYER_ORDER's z-index stack is
            // first computed in setup() (that runs before `ready` flips true
            // and JarItem divs mount) — apply it here, the moment each div
            // actually attaches, instead of relying on a stale itemElsRef
            // lookup that always missed.
            const z = zIndexRef.current.get(id);
            if (z !== undefined) el.style.zIndex = String(z);
          } else {
            itemElsRef.current.delete(id);
          }
        };
        refCallbacksRef.current.set(id, cb);
      }
      return cb;
    };
  }, []);

  const bringToFront = useMemo(() => {
    return (id: string) => {
      maxZRef.current += 1;
      zIndexRef.current.set(id, maxZRef.current);
      const el = itemElsRef.current.get(id);
      if (el) el.style.zIndex = String(maxZRef.current);
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !start) return;

    let cancelled = false;
    const cleanupFns: Array<() => void> = [];

    async function setup() {
      if (!container) return;

      // Matches the moment the hero's CSS load-in begins, since both are
      // driven by the same mount. Used for the entrance delay below.
      const setupStartTime = performance.now();

      // ?debug=perf logs and asserts that the live rAF loop's running state
      // agrees with "should it be running" (in viewport and tab visible).
      const debugPerf = new URLSearchParams(window.location.search).get("debug") === "perf";

      // Only the bbox decode blocks the fall, since the bbox drives sizing
      // and physics geometry. Ring generation is real canvas work (24
      // drawImage calls plus composites plus a PNG encode per 'blob' item)
      // and used to block here too, which was most of the delay before
      // items started falling. It's deferred below.
      const outlineThicknessPx = getOutlineThicknessPx();
      const preloadStart = performance.now();
      const preloadEntries = await Promise.all(items.map(async (item) => [item.id, await preloadBBox(item)] as const));
      if (debugPerf) console.log(`[jar][debug=perf] preload (decode + alpha bbox): ${(performance.now() - preloadStart).toFixed(1)}ms`);
      const setupAfterPreload = performance.now();
      if (cancelled) return;
      const bboxes = Object.fromEntries(
        preloadEntries.map(([id, r]) => [id, r.bbox]),
      ) as Record<string, AlphaBBox>;
      const imgsById = new Map(preloadEntries.map(([id, r]) => [id, r.img]));
      // Pure arithmetic, not canvas work, so ring geometry is correct from
      // the first render even though the raster arrives later.
      const dilationRadii = Object.fromEntries(
        items.map((item) => [
          item.id,
          item.shape === "blob" ? computeDilationRadius(item, bboxes[item.id], outlineThicknessPx) : null,
        ]),
      ) as Record<string, number | null>;
      // Grown by the same radius as the drawn ring, so the clickable area
      // reaches exactly as far as the ring you can see. 'box' items have no
      // ring, so they keep the tight mask.
      //
      // The array itself has to grow by `radius` on every side rather than
      // dilating in place: the ring reaches beyond the tight bbox, and a
      // same-size dilation would clip it right where it starts.
      // No ring is ever drawn when outlines are off (home's jar), so there
      // the clickable area is just the item's own visible pixels.
      const clickMasks = Object.fromEntries(
        items.map((item) => {
          const bbox = bboxes[item.id];
          const radius = outlines ? Math.round(dilationRadii[item.id] ?? 0) : 0;
          if (radius <= 0) {
            return [item.id, { mask: bbox.alphaMask, width: bbox.bboxW, height: bbox.bboxH, padR: 0 }];
          }
          const cacheKey = `${item.src}|${item.cropRegion ? JSON.stringify(item.cropRegion) : ""}|${radius}`;
          const cachedMask = clickMaskCache.get(cacheKey);
          if (cachedMask) return [item.id, cachedMask];
          const paddedW = bbox.bboxW + radius * 2;
          const paddedH = bbox.bboxH + radius * 2;
          const padded = new Uint8Array(paddedW * paddedH);
          for (let y = 0; y < bbox.bboxH; y++) {
            const srcOffset = y * bbox.bboxW;
            const dstOffset = (y + radius) * paddedW + radius;
            padded.set(bbox.alphaMask.subarray(srcOffset, srcOffset + bbox.bboxW), dstOffset);
          }
          const mask = dilateAlphaMask(padded, paddedW, paddedH, radius);
          const clickMask = { mask, width: paddedW, height: paddedH, padR: radius };
          clickMaskCache.set(cacheKey, clickMask);
          return [item.id, clickMask];
        }),
      ) as Record<string, { mask: Uint8Array; width: number; height: number; padR: number }>;

      for (const item of items) {
        const b = bboxes[item.id];
        // Measured against the region actually scanned, not the whole file:
        // a cropRegion item's bbox is deliberately restricted, so comparing
        // it to full file area counts the excluded artwork as padding and
        // warns however tightly the file is cropped.
        const region = item.cropRegion;
        const scannedArea = region
          ? (region.right - region.left) * b.naturalWidth * ((region.bottom - region.top) * b.naturalHeight)
          : b.naturalWidth * b.naturalHeight;
        const bboxArea = b.bboxW * b.bboxH;
        if (scannedArea > 0 && bboxArea < scannedArea * (1 - PADDING_WARNING_THRESHOLD)) {
          const pct = Math.round((1 - bboxArea / scannedArea) * 100);
          const filename = item.src.split("/").pop() ?? item.id;
          const against = region
            ? `its cropRegion (file ${b.naturalWidth}×${b.naturalHeight})`
            : `file ${b.naturalWidth}×${b.naturalHeight}`;
          console.warn(
            `[jar] ${filename} has ~${pct}% untrimmed transparent padding ` +
              `(alpha bbox ${b.bboxW}×${b.bboxH} vs ${against}) — consider trimming at source.`,
          );
        }
      }

      const reducedMotion = window.matchMedia(REDUCED_MOTION).matches;

      // Module-level field on Sleeping, not per-engine, so setting it once
      // is enough. The cast is intentional: _motionSleepThreshold is
      // internal and undeclared in @types/matter-js.
      (Sleeping as unknown as { _motionSleepThreshold: number })._motionSleepThreshold = SETTLE_MOTION_THRESHOLD;

      const engine = Engine.create({
        enableSleeping: true,
        gravity: { x: 0, y: 2.6 },
        // Above Matter's 6/4 defaults: this gravity and speed cap let a body
        // cross enough distance per step to tunnel through walls without
        // extra solver iterations.
        positionIterations: 10,
        velocityIterations: 8,
      });
      const world = engine.world;

      // z-index comes entirely from LAYER_ORDER (back to front) — fully
      // independent of physics and of PLACEMENT_ORDER.
      LAYER_ORDER.forEach((id, i) => zIndexRef.current.set(id, i + 1));
      maxZRef.current = LAYER_ORDER.length;

      const itemsById = new Map(items.map((item) => [item.id, item]));
      const orderedIds = PLACEMENT_ORDER.filter((id) => itemsById.has(id));

      // --- mutable, resize-surviving state -----------------------------
      let width = 0;
      let height = 0;
      let scale = 1;
      /** Stage top relative to the viewport, real px. SPAWN_LEAD is in the
       * stage's local space, which floats with .columns's vertical centring,
       * so on a tall screen the spawn point would land inside the visible
       * area. Folding this in makes it track the real viewport top. */
      let containerTop = 0;
      /** Where a dragged-out item respawns, in the same frozen frame as
       * containerTop. Deliberately not recomputed per tick from live scroll
       * position: that made simply scrolling the page move the boundary, so
       * an item could respawn early depending on scroll alone. */
      let respawnY = 0;
      /** Stage left relative to the viewport, real px, frozen like
       * containerTop (keepInWindow's side bounds). */
      let containerLeft = 0;
      /** keepInWindow: items that fell off the bottom of the screen and are
       * dropping back into the jar, until they land. */
      const returningIds = new Set<string>();
      /** keepInWindow: an item is out of the jar, falling down the page or
       * back into the jar. The loop keeps running for it even once the jar
       * has scrolled out of view, so it never freezes or waits. */
      let itemFallingOut = false;
      let wallBodies: Matter.Body[] = [];
      let textPlatformBodies: Matter.Body[] = [];
      let pinReleaseYPx = 0;

      const physicsItems: PhysicsItem[] = [];
      // What is actually painted right now, kept in lockstep with every
      // el.style.transform write below. pickBodyAt hit-tests against this,
      // not body.position/angle, which can be a full tick (or, during
      // replay, the entire final pose) ahead of what the user sees. Falls
      // back to the body for anything not yet painted.
      const renderedPose = new Map<string, { x: number; y: number; angle: number }>();
      const bodyIdToItemId = new Map<number, string>();
      // True once an item's centre has crossed below the mouth line —
      // a one-way latch (see stepPhysics): once true, never re-pinned,
      // even if it later bounces back above that y for a moment.
      const hasEnteredJar = new Map<string, boolean>(items.map((item) => [item.id, false]));
      // Set when a still-pinned body first touches the floor or an
      // already-landed item. Gating pin release on contact rather than on a
      // fixed y line means an item free-falls straight down its lane for
      // the entire drop, instead of being handed to free physics while
      // still above the pile where anything it grazes can nudge it toward
      // centre.
      const landedIds = new Set<string>();
      // Previous tick's commanded pin-correction x-velocity, per item.
      // See PIN_CORRECT_SMOOTHING.
      const pinVxById = new Map<string, number>();
      // Steps in a row each pinned item has been stalled (PIN_STALL_*).
      const pinStallTicks = new Map<string, number>();
      // Items falling back in after being dropped out: they take the lane
      // nearer the middle (RETURN_LANE_PULL) until they land.
      const returnLaneIds = new Set<string>();
      const laneX = (id: string) => {
        const lane = TARGET_X_FRACTION[id] ?? 0.5;
        return (returnLaneIds.has(id) ? lane + (0.5 - lane) * RETURN_LANE_PULL : lane) * width;
      };
      // Ids teleported by the out-of-bounds respawn this tick — rafTick uses
      // this to skip interpolating across the jump (see its own comment).
      const teleportedIds = new Set<string>();
      const fallIndexById = new Map<string, number>(orderedIds.map((id, i) => [id, i]));

      // The hasEnteredJar checks are the guard: only a still-falling item
      // can be marked landed, and only the floor or an already-landed item
      // can do the marking.
      function handleLandingPair(body: Matter.Body, other: Matter.Body) {
        const id = bodyIdToItemId.get(body.id);
        if (!id || hasEnteredJar.get(id)) return;
        const otherIsFloor = other.label === "jar-floor";
        const otherId = bodyIdToItemId.get(other.id);
        const otherIsLandedItem = otherId !== undefined && hasEnteredJar.get(otherId) === true;
        if (otherIsFloor || otherIsLandedItem) landedIds.add(id);
      }
      // ---- glass impacts (for the clink) ----------------------------------
      // The jar's own bodies, by id: an item touching one of these is
      // touching glass. Item-on-item contacts don't count.
      let glassIds = new Set<number>();
      // While the fall is being precomputed: the step being run, so contacts
      // can be recorded against it (null otherwise).
      let recordingTick: number | null = null;
      const recordedImpacts: GlassImpact[] = [];
      const recordedHit = new Set<string>();
      // After a jostle: a short window in which glass contacts are live
      // clinks (the items bouncing as the jar is lowered), a few at most,
      // each item once.
      let liveWindowUntil = 0;
      let liveClinksLeft = 0;
      const liveHit = new Set<string>();
      // Items dropped out of the jar and respawned above it: the first thing
      // each hits on the way back in (the glass or the pile) clinks, once.
      const respawnClinkIds = new Set<string>();
      function respawnClink(id: string, body: Matter.Body) {
        respawnClinkIds.delete(id);
        const speed = Math.hypot(body.velocity.x, body.velocity.y) / (MAX_BODY_SPEED * scale);
        onImpactRef.current?.(Math.min(1, Math.max(RESPAWN_CLINK_MIN_STRENGTH, speed)));
      }
      // Normally the clink goes off just before the landing
      // (clinkRespawnsEarly); this is the fallback for a hit that wasn't
      // seen coming (e.g. a sideways graze).
      function handleRespawnPair(body: Matter.Body, other: Matter.Body) {
        const id = bodyIdToItemId.get(body.id);
        if (!id || !respawnClinkIds.has(id) || recordingTick !== null) return;
        if (!glassIds.has(other.id) && !bodyIdToItemId.has(other.id)) return;
        respawnClink(id, body);
      }
      // Each step: a respawned item falling towards the glass or the pile
      // that will reach it within JAR_CLINK_LEAD_MS clinks now, so the sound
      // arrives with the landing rather than a beat after it.
      const leadSteps = JAR_CLINK_LEAD_MS / STEP_MS;
      function clinkRespawnsEarly() {
        if (respawnClinkIds.size === 0) return;
        for (const { id, body } of physicsItems) {
          if (!respawnClinkIds.has(id)) continue;
          const vy = body.velocity.y;
          if (vy <= 0) continue;
          const start = { x: body.position.x, y: body.bounds.max.y };
          const end = { x: start.x, y: start.y + vy * leadSteps };
          const others = [...wallBodies, ...physicsItems.filter((pi) => pi.body !== body).map((pi) => pi.body)];
          const rayWidth = Math.max(1, (body.bounds.max.x - body.bounds.min.x) * 0.6);
          if (Query.ray(others, start, end, rayWidth).length > 0) respawnClink(id, body);
        }
      }
      function handleGlassPair(body: Matter.Body, other: Matter.Body) {
        const id = bodyIdToItemId.get(body.id);
        if (!id || !glassIds.has(other.id)) return;
        const strength = Math.min(1, Math.hypot(body.velocity.x, body.velocity.y) / (MAX_BODY_SPEED * scale));
        if (recordingTick !== null) {
          if (recordedHit.has(id)) return;
          recordedHit.add(id);
          recordedImpacts.push({ tick: recordingTick, strength });
        } else if (performance.now() < liveWindowUntil && liveClinksLeft > 0 && !liveHit.has(id) && body !== dragBody && strength >= MIN_CLINK_STRENGTH) {
          liveHit.add(id);
          liveClinksLeft--;
          onImpactRef.current?.(strength);
        }
      }

      const handleCollisionStart = (event: Matter.IEventCollision<Matter.Engine>) => {
        for (const pair of event.pairs) {
          handleLandingPair(pair.bodyA, pair.bodyB);
          handleLandingPair(pair.bodyB, pair.bodyA);
          handleGlassPair(pair.bodyA, pair.bodyB);
          handleGlassPair(pair.bodyB, pair.bodyA);
          handleRespawnPair(pair.bodyA, pair.bodyB);
          handleRespawnPair(pair.bodyB, pair.bodyA);
        }
      };
      Events.on(engine, "collisionStart", handleCollisionStart);
      cleanupFns.push(() => Events.off(engine, "collisionStart", handleCollisionStart));

      // Support loss (see SUPPORT_LOSS_WAKE_SPEED). Off until the live loop
      // starts, so the precomputed load-in fall stays exactly as it is.
      let liveStarted = false;
      const handleCollisionEnd = (event: Matter.IEventCollision<Matter.Engine>) => {
        if (!liveStarted) return;
        for (const { bodyA, bodyB } of event.pairs) {
          wakeOnSupportLoss(bodyA, bodyB);
          wakeOnSupportLoss(bodyB, bodyA);
        }
      };
      function wakeOnSupportLoss(sleeper: Matter.Body, leaver: Matter.Body) {
        if (!sleeper.isSleeping || leaver.isSleeping) return;
        if (!bodyIdToItemId.has(sleeper.id) || !bodyIdToItemId.has(leaver.id)) return;
        if (leaver.speed < SUPPORT_LOSS_WAKE_SPEED * scale) return;
        Sleeping.set(sleeper, false);
        // The tumble that follows may knock the glass: a couple of soft
        // clinks, through the same live window the jostle uses.
        const now = performance.now();
        if (now >= liveWindowUntil) {
          liveClinksLeft = TUMBLE_CLINKS;
          liveHit.clear();
        }
        liveWindowUntil = Math.max(liveWindowUntil, now + TUMBLE_CLINK_WINDOW_MS);
      }
      Events.on(engine, "collisionEnd", handleCollisionEnd);
      cleanupFns.push(() => Events.off(engine, "collisionEnd", handleCollisionEnd));

      function buildWalls(w: number, h: number, s: number) {
        wallBodies = createJarWallBodies(JAR_INTERIOR_POINTS, w, h, JAR_WALL_THICKNESS * s);
        glassIds = new Set(wallBodies.map((b) => b.id));
        Composite.add(world, wallBodies);
        setDebugWalls(computeJarWallRects(JAR_INTERIOR_POINTS, w, h, JAR_WALL_THICKNESS * s));
        pinReleaseYPx = PIN_RELEASE_Y_FRACTION * h;
      }

      // Static bodies for the hero's title and tagline, so a dragged-out
      // item can land on them. Nav links are deliberately excluded.
      //
      // Queried by tag rather than CSS-module class, since those are hashed
      // at build time. Inside textPlatformsRef, h1/p is exactly the title
      // and tagline, not the logo or the nav. Rects are converted into the
      // physics world's frame via stageRect, which holds as long as neither
      // box has moved since stageRect was measured; rebuildTextPlatforms
      // covers the one case where it can, a resize.
      // Text platforms disabled — dragged items fall through the title/tagline
      // text naturally instead of resting on it.
      function buildTextPlatformBodies(): Matter.Body[] {
        return [];
      }

      function rebuildTextPlatforms() {
        if (textPlatformBodies.length > 0) Composite.remove(world, textPlatformBodies);
        textPlatformBodies = buildTextPlatformBodies();
        Composite.add(world, textPlatformBodies);
      }

      function computeRenderInfo(s: number): Record<string, RenderInfo> {
        const info: Record<string, RenderInfo> = {};
        for (const item of items) {
          const bbox = bboxes[item.id];
          const longestNatural = Math.max(bbox.bboxW, bbox.bboxH);
          const targetLongest = BASE_SIZE * item.sizeScale * s;
          const pixelScale = longestNatural > 0 ? targetLongest / longestNatural : 1;
          const imgLeft = -bbox.bboxX * pixelScale;
          const imgTop = -bbox.bboxY * pixelScale;
          // Same bbox and scale source as both the image and the mask
          // raster, so ring geometry can't drift from what was baked in.
          const ringPad = (dilationRadii[item.id] ?? 0) * pixelScale;
          info[item.id] = {
            divW: bbox.bboxW * pixelScale,
            divH: bbox.bboxH * pixelScale,
            imgW: bbox.naturalWidth * pixelScale,
            imgH: bbox.naturalHeight * pixelScale,
            imgLeft,
            imgTop,
            // Encloses the full image plus ring padding on every side,
            // matching what lib/outline.ts baked into the raster.
            ringLeft: imgLeft - ringPad,
            ringTop: imgTop - ringPad,
            ringWidth: bbox.naturalWidth * pixelScale + ringPad * 2,
            ringHeight: bbox.naturalHeight * pixelScale + ringPad * 2,
          };
        }
        return info;
      }

      // Populated once the container is first measured, right after
      // buildWalls. Nothing reads it before then: spawnBody, the only
      // reader, also waits on that measurement.
      let currentRenderInfo: Record<string, RenderInfo> = {};

      function createBodyForItem(item: JarItemDef, info: RenderInfo, x: number, y: number, angle: number) {
        // A chamfered rectangle matching the bbox's aspect ratio, so a
        // long/thin item topples like a bar and a square-ish one rolls.
        // That distinction comes from the bbox alone, not a per-item flag.
        const bodyW = info.divW * BODY_SCALE;
        const bodyH = info.divH * BODY_SCALE;
        const options: Matter.IChamferableBodyDefinition = {
          density: item.density,
          friction: item.friction,
          restitution: item.restitution,
          frictionAir: item.frictionAir,
          angle,
          label: item.id,
          // A rounder hitbox lets items roll and settle more smoothly; much
          // below this reads as sharp-edged and rectangular.
          chamfer: { radius: Math.min(bodyW, bodyH) * 0.4 },
        };
        const body = Bodies.rectangle(x, y, bodyW, bodyH, options);
        // Scaled up, deliberately not Infinity: collisions can still torque
        // the body a little, so it settles at a small natural tilt. Infinite
        // inertia was tried and read as unnaturally level.
        if (item.lockRotation) Body.setInertia(body, body.inertia * 40);
        return body;
      }

      // Reduced motion: the sim is fast-forwarded synchronously before
      // anything is painted, so it reads as already settled rather than as
      // a skipped animation.
      const instant = reducedMotion;

      // Keyed by id, since spawnBody is called in manifest order but the
      // cursor walks fall order. Populated just before the spawn loop, once
      // currentRenderInfo and scale are real.
      const spawnYById = new Map<string, number>();
      /** Clearance above the browser window's top edge for the first item's
       * spawn point, guaranteeing a genuinely off-page start. */
      const OFF_VIEWPORT_LEAD = 80;
      function computeSpawnYById() {
        spawnYById.clear();
        // On a short viewport SPAWN_LEAD is already past the viewport top
        // and wins; on a tall one, where .columns centres the stage well
        // down the page, containerTop dominates.
        let cursor = Math.max(spawnLead * scale, containerTop + OFF_VIEWPORT_LEAD);
        for (const id of orderedIds) {
          const info = currentRenderInfo[id];
          const size = Math.max(info?.divW ?? 0, info?.divH ?? 0) * BODY_SCALE;
          spawnYById.set(id, -(cursor + size / 2));
          cursor += size + spawnGap * scale;
        }
      }

      function spawnBody(item: JarItemDef) {
        const info = currentRenderInfo[item.id];
        const targetX = (TARGET_X_FRACTION[item.id] ?? 0.5) * width;
        const spawnY = spawnYById.get(item.id) ?? -height;
        const spawnAngle = ((item.rotate ?? 0) * Math.PI) / 180;
        const body = createBodyForItem(item, info, targetX, spawnY, spawnAngle);
        if (spawnSpeed) Body.setVelocity(body, { x: 0, y: spawnSpeed * scale });
        bodyIdToItemId.set(body.id, item.id);
        physicsItems.push({ id: item.id, body, halfWidth: info.divW / 2, halfHeight: info.divH / 2 });
        Composite.add(world, body);
      }

      // Item divs are pointer-events:none, so a press inside the jar lands
      // on the plain <img> underneath. draggable={false} plus this block
      // stop the browser starting a native image drag-ghost, which would
      // hijack the pointer and can leave an item glued to the cursor: a
      // native drag never fires the mouseup that would end ours.
      container.addEventListener("dragstart", (e) => e.preventDefault());

      // Front-most item whose rendered rectangle — not its much smaller
      // collision body — contains (x, y), then a per-pixel alpha check.
      // Rotating dx/dy by -angle gives the offset in the body's unrotated
      // local frame, which both the rectangle test and the drag
      // constraint's pointB need.
      //
      // The rectangle alone isn't enough: for a thin or irregular
      // silhouette, much of it is empty space that visually belongs to
      // whatever is stacked underneath, so a click there should fall
      // through rather than being won by the transparent item on top.
      function pickBodyAt(x: number, y: number): PhysicsItem | null {
        let best: PhysicsItem | null = null;
        let bestZ = -Infinity;
        for (const pi of physicsItems) {
          const info = currentRenderInfo[pi.id];
          if (!info) continue;
          const { body } = pi;
          // Prefer the painted pose over live physics state; see
          // renderedPose.
          const pose = renderedPose.get(pi.id);
          const posX = pose ? pose.x : body.position.x;
          const posY = pose ? pose.y : body.position.y;
          const angle = pose ? pose.angle : body.angle;
          const dx = x - posX;
          const dy = y - posY;
          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);
          const localX = dx * cosA + dy * sinA;
          const localY = -dx * sinA + dy * cosA;

          const bbox = bboxes[pi.id];
          const click = clickMasks[pi.id];
          if (bbox && click && click.mask.length > 0) {
            // Maps a rendered-space offset back into the mask's pixel-index
            // space. Same ratio computeRenderInfo uses for ringPad.
            const pixelScale = info.divW / bbox.bboxW;
            const padPx = click.padR * pixelScale;
            if (Math.abs(localX) > info.divW / 2 + padPx || Math.abs(localY) > info.divH / 2 + padPx) continue;
            const px = Math.floor((localX + info.divW / 2) / pixelScale) + click.padR;
            const py = Math.floor((localY + info.divH / 2) / pixelScale) + click.padR;
            if (px < 0 || py < 0 || px >= click.width || py >= click.height) continue;
            const alpha = click.mask[py * click.width + px];
            if (alpha <= CLICK_ALPHA_THRESHOLD) continue;
          } else if (Math.abs(localX) > info.divW / 2 || Math.abs(localY) > info.divH / 2) {
            continue;
          }

          const z = zIndexRef.current.get(pi.id) ?? 0;
          if (z > bestZ) {
            bestZ = z;
            best = pi;
          }
        }
        return best;
      }

      // Set on document.body, not container: CSS cursor only paints for the
      // element the OS considers hovered, and an item can now rest well
      // outside the jar's box. Deduped so a fast mousemove burst isn't
      // writing to the DOM every event.
      let currentCursorStyle = "";
      const setCursor = (style: string) => {
        if (currentCursorStyle === style) return;
        currentCursorStyle = style;
        document.body.style.cursor = style;
      };
      const updateHoverCursor = (x: number, y: number) => {
        if (dragConstraint) return; // already dragging — "grabbing" owns the cursor until release
        setCursor(pickBodyAt(x, y) ? "grab" : "");
      };

      // The constraint grabs the body wherever the cursor clicked, so a
      // stiff pull from an off-centre point is a torque, and a jerky drag
      // can spin an item wildly. MAX_ANGULAR won't catch it, since that
      // clamp runs once per tick and a single tick's constraint force can
      // already be large. Inertia is set to Infinity for the duration of
      // the drag instead, and restored in endDrag.
      let dragConstraint: Matter.Constraint | null = null;
      let dragBody: Matter.Body | null = null;
      let dragOriginalInertia = 0;

      /** Returns whether a body was actually grabbed. Callers use this to
       * decide whether to preventDefault the press, so an empty-handed one
       * leaves links, buttons and text selection alone. */
      function beginDrag(x: number, y: number): boolean {
        const target = pickBodyAt(x, y);
        if (!target) return false;
        const { body } = target;
        // A settled item falls asleep (enableSleeping above) and Matter
        // doesn't integrate a sleeping body's position even once a
        // constraint is attached to it — the drag would silently do
        // nothing until something else (a collision, or the respawn
        // code's own Sleeping.set) woke it back up, at which point the
        // built-up constraint tension resolves all at once as a snap
        // instead of a smooth follow. Wake it here, before the
        // constraint is created, so every drag starts from an awake body.
        if (body.isSleeping) Sleeping.set(body, false);
        const dx = x - body.position.x;
        const dy = y - body.position.y;
        const cosA = Math.cos(body.angle);
        const sinA = Math.sin(body.angle);
        bringToFront(target.id);
        dragOriginalInertia = body.inertia;
        Body.setInertia(body, Infinity);
        dragBody = body;
        dragConstraint = Constraint.create({
          pointA: { x, y },
          bodyB: body,
          pointB: { x: dx * cosA + dy * sinA, y: -dx * sinA + dy * cosA },
          stiffness: 0.2,
          damping: 0.1,
          length: 0,
          render: { visible: false },
        });
        Composite.add(world, dragConstraint);
        setCursor("grabbing");
        // A drag can carry the cursor anywhere on the page while held, so
        // suppress selection page-wide for the duration, restored in endDrag.
        document.body.style.userSelect = "none";
        return true;
      }

      function endDrag() {
        if (!dragConstraint) return;
        Composite.remove(world, dragConstraint);
        if (dragBody) Body.setInertia(dragBody, dragOriginalInertia);
        dragConstraint = null;
        dragBody = null;
        setCursor("");
        document.body.style.userSelect = "";
        const c = cursorRef.current;
        if (c) updateHoverCursor(c.x, c.y);
      }

      // Window-scoped so a release is caught wherever it lands: an item can
      // be dragged well outside the jar's box now.
      const forceReleaseDrag = () => endDrag();
      window.addEventListener("mouseup", forceReleaseDrag);
      window.addEventListener("touchend", forceReleaseDrag);
      window.addEventListener("touchcancel", forceReleaseDrag);
      cleanupFns.push(() => {
        window.removeEventListener("mouseup", forceReleaseDrag);
        window.removeEventListener("touchend", forceReleaseDrag);
        window.removeEventListener("touchcancel", forceReleaseDrag);
        // In case the component unmounts mid-drag, so the page isn't left
        // unselectable or stuck showing a grab/grabbing cursor.
        document.body.style.userSelect = "";
        document.body.style.cursor = "";
      });

      // Pointer position in container-local px, tracked on window so it
      // stays current wherever the cursor is: needed both to keep dragging
      // an item once it's out of the jar and to pick one up again from
      // where it landed. Also drives the rustle force, which is what
      // reducedMotion suppresses — tracking itself always runs, since
      // dragging still works there.
      const cursorRef = { current: null as { x: number; y: number; prevX: number; prevY: number } | null };
      // Re-measured on every pointer event (trackPointer below), not just on
      // scroll/resize: the jar also moves without either — the page settling
      // after setup, or coming back from a case study, where the stage starts
      // shifted and offset by the return animation — and a stale rect put
      // every grab tens of px off the items. One layout read per pointer
      // event; nothing while idle.
      let stageRect = container.getBoundingClientRect();
      const refreshStageRect = () => {
        stageRect = container.getBoundingClientRect();
      };
      window.addEventListener("scroll", refreshStageRect, { passive: true, capture: true });
      window.addEventListener("resize", refreshStageRect);
      cleanupFns.push(() => {
        window.removeEventListener("scroll", refreshStageRect, { capture: true });
        window.removeEventListener("resize", refreshStageRect);
      });

      const trackPointer = (clientX: number, clientY: number) => {
        refreshStageRect();
        const x = clientX - stageRect.left;
        const y = clientY - stageRect.top;
        const prev = cursorRef.current;
        cursorRef.current = { x, y, prevX: prev ? prev.x : x, prevY: prev ? prev.y : y };
        // Deliberately not gated on the point being inside the stage box:
        // an item can rest well outside it, and hovering it there should
        // still show the grab cursor.
        updateHoverCursor(x, y);
      };
      const handleWindowMouseMove = (e: MouseEvent) => trackPointer(e.clientX, e.clientY);
      const handleWindowTouchMove = (e: TouchEvent) => {
        const t = e.touches[0];
        if (t) trackPointer(t.clientX, t.clientY);
      };
      window.addEventListener("mousemove", handleWindowMouseMove);
      window.addEventListener("touchmove", handleWindowTouchMove, { passive: true });
      cleanupFns.push(() => {
        window.removeEventListener("mousemove", handleWindowMouseMove);
        window.removeEventListener("touchmove", handleWindowTouchMove);
      });

      // Window-scoped, not container-scoped: a dragged-out item can rest
      // anywhere on the page, and a container-scoped listener never sees a
      // press that starts out there, which is what made re-grabbing one
      // impossible.
      const handleWindowMouseDown = (e: MouseEvent) => {
        if (e.button !== 0 || dragConstraint) return;
        trackPointer(e.clientX, e.clientY);
        const p = cursorRef.current;
        if (p && beginDrag(p.x, p.y)) e.preventDefault();
      };
      const handleWindowTouchStart = (e: TouchEvent) => {
        if (dragConstraint) return;
        const t = e.touches[0];
        if (!t) return;
        trackPointer(t.clientX, t.clientY);
        const p = cursorRef.current;
        if (p && beginDrag(p.x, p.y)) e.preventDefault();
      };
      window.addEventListener("mousedown", handleWindowMouseDown);
      // Non-passive: beginDrag's preventDefault above (when it fires) needs
      // to actually stop the touch's default scroll/selection behaviour.
      window.addEventListener("touchstart", handleWindowTouchStart, { passive: false });
      cleanupFns.push(() => {
        window.removeEventListener("mousedown", handleWindowMouseDown);
        window.removeEventListener("touchstart", handleWindowTouchStart);
      });

      // One fixed-timestep tick: Engine.update, column pinning, speed
      // clamps, hard containment and rustle. Called both by the rAF loop and
      // — under reduced motion — synchronously before the first paint, so
      // both paths behave identically. Advances state only; painting is the
      // caller's job (see renderPhysicsItems).
      function stepPhysics() {
        // Drag start/end are event-driven, not polled here. This only keeps
        // the constraint's target current during an active drag.
        if (dragConstraint && cursorRef.current) {
          dragConstraint.pointA = { x: cursorRef.current.x, y: cursorRef.current.y };
        }

        Engine.update(engine, STEP_MS);
        clinkRespawnsEarly();

        for (const { id, body } of physicsItems) {
          // Column pinning: until an item touches down, hold its x to its
          // own lane every tick, so it enters the jar rather than drifting
          // off wherever it first grazes something. Once landed the pin
          // drops for good and pure physics takes over.
          if (!hasEnteredJar.get(id)) {
            const targetX = laneX(id);
            // Nudge with a capped velocity rather than teleporting to
            // targetX. A hard per-tick setPosition fights the solver
            // whenever a pinned body is touching something: the solver
            // resolves the overlap sideways, the next tick snaps it back,
            // and the loop reads as visible shaking.
            const dx = targetX - body.position.x;
            const pinSpeedCap = PIN_CORRECT_SPEED * scale;
            const rawTargetPinVx = Math.max(-pinSpeedCap, Math.min(pinSpeedCap, dx * PIN_CORRECT_GAIN));
            const prevPinVx = pinVxById.get(id) ?? 0;
            const pinVx = prevPinVx + (rawTargetPinVx - prevPinVx) * PIN_CORRECT_SMOOTHING;
            pinVxById.set(id, pinVx);
            Body.setVelocity(body, { x: pinVx, y: body.velocity.y });
            // Held upright while pinned. The neck has margin for each
            // item's axis-aligned footprint, but a body that picked up spin
            // from a glancing graze presents a wider diagonal one and can
            // wedge at an angle, unable to slide free because it's pinned.
            if (body.angularVelocity !== 0) Body.setAngularVelocity(body, 0);
            // A body spawned far above the frame spends a while at low
            // speed before gravity builds up, which is enough for Matter's
            // sleep counter to complete and leave it hanging mid-drop.
            // Normal sleeping resumes once it enters the jar.
            if (body.isSleeping) Sleeping.set(body, false);

            const stalled =
              body.position.y > JAR_INTERIOR_POINTS[0].y * height && Math.abs(body.velocity.y) < PIN_STALL_SPEED * scale;
            const stallTicks = stalled ? (pinStallTicks.get(id) ?? 0) + 1 : 0;
            pinStallTicks.set(id, stallTicks);
            if (landedIds.has(id) || body.position.y >= pinReleaseYPx || stallTicks >= PIN_STALL_TICKS) {
              hasEnteredJar.set(id, true);
              pinStallTicks.delete(id);
              returnLaneIds.delete(id);
            }
          }

          const angularSpeed = body.angularVelocity;
          if (Math.abs(angularSpeed) > MAX_ANGULAR) {
            Body.setAngularVelocity(body, Math.sign(angularSpeed) * MAX_ANGULAR);
          }

          const speed = Math.hypot(body.velocity.x, body.velocity.y);
          const maxSpeed = MAX_BODY_SPEED * scale;
          if (speed > maxSpeed) {
            const factor = maxSpeed / speed;
            Body.setVelocity(body, { x: body.velocity.x * factor, y: body.velocity.y * factor });
          }
        }

        // Hard containment, on top of the wall bodies. The mouth is
        // deliberately not clamped — that clamp was the old lid, and
        // removing it is what lets an item be pulled out. Left/right/floor
        // apply only to a body actually inside the jar; one beside the jar
        // is handled by the respawn below, which shares this same test.
        if (wallBodies.length > 0) {
          let leftBound = Infinity;
          let rightBound = -Infinity;
          let floorBound = -Infinity;
          for (const w of wallBodies) {
            leftBound = Math.min(leftBound, w.bounds.min.x);
            rightBound = Math.max(rightBound, w.bounds.max.x);
            floorBound = Math.max(floorBound, w.bounds.max.y);
          }
          // Exactly where the drawn rim is (jar-shape.ts's mouth edge
          // points), not a separate invented boundary.
          const mouthY = JAR_INTERIOR_POINTS[0].y * height;

          // keepInWindow (phones): the page scrolls, so the screen's bottom
          // is read live; a frozen one sat mid-screen once the page was
          // scrolled, and an item vanished as it reached the text there.
          const liveTop = keepInWindow ? container!.getBoundingClientRect().bottom - height : containerTop;
          const fallOutY = keepInWindow ? window.innerHeight - liveTop : respawnY;
          // The screen's top edge in the stage's space, and whether the jar's
          // mouth is on screen to watch an item drop into.
          const screenTop = -liveTop;
          const mouthInView = screenTop < mouthY;
          for (const id of returningIds) if (landedIds.has(id)) returningIds.delete(id);
          itemFallingOut = returningIds.size > 0;
          for (const { id, body, halfWidth, halfHeight } of physicsItems) {
            const hw = halfWidth * BODY_SCALE;
            const hh = halfHeight * BODY_SCALE;
            let { x, y } = body.position;


            // Beside the jar, i.e. lifted out and carried off. A body in the
            // pile always has its centre inside these bounds.
            if (x <= leftBound || x >= rightBound) {
              if (keepInWindow) {
                const minX = -containerLeft + hw;
                const maxX = window.innerWidth - containerLeft - hw;
                const clampedX = Math.min(Math.max(x, minX), Math.max(minX, maxX));
                if (clampedX !== x) {
                  Body.setPosition(body, { x: clampedX, y });
                  const vx = body.velocity.x;
                  if ((clampedX > x && vx < 0) || (clampedX < x && vx > 0)) Body.setVelocity(body, { x: 0, y: body.velocity.y });
                  x = clampedX;
                }
              }
              if (y < fallOutY) {
                itemFallingOut = true;
                continue;
              }
              // Let go first, or the constraint would haul it back down.
              if (dragBody === body) endDrag();
              const item = itemsById.get(id);
              returnLaneIds.add(id);
              Body.setPosition(body, {
                x: laneX(id),
                // Above the frozen initial viewport top, not the load-in
                // point or the live scroll position: scrolling shouldn't
                // change where this lands.
                // keepInWindow: just above the screen's top as it is now, so
                // it's seen falling in; above the page if the mouth is
                // scrolled out of view (it falls in on its own).
                y: (keepInWindow && mouthInView ? screenTop : -containerTop) - hh - RESPAWN_LEAD_PX * scale,
              });
              if (keepInWindow) {
                returningIds.add(id);
                itemFallingOut = true;
              }
              Body.setAngle(body, ((item?.rotate ?? 0) * Math.PI) / 180);
              Body.setVelocity(body, { x: 0, y: 0 });
              Body.setAngularVelocity(body, 0);
              Sleeping.set(body, false);
              hasEnteredJar.set(id, false);
              landedIds.delete(id);
              pinVxById.set(id, 0);
              teleportedIds.add(id);
              respawnClinkIds.add(id);
              continue;
            }

            // Above the rim: open air, entering or exiting the jar.
            if (y < mouthY) continue;

            let vx = body.velocity.x;
            let vy = body.velocity.y;
            let clamped = false;
            if (x - hw < leftBound) {
              x = leftBound + hw;
              vx = Math.max(vx, 0);
              clamped = true;
            }
            if (x + hw > rightBound) {
              x = rightBound - hw;
              vx = Math.min(vx, 0);
              clamped = true;
            }
            if (y + hh > floorBound) {
              y = floorBound - hh;
              vy = Math.min(vy, 0);
              clamped = true;
            }
            if (clamped) {
              Body.setPosition(body, { x, y });
              Body.setVelocity(body, { x: vx, y: vy });
            }
          }
        }

        // cursorRef is populated even under reduced motion (dragging needs
        // it), so gate the rustle force itself here instead.
        const cursor = reducedMotion ? null : cursorRef.current;
        if (cursor) {
          const radius = RUSTLE_RADIUS * scale;
          let vx = cursor.x - cursor.prevX;
          let vy = cursor.y - cursor.prevY;
          const pointerSpeed = Math.hypot(vx, vy);
          const maxPointerSpeed = MAX_POINTER_SPEED * scale;
          if (pointerSpeed > maxPointerSpeed) {
            const f = maxPointerSpeed / pointerSpeed;
            vx *= f;
            vy *= f;
          }
          for (const { id, body } of physicsItems) {
            // A still-pinned item would just have the push cancelled by the
            // pin next tick.
            if (!hasEnteredJar.get(id) || body.isSleeping) continue;
            const dx = body.position.x - cursor.x;
            const dy = body.position.y - cursor.y;
            const dist = Math.hypot(dx, dy);
            if (dist < radius && dist > 0.01) {
              const falloff = 1 - dist / radius;
              const mag = RUSTLE_FORCE * falloff * scale;
              Body.applyForce(body, body.position, {
                x: (dx / dist) * mag + vx * RUSTLE_FOLLOW,
                y: (dy / dist) * mag + vy * RUSTLE_FOLLOW,
              });
            }
          }
          cursor.prevX = cursor.x;
          cursor.prevY = cursor.y;
        }

      }

      // The container's layout box, ignoring CSS transforms: whoever holds
      // the jar may squash or move it (Home's landing squash plays while the
      // items fall in), and a transformed rect read then — e.g. by the
      // ResizeObserver's first callback — looked like a resize, rebuilt the
      // world at the squashed size, and the items jumped when the live loop
      // took over from the replay. The squash pivots on the jar's base, so
      // the top comes from the (unmoved) bottom edge less the layout height.
      function measure() {
        const rect = container!.getBoundingClientRect();
        const style = getComputedStyle(container!);
        const w = parseFloat(style.width) || rect.width;
        const h = parseFloat(style.height) || rect.height;
        return { w, h, top: rect.bottom - h, left: rect.left };
      }

      // Bodies are only ever created once the container has actually been
      // measured — building them at some placeholder scale first and
      // rescaling in place afterward would leave their geometry (not just
      // their position) wrong, since a body's size is fixed at construction.
      const initial = measure();
      width = initial.w;
      height = initial.h;
      containerTop = initial.top;
      containerLeft = initial.left;
      respawnY = window.innerHeight - containerTop;
      scale = width / REFERENCE_WIDTH;
      buildWalls(width, height, scale);
      rebuildTextPlatforms();
      currentRenderInfo = computeRenderInfo(scale);
      computeSpawnYById();
      // Every body is dynamic and falling from the moment it spawns; the
      // arrival stagger comes from the real vertical gaps in spawnYById,
      // not a release timer.
      for (const item of items) spawnBody(item);

      // --- deterministic settle: always precompute synchronously --------
      // Stepping the engine live off rAF isn't reproducible even with a
      // fixed timestep: sub-STEP_MS differences in when the first callback
      // lands (downstream of real decode and layout timing) shift which
      // tick two bodies first touch, and with this many colliding bodies
      // that cascades into a visibly different pile. Capping catch-up steps
      // doesn't help, since that's about dropped time, not phase.
      //
      // So real time is removed from the physics entirely: the whole fall
      // runs synchronously here, then plays back as a recording (see
      // replayTick). 1200 ticks is 20 sim-seconds of headroom, but the loop
      // bails as soon as every body is asleep.
      if (debugPerf) console.log(`[jar][debug=perf] setup after preload: ${(performance.now() - setupAfterPreload).toFixed(1)}ms`);
      const precomputeStart = performance.now();
      // The fall is deterministic for a given size and on-screen position
      // (that's the point of precomputing it), so a remount at the same
      // geometry — the jar coming back from work mode — replays the cached
      // recording and puts every body straight at its settled pose instead
      // of re-simulating it.
      // The spawn options change how the items start, so they're part of
      // the key too.
      const fallKey = `${width.toFixed(1)}x${height.toFixed(1)}@${containerTop.toFixed(1)}^${spawnLead},${spawnGap},${spawnSpeed}|${items
        .map((item) => item.id)
        .join(",")}`;
      const cachedFall = instant ? undefined : fallCache.get(fallKey);
      let history: ReplayFrame[][] = [];
      let impacts: GlassImpact[] = impactCache.get(fallKey) ?? [];
      if (cachedFall) {
        history = cachedFall;
        const settled = cachedFall[cachedFall.length - 1];
        physicsItems.forEach(({ body }, i) => {
          Body.setPosition(body, { x: settled[i].x, y: settled[i].y });
          Body.setAngle(body, settled[i].angle);
          Body.setVelocity(body, { x: 0, y: 0 });
          Body.setAngularVelocity(body, 0);
          Sleeping.set(body, true);
        });
      } else {
        for (let i = 0; i < 1200; i++) {
          recordingTick = i;
          stepPhysics();
          if (!instant) {
            history.push(
              physicsItems.map(({ id, body }) => ({
                x: body.position.x,
                y: body.position.y,
                angle: body.angle,
                entered: hasEnteredJar.get(id) ?? false,
              })),
            );
          }
          if (physicsItems.every(({ body }) => body.isSleeping)) break;
        }
        recordingTick = null;
        if (!instant && history.length > 0) {
          fallCache.set(fallKey, history);
          impactCache.set(fallKey, recordedImpacts.slice());
          impacts = recordedImpacts.slice();
        }
      }
      // When the pile has settled: the first frame after which no item moves
      // more than a jiggle per step. Glass contacts from then on (late
      // jiggles, items nudging a wall as they come to rest) and feather-light
      // touches are silent — the clink is for things landing.
      let settleTick = history.length;
      for (let k = history.length - 1; k > 0; k--) {
        const moved = history[k].some((p, i) => Math.hypot(p.x - history[k - 1][i].x, p.y - history[k - 1][i].y) > SETTLE_MOVE_PX * scale);
        if (moved) break;
        settleTick = k;
      }
      impacts = impacts.filter((hit) => hit.tick < settleTick && hit.strength >= MIN_CLINK_STRENGTH);
      if (debugPerf) {
        console.log(
          `[jar][debug=perf] precompute (${history.length} ticks${cachedFall ? ", cached" : ""}): ${(performance.now() - precomputeStart).toFixed(1)}ms`,
        );
      }
      // warmOnly: the slow first-time work is done and cached; stop here.
      if (warmOnly && !instant) {
        onWarmRef.current?.();
        return;
      }
      // Force-mark entered, so anything that never crossed the mouth line
      // during precompute isn't pinned to its lane forever.
      for (const { id } of physicsItems) {
        hasEnteredJar.set(id, true);
      }
      // Reduced motion has no replay to paint the first frame, so paint the
      // settled pile now to avoid a default-position frame before the live
      // loop's first tick. Every other path lets replay's first frame do it.
      if (instant) {
        for (const { id, body, halfWidth, halfHeight } of physicsItems) {
          const el = itemElsRef.current.get(id);
          if (!el) continue;
          el.style.transform = `translate3d(${body.position.x - halfWidth}px, ${body.position.y - halfHeight}px, 0) rotate(${body.angle}rad)`;
          renderedPose.set(id, { x: body.position.x, y: body.position.y, angle: body.angle });
        }
      }

      // --- resize: rebuild walls + every body at the new scale ----------
      let resizeTimer: ReturnType<typeof setTimeout> | null = null;
      function rebuildForResize() {
        if (!container) return;
        const r = measure();
        if (r.w <= 0 || r.h <= 0) return;
        // ResizeObserver fires once on the first observe() per spec, even
        // though nothing resized. Without this guard that spurious callback
        // destroys and recreates every body, which reads as a visible pop
        // shortly after mount. A real resize is easily bigger than 1px.
        if (Math.abs(r.w - width) < 1 && Math.abs(r.h - height) < 1) return;

        // Every body is recreated below, so end any drag first. Otherwise
        // dragConstraint points at a body no longer in the world and the
        // item silently stops following the cursor with no visible release.
        endDrag();

        // Fractions of the old box, so this works for still-off-screen
        // bodies above the jar too: a negative y fraction scales the same
        // way a positive one does.
        const snapshot = physicsItems.map(({ id, body }) => ({
          id,
          xFrac: body.position.x / width,
          yFrac: body.position.y / height,
          angle: body.angle,
          wasStatic: body.isStatic,
        }));

        Composite.remove(world, wallBodies);
        for (const { body } of physicsItems) Composite.remove(world, body);
        bodyIdToItemId.clear();
        physicsItems.length = 0;

        width = r.w;
        height = r.h;
        // A real resize does change layout, unlike a scroll, so the frozen
        // respawn reference is refreshed here. See respawnY.
        containerTop = r.top;
        containerLeft = r.left;
        respawnY = window.innerHeight - containerTop;
        scale = width / REFERENCE_WIDTH;
        buildWalls(width, height, scale);
        currentRenderInfo = computeRenderInfo(scale);
        setRenderInfo({ ...currentRenderInfo });
        // A container-only resize doesn't fire the window `resize` event.
        refreshStageRect();
        // The hero text reflows at the new viewport size, so its platform
        // bodies need rebuilding alongside the walls.
        rebuildTextPlatforms();

        for (const snap of snapshot) {
          const item = itemsById.get(snap.id);
          const info = currentRenderInfo[snap.id];
          if (!item || !info) continue;
          const body = createBodyForItem(item, info, snap.xFrac * width, snap.yFrac * height, snap.angle);
          if (snap.wasStatic) Body.setStatic(body, true);
          bodyIdToItemId.set(body.id, snap.id);
          physicsItems.push({ id: snap.id, body, halfWidth: info.divW / 2, halfHeight: info.divH / 2 });
          Composite.add(world, body);
        }
        // hasEnteredJar is keyed by item id and untouched, so nothing that
        // already entered the jar gets re-pinned after a resize.
      }
      const handleResize = () => {
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(rebuildForResize, RESIZE_DEBOUNCE_MS);
      };
      const resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
      cleanupFns.push(() => {
        resizeObserver.disconnect();
        if (resizeTimer) clearTimeout(resizeTimer);
      });

      // --- real-time loop, gated by visibility -------------------------
      // Started either immediately (reduced motion, nothing to replay) or
      // once the recording has played back. Either way the live world is
      // already at the settled state, since precompute advanced the real
      // engine, so there's no state to hand off.
      let rafId = 0;
      function startLiveLoop() {
        liveStarted = true;
        // Generate blob ring rasters now, after the fall animation is done.
        // This canvas work (24 drawImage calls + composite + PNG encode per
        // blob item) was the main cause of frame drops during the fall: each
        // call blocks the main thread for ~10-50 ms and triggers a React
        // re-render via setOutlineMasks. Deferring it here means the main
        // thread is free during replay and the work only competes with the
        // live (mostly-sleeping) loop once items are settled.
        // Yields between items so a burst of encodes can't monopolise a tick.
        (async () => {
          for (const item of items) {
            if (cancelled || !outlines || item.shape !== "blob") continue;
            const img = imgsById.get(item.id);
            const bbox = bboxes[item.id];
            if (!img || !bbox) continue;
            const dilationRadius = dilationRadii[item.id] ?? 0;
            await new Promise((resolve) => setTimeout(resolve, 0));
            if (cancelled) return;
            const outlineMask = getOutlineMask(item.src, img, dilationRadius, OUTLINE_SAMPLES);
            if (cancelled) return;
            setOutlineMasks((prev) => ({ ...prev, [item.id]: outlineMask }));
          }
        })();
        let accumulator = 0;
        let lastTime = performance.now();
        // Physics advances in fixed STEP_MS increments, but painting happens
        // every rAF frame, interpolated between the pose before the last
        // tick (`prev`) and the body's current pose. Painting only on ticks
        // instead reads as judder above 60Hz: most frames repaint an
        // unchanged transform, then one jumps a whole tick of motion.
        const prev = physicsItems.map(({ body }) => ({ x: body.position.x, y: body.position.y, angle: body.angle }));
        function renderInterpolated(alpha: number) {
          for (let i = 0; i < physicsItems.length; i++) {
            const { id, body, halfWidth, halfHeight } = physicsItems[i];
            const el = itemElsRef.current.get(id);
            if (!el) continue;
            const p = prev[i];
            const x = p.x + (body.position.x - p.x) * alpha;
            const y = p.y + (body.position.y - p.y) * alpha;
            const angle = p.angle + (body.angle - p.angle) * alpha;
            // Settled items don't move: skip rewriting the same transform,
            // which would still cost a style recalc every frame.
            const last = renderedPose.get(id);
            if (last && Math.abs(last.x - x) < POSE_EPSILON_PX && Math.abs(last.y - y) < POSE_EPSILON_PX && Math.abs(last.angle - angle) < POSE_EPSILON_RAD) continue;
            el.style.transform = `translate3d(${x - halfWidth}px, ${y - halfHeight}px, 0) rotate(${angle}rad)`;
            renderedPose.set(id, { x, y, angle });
          }
        }
        function rafTick(now: number) {
          accumulator += now - lastTime;
          lastTime = now;
          // A settled pile (every body asleep) has nothing to step: skip the
          // engine until something wakes a body (a drag, a jostle, a
          // collision all do), so an idle jar costs almost nothing per
          // frame and the page stays free for scrolling and transitions.
          if (physicsItems.every(({ body }) => body.isSleeping)) {
            accumulator = 0;
            rafId = requestAnimationFrame(rafTick);
            return;
          }
          accumulator = Math.min(accumulator, STEP_MS * LIVE_MAX_STEPS_PER_FRAME);
          while (accumulator >= STEP_MS) {
            // Snapshot before stepping: this is the endpoint interpolation
            // renders from.
            // Overwritten in place, not reallocated every step.
            for (let i = 0; i < physicsItems.length; i++) {
              const { position, angle } = physicsItems[i].body;
              prev[i].x = position.x;
              prev[i].y = position.y;
              prev[i].angle = angle;
            }
            stepPhysics();
            // Skip interpolating across a respawn teleport (see teleportedIds).
            if (teleportedIds.size > 0) {
              for (let i = 0; i < physicsItems.length; i++) {
                if (!teleportedIds.has(physicsItems[i].id)) continue;
                const b = physicsItems[i].body;
                prev[i] = { x: b.position.x, y: b.position.y, angle: b.angle };
              }
              teleportedIds.clear();
            }
            accumulator -= STEP_MS;
          }
          renderInterpolated(accumulator / STEP_MS);
          rafId = requestAnimationFrame(rafTick);
          // Kept running only for a falling item (keepInWindow): stop once
          // it's gone, if the jar is still out of view.
          if (!isIntersecting && !itemFallingOut) updateRunning();
        }

        let isIntersecting = true;
        let isRunning = false;
        const updateRunning = () => {
          const shouldRun = (isIntersecting || (keepInWindow && itemFallingOut)) && !document.hidden;
          if (shouldRun && !isRunning) {
            lastTime = performance.now();
            accumulator = 0;
            rafId = requestAnimationFrame(rafTick);
            isRunning = true;
          } else if (!shouldRun && isRunning) {
            cancelAnimationFrame(rafId);
            isRunning = false;
          }
          if (debugPerf) {
            console.assert(
              isRunning === shouldRun,
              "[jar][debug=perf] runner state didn't converge to shouldRun",
              { shouldRun, isRunning, isIntersecting, hidden: document.hidden },
            );
            console.log(
              `[jar][debug=perf] physics runner ${isRunning ? "RUNNING" : "STOPPED"} ` +
                `(intersecting=${isIntersecting}, tabHidden=${document.hidden})`,
            );
          }
        };

        const intersectionObserver = new IntersectionObserver(
          ([entry]) => {
            isIntersecting = entry.isIntersecting;
            updateRunning();
          },
          { threshold: 0 },
        );
        // TS can't carry the `if (!container) return` narrowing into a
        // nested function declaration, only into arrow functions.
        intersectionObserver.observe(container!);
        cleanupFns.push(() => intersectionObserver.disconnect());

        const handleVisibilityChange = () => updateRunning();
        document.addEventListener("visibilitychange", handleVisibilityChange);
        cleanupFns.push(() => document.removeEventListener("visibilitychange", handleVisibilityChange));

        updateRunning();
      }

      cleanupFns.push(() => {
        cancelAnimationFrame(rafId);
        cancelAnimationFrame(replayRafId);
        Composite.clear(world, false);
        Engine.clear(engine);
      });

      // --- entrance delay: don't reveal the fall until the jar's mostly
      // visible ------------------------------------------------------------
      // Items dropping into a still-transparent jar read as broken.
      // JAR_PHYSICS_DELAY_MS is derived from the shared heroLoadIn fade's
      // own duration (motion-timing.ts). Timed against setupStartTime
      // rather than a fresh clock read, so the work already done above
      // counts against the delay instead of stacking on top of it. Skipped
      // under reduced motion, which has no fade and no fall to delay.
      if (!instant) {
        const elapsed = performance.now() - setupStartTime;
        const remaining = entranceDelayMs - elapsed;
        if (remaining > 0) {
          await new Promise((resolve) => setTimeout(resolve, remaining));
        }
        if (cancelled) return;
      }

      // --- replay: play the precomputed history back in real time -------
      // Same accumulator pattern as the live loop, but reading pre-baked
      // positions instead of stepping the engine, so a slow frame just
      // shows a later frame rather than a different physics outcome.
      // physicsItems' order is stable between recording and playback, so
      // history[n][i] lines up with physicsItems[i].
      //
      // Engine.update only runs from the live loop, so a press during
      // replay can grab a body but nothing would follow the cursor until
      // replay finished. Cutting replay short on interaction fixes that:
      // handOffReplayToLive puts every body where the replay is showing it,
      // so the switch is seamless.
      let replayRafId = 0;
      let replayInProgress = false;
      // Where the replay has got to (replayTick advances these).
      let replayIndex = 0;
      // The next recorded glass contact to play as a clink.
      let nextImpact = 0;
      let settleReported = false;
      // clinkPattern: started yet, and its timers (cleared on cleanup).
      let patternStarted = false;
      const patternTimers: number[] = [];
      cleanupFns.push(() => patternTimers.forEach((t) => window.clearTimeout(t)));
      let replayAccumulator = 0;
      // The live bodies are at the END of the precomputed fall (precompute
      // ran the real engine to the settled pile), so starting the live loop
      // mid-replay used to snap every item straight to its resting spot.
      // Instead, put each body exactly where the replay is showing it, moving
      // as fast as it's moving there, with its lane pin (hasEnteredJar) as
      // it was at that tick — then the live engine carries on the fall
      // naturally, and whatever the click lands on can be grabbed mid-air.
      const handOffReplayToLive = () => {
        const frame = history[replayIndex];
        const nextFrame = history[Math.min(replayIndex + 1, history.length - 1)];
        const alpha = replayAccumulator / STEP_MS;
        physicsItems.forEach(({ id, body }, i) => {
          const rec = frame[i];
          const next = nextFrame[i];
          if (!rec || !next) return;
          Body.setPosition(body, { x: rec.x + (next.x - rec.x) * alpha, y: rec.y + (next.y - rec.y) * alpha });
          Body.setAngle(body, rec.angle + (next.angle - rec.angle) * alpha);
          // One replay frame is one engine step, so the frame-to-frame
          // difference is the per-step velocity Matter expects.
          Body.setVelocity(body, { x: next.x - rec.x, y: next.y - rec.y });
          Body.setAngularVelocity(body, next.angle - rec.angle);
          Sleeping.set(body, false);
          hasEnteredJar.set(id, rec.entered);
          if (!rec.entered) {
            landedIds.delete(id);
            pinVxById.set(id, next.x - rec.x);
          }
        });
      };
      const skipReplayOnInteraction = () => {
        if (!replayInProgress) return;
        replayInProgress = false;
        cancelAnimationFrame(replayRafId);
        handOffReplayToLive();
        startLiveLoop();
      };
      // Kicks every body up (with a little sideways and spin), so the pile
      // knocks around and resettles — used as the jar is lowered away (brief
      // Part 2.4). Needs the live engine, so it ends a replay first.
      jostleRef.current = (strength: number) => {
        // The bounce that follows is heard: open the live-clink window.
        liveWindowUntil = performance.now() + JAR_BOUNCE_CLINK_WINDOW_MS;
        liveClinksLeft = JAR_BOUNCE_CLINKS;
        liveHit.clear();
        skipReplayOnInteraction();
        for (const { id, body } of physicsItems) {
          if (body.isStatic) continue;
          if (body.isSleeping) Sleeping.set(body, false);
          Body.setVelocity(body, {
            x: body.velocity.x + (Math.random() * 2 - 1) * JOSTLE_SIDE * scale * strength,
            y: body.velocity.y - JOSTLE_UP * (0.7 + Math.random() * 0.6) * scale * strength,
          });
          if (!itemsById.get(id)?.lockRotation) {
            Body.setAngularVelocity(body, (Math.random() * 2 - 1) * JOSTLE_SPIN * strength);
          }
        }
      };
      cleanupFns.push(() => {
        jostleRef.current = () => {};
      });

      // Capture phase: the handoff has to happen before the drag handlers
      // (on window) pick a body, so the grab acts on the handed-off pose.
      container.addEventListener("mousedown", skipReplayOnInteraction, { capture: true });
      container.addEventListener("touchstart", skipReplayOnInteraction, { passive: true, capture: true });
      cleanupFns.push(() => {
        container.removeEventListener("mousedown", skipReplayOnInteraction, { capture: true });
        container.removeEventListener("touchstart", skipReplayOnInteraction, { capture: true });
      });

      if (instant || history.length === 0) {
        startLiveLoop();
      } else {
        replayInProgress = true;
        if (skipOffscreenFall) {
          // The window's top edge is -containerTop in the container's own
          // coordinates; start where the first item's bottom crosses it.
          const firstVisible = history.findIndex((frame) =>
            frame.some((p, i) => p.y + physicsItems[i].halfHeight > -containerTop),
          );
          if (firstVisible > 0) replayIndex = firstVisible;
          while (nextImpact < impacts.length && impacts[nextImpact].tick < replayIndex) nextImpact++;
        }
        // Clock starts on the first frame, not now: whatever runs between
        // here and that frame (React mounting the items) mustn't count as
        // replay time.
        let replayLastTime: number | null = null;
        function replayTick(now: number) {
          replayAccumulator += replayLastTime === null ? 0 : now - replayLastTime;
          replayLastTime = now;
          replayAccumulator = Math.min(replayAccumulator, STEP_MS * REPLAY_MAX_STEPS_PER_FRAME);
          while (replayAccumulator >= STEP_MS && replayIndex < history.length - 1) {
            replayIndex++;
            replayAccumulator -= STEP_MS;
          }
          // Glass contacts recorded in the fall, on the frame they happened;
          // then, once the pile has settled, the sound stops.
          if (clinkPattern) {
            // The fixed run, from the first visible glass contact.
            if (!patternStarted && nextImpact < impacts.length && impacts[nextImpact].tick <= replayIndex) {
              patternStarted = true;
              settleReported = true;
              for (const { atMs, strength } of clinkPattern) {
                patternTimers.push(window.setTimeout(() => onImpactRef.current?.(strength), atMs));
              }
              const endMs = (clinkPattern[clinkPattern.length - 1]?.atMs ?? 0) + JAR_CLINK_RING_MS;
              patternTimers.push(window.setTimeout(() => onImpactsEndRef.current?.(), endMs));
            }
          } else {
            while (nextImpact < impacts.length && impacts[nextImpact].tick <= replayIndex) {
              onImpactRef.current?.(impacts[nextImpact].strength);
              nextImpact++;
            }
          }
          if (!settleReported && replayIndex >= settleTick) {
            settleReported = true;
            onImpactsEndRef.current?.();
          }
          // Same interpolation as the live loop, but simpler: the next
          // frame already exists, so there's no lookahead risk.
          const alpha = replayAccumulator / STEP_MS;
          const frame = history[replayIndex];
          const nextFrame = history[Math.min(replayIndex + 1, history.length - 1)];
          for (let i = 0; i < physicsItems.length; i++) {
            const { id, halfWidth, halfHeight } = physicsItems[i];
            const el = itemElsRef.current.get(id);
            const rec = frame[i];
            const next = nextFrame[i];
            if (el && rec && next) {
              const x = rec.x + (next.x - rec.x) * alpha;
              const y = rec.y + (next.y - rec.y) * alpha;
              const angle = rec.angle + (next.angle - rec.angle) * alpha;
              el.style.transform = `translate3d(${x - halfWidth}px, ${y - halfHeight}px, 0) rotate(${angle}rad)`;
              renderedPose.set(id, { x, y, angle });
            }
          }
          if (replayIndex >= history.length - 1) {
            replayInProgress = false;
            startLiveLoop();
            return;
          }
          replayRafId = requestAnimationFrame(replayTick);
        }
        replayRafId = requestAnimationFrame(replayTick);
      }

      setRenderInfo(currentRenderInfo);
      setReady(true);
    }

    setup();

    return () => {
      cancelled = true;
      cleanupFns.forEach((fn) => fn());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef, items, start]);

  const jostle = useCallback((strength: number) => jostleRef.current(strength), []);

  return {
    ready,
    renderInfo,
    outlineMasks,
    registerItemEl,
    debugWalls,
    debugPhysicsEnabled,
    jostle,
  };
}

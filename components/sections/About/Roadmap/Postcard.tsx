"use client";

import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { content } from "@/lib/content";
import { FoilText, foilHostText, useFoil } from "@/components/ui/Foil";
import { buildWobblyCurvePath, buildWobblyLinePath, LINE_STROKE_WIDTH } from "@/lib/wobbly";
import {
  EASE_IN,
  EASE_OUT,
  ROADMAP_FLIP_DAMPING,
  ROADMAP_FLIP_DRAG_DEG_PER_PX,
  ROADMAP_FLIP_FADE_S,
  ROADMAP_FLIP_PEEK_DEG,
  ROADMAP_FLIP_STIFFNESS,
  ROADMAP_FLIP_TAPE_S,
  ROADMAP_SCRIM_OPACITY,
  ROADMAP_SCRIM_S,
} from "@/lib/motion";
import styles from "./Roadmap.module.css";

const copy = content.en.about;
const links = content.en.footer.links;

// Its resting tilt, in degrees.
const REST_DEG = -4;

// The stamp's paper, drawn in a STAMP_W × STAMP_H box: a rectangle with
// half-round perforation bites along every edge, HOLE_R across, evenly
// spaced so each side ends on a solid corner. The frame line sits FRAME_IN
// inside the edge.
const STAMP_W = 260;
const STAMP_H = 330;
const HOLE_R = 6.5;
const FRAME_IN = 14;

function edge(from: [number, number], to: [number, number], holes: number): string {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const len = Math.hypot(x1 - x0, y1 - y0);
  const ux = (x1 - x0) / len;
  const uy = (y1 - y0) / len;
  const step = len / holes;
  let d = "";
  for (let i = 0; i < holes; i++) {
    const c = step * (i + 0.5);
    const a = [x0 + ux * (c - HOLE_R), y0 + uy * (c - HOLE_R)];
    const b = [x0 + ux * (c + HOLE_R), y0 + uy * (c + HOLE_R)];
    // Clockwise outline: sweep 0 bites inward.
    d += ` L${a[0].toFixed(2)},${a[1].toFixed(2)} A${HOLE_R},${HOLE_R} 0 0 0 ${b[0].toFixed(2)},${b[1].toFixed(2)}`;
  }
  return d + ` L${x1},${y1}`;
}

const STAMP_PATH =
  `M0,0` +
  edge([0, 0], [STAMP_W, 0], 10) +
  edge([STAMP_W, 0], [STAMP_W, STAMP_H], 13) +
  edge([STAMP_W, STAMP_H], [0, STAMP_H], 10) +
  edge([0, STAMP_H], [0, 0], 13) +
  " Z";

/** The stamp's paper and its frame line, filling whatever box it's in. */
function StampPaper() {
  return (
    <svg className={styles.stampSvg} viewBox={`0 0 ${STAMP_W} ${STAMP_H}`} preserveAspectRatio="none" aria-hidden="true">
      <path className={styles.stampPaper} d={STAMP_PATH} />
      <rect
        className={styles.stampFrame}
        x={FRAME_IN}
        y={FRAME_IN}
        width={STAMP_W - FRAME_IN * 2}
        height={STAMP_H - FRAME_IN * 2}
        rx={6}
        strokeWidth={LINE_STROKE_WIDTH}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

// The hint's arrow, after HEYTEA's doodles: one short, loose pen stroke
// bowing gently up and to the right, a plain open V for a head, stopping
// short of the stamp (a HINT_W × HINT_H box; mirrored on phones, in CSS).
const HINT_W = 46;
const HINT_H = 24;
const HINT_TIP: [number, number] = [43, 4];
const HINT_PATHS = [
  buildWobblyCurvePath(671, [[[2, 22], [9, 11], [25, 4], HINT_TIP]], 0.12),
  buildWobblyLinePath(672, HINT_TIP, [37.5, 1], 0.05),
  buildWobblyLinePath(673, HINT_TIP, [38, 9], 0.05),
];

// The back's close ×.
const CLOSE = 16;
const CLOSE_PATHS = [
  buildWobblyLinePath(651, [2, 2], [CLOSE - 2, CLOSE - 2], 0.2),
  buildWobblyLinePath(652, [CLOSE - 2, 2], [2, CLOSE - 2], 0.2),
];

/** A link in the blurb, with the site's foil hover (components/ui/Foil):
 * the gradient revealed on the letters under the mouse. */
function BlurbLink({ href, label, seed, open }: { href: string; label: string; seed: number; open: boolean }) {
  const foil = useFoil(seed);
  return (
    <a
      className={foilHostText}
      href={href}
      {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      tabIndex={open ? 0 : -1}
      {...foil.handlers}
    >
      <FoilText foil={foil}>{label}</FoilText>
    </a>
  );
}

/** How wide the stamp is turned over: big enough to read at 14px, and
 * always inside the window. */
function openWidth() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  return Math.min(440, vw - 32, ((vh - 48) * STAMP_W) / STAMP_H);
}

// Moving more than this many px is a drag, not a click.
const DRAG_SLOP = 4;

/**
 * Amy's photo as a postage stamp (perforated cream paper, a thin frame line
 * inside), taped to the page. It's a card with Amy's blurb on its back:
 * clicking it peels it off the tape, turns it over and brings it to the
 * middle of the window over the darkened page, big enough to read.
 * Dragging it sideways turns it with the pointer (let go past halfway and
 * it flips). Clicking off it (the dark), the ×, or Esc turns it back and
 * puts it back on its tape. Hovered, it peeks round a little.
 *
 * The back's text is laid out at the open size and scaled down to the
 * closed stamp, so once the card has grown to the open size it reads at
 * exactly 14px. Reduced motion: it doesn't turn; it fades between places.
 */
export default function Postcard() {
  const reduced = useReducedMotion() ?? false;
  const [open, setOpen] = useState(false);
  // Whether the tape shows: only once the stamp is fully back in its spot
  // (Amy, 2026-12-02: not as it starts heading back). `flipRun` counts
  // flips, so a close that's interrupted by a new open doesn't bring it
  // back.
  const [taped, setTaped] = useState(true);
  const flipRun = useRef(0);
  // Once it's open and still, the card lays itself flat (Amy, 2026-12-02:
  // the blurb read blurry): a plain 2D move-and-grow with the back shown
  // face on, no 3D turn or perspective, so the browser draws the text
  // sharp at its real size instead of stretching a smaller drawing of it.
  // Done in CSS (data-flat, with the place in --flat-x/-y/-s) so it switches
  // in the same frame as framer's own transform; unflat() puts the 3D
  // turn back before the card moves again.
  const flatRef = useRef(false);
  // The closed stamp's width, and the open card's (px), once measured.
  const [size, setSize] = useState<{ closed: number; open: number } | null>(null);

  const wrapRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const flatten = () => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    wrap.style.setProperty("--flat-x", `${x.get()}px`);
    wrap.style.setProperty("--flat-y", `${y.get()}px`);
    wrap.style.setProperty("--flat-s", `${scale.get()}`);
    wrap.dataset.flat = "";
    flatRef.current = true;
  };
  const unflat = () => {
    if (!flatRef.current) return;
    delete wrapRef.current?.dataset.flat;
    flatRef.current = false;
  };

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  const rotate = useMotionValue(REST_DEG);
  const rotateY = useMotionValue(0);
  const opacity = useMotionValue(1);

  const spring = { type: "spring" as const, stiffness: ROADMAP_FLIP_STIFFNESS, damping: ROADMAP_FLIP_DAMPING, restDelta: 0.01 };

  // Where the card goes when open: the middle of the window, grown to the
  // open width.
  const openTarget = useCallback(() => {
    const wrap = wrapRef.current;
    const front = frontRef.current?.parentElement;
    if (!wrap || !front) return null;
    const w = wrap.getBoundingClientRect();
    const closedW = front.offsetWidth;
    const closedH = front.offsetHeight;
    // The card's untransformed box: under the tape's room at the top.
    const top = w.top + front.offsetTop;
    const left = w.left + front.offsetLeft;
    const ow = openWidth();
    return {
      x: window.innerWidth / 2 - (left + closedW / 2),
      y: window.innerHeight / 2 - (top + closedH / 2),
      scale: ow / closedW,
    };
  }, []);

  // Measure the closed stamp and the open size (and again on resize; if
  // it's open, keep it in the middle).
  useLayoutEffect(() => {
    const measure = () => {
      const front = frontRef.current?.parentElement;
      if (!front) return;
      setSize({ closed: front.offsetWidth, open: openWidth() });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (wrapRef.current) ro.observe(wrapRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  useEffect(() => {
    if (!open || !size) return;
    const t = openTarget();
    if (!t) return;
    x.set(t.x);
    y.set(t.y);
    scale.set(t.scale);
    if (flatRef.current) flatten();
    // Only on a resize; the open itself animates there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);

  const flipTo = useCallback(
    // By default it turns to the left (its left edge going away), the way
    // it leans at rest and the way it peeks on hover, so the lean, the peek
    // and the flip all point the same way (Amy, 2026-12-02).
    (next: boolean, dir = -1) => {
      const t = next ? openTarget() : { x: 0, y: 0, scale: 1 };
      if (!t) return;
      unflat();
      setOpen(next);
      const run = ++flipRun.current;
      if (next) setTaped(false);
      const settled = () => {
        if (run !== flipRun.current) return;
        if (next) flatten();
        else setTaped(true);
      };
      if (reduced) {
        // Fade out, jump, fade in.
        animate(opacity, 0, { duration: ROADMAP_FLIP_FADE_S, ease: EASE_IN }).then(() => {
          x.set(t.x);
          y.set(t.y);
          scale.set(t.scale);
          rotate.set(next ? 0 : REST_DEG);
          rotateY.set(next ? 180 : 0);
          animate(opacity, 1, { duration: ROADMAP_FLIP_FADE_S, ease: EASE_OUT }).then(settled);
        });
        return;
      }
      // One flip each way (Amy, 2026-12-02): open turns it half over;
      // closing turns it straight back the way it came, to the nearest
      // face-up angle, not on round again.
      const now = rotateY.get();
      const target = next ? Math.round(now / 360) * 360 + 180 * dir : Math.round(now / 360) * 360;
      // The turn: a hover peek can take it over once it's back under the
      // mouse, so the tape doesn't wait on it.
      animate(rotateY, target, {
        ...spring,
        restDelta: 0.5,
        onComplete: () => {
          if (!next && run === flipRun.current) rotateY.set(0);
        },
      });
      // The tape comes back once the stamp has landed in its spot: moved,
      // shrunk and tilted back (each counted as done once it's visibly still,
      // half a pixel or degree).
      Promise.all([
        animate(x, t.x, { ...spring, restDelta: 0.5 }),
        animate(y, t.y, { ...spring, restDelta: 0.5 }),
        animate(scale, t.scale, { ...spring, restDelta: 0.002 }),
        animate(rotate, next ? 0 : REST_DEG, { ...spring, restDelta: 0.1 }),
      ]).then(settled);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [openTarget, reduced],
  );

  // Focus follows the face you see; Esc turns it back; the page doesn't
  // scroll behind it.
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        flipTo(false);
        frontRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      }
    };
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, flipTo]);

  // Dragging: the card turns with the pointer.
  const drag = useRef<{ id: number; x0: number; r0: number; moved: boolean } | null>(null);

  // Closed and still, the stamp lays itself flat too (Amy, 2026-12-02: the
  // photo stayed blurry for seconds after it was turned or peeked): just
  // its 2D tilt, no perspective, so the browser draws the photo straight
  // onto the page, sharp, instead of keeping the stretched drawing it made
  // while the card was turning. data-rest (CSS) switches it in the same
  // frame; any turn or move takes it off again first.
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
    const values = [x, y, scale, rotate, rotateY];
    const unrest = () => {
      if (wrapRef.current) delete wrapRef.current.dataset.rest;
    };
    const checkRest = () => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const still =
        !openRef.current &&
        !drag.current?.moved &&
        values.every((v) => !v.isAnimating()) &&
        Math.abs(rotateY.get()) < 0.01 &&
        Math.abs(x.get()) < 0.5 &&
        Math.abs(y.get()) < 0.5 &&
        Math.abs(scale.get() - 1) < 0.002;
      if (still) wrap.dataset.rest = "";
      else unrest();
    };
    // A frame after an animation ends, once framer has let go of it.
    let raf = 0;
    const later = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(checkRest);
    };
    checkRest();
    const offs = values.flatMap((v) => [v.on("animationStart", unrest), v.on("animationComplete", later)]);
    // A drag sets the turn directly (no animation).
    offs.push(rotateY.on("change", (v) => Math.abs(v) >= 0.01 && unrest()));
    return () => {
      cancelAnimationFrame(raf);
      offs.forEach((off) => off());
    };
    // The motion values and refs never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("a, [data-close]")) return;
    drag.current = { id: e.pointerId, x0: e.clientX, r0: rotateY.get(), moved: false };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || reduced) return;
    const dx = e.clientX - d.x0;
    if (!d.moved && Math.abs(dx) < DRAG_SLOP) return;
    if (!d.moved) {
      d.moved = true;
      unflat();
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    rotateY.stop();
    rotateY.set(d.r0 + dx * ROADMAP_FLIP_DRAG_DEG_PER_PX);
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      // A click on the front turns it over (the front's button handles
      // keyboard). Once it's open, clicking the card does nothing: only
      // clicking off it, the ×, or Esc closes it (Amy, 2026-12-02).
      if (!open) flipTo(true);
      return;
    }
    const turned = rotateY.get() - d.r0;
    const dir = turned >= 0 ? 1 : -1;
    if (Math.abs(turned) > 90) {
      flipTo(!open, dir);
    } else {
      // Not far enough: spring back to the face it was on (counted as done,
      // so the stamp can lay flat, once it's visibly still).
      animate(rotateY, d.r0, { ...spring, restDelta: 0.1 });
    }
  };

  // Hovered (mouse), the closed stamp peeks round.
  const peek = (on: boolean) => {
    if (open || reduced || drag.current?.moved) return;
    animate(rotateY, on ? -ROADMAP_FLIP_PEEK_DEG : 0, { ...spring, restDelta: 0.1 });
  };

  // The back, laid out at the open size and scaled down to the stamp.
  const backScale = size ? size.closed / size.open : 1;
  const backBox = size
    ? { width: size.open, height: (size.open * STAMP_H) / STAMP_W, transform: `scale(${backScale})` }
    : { width: "100%", height: "100%" };

  return (
    <>
      {/* "click to learn about me!", with an arrow to the stamp: the way in
       * to the blurb on its back. (The dark covers it while it's open.) */}
      <div className={styles.hint} aria-hidden="true">
        <svg className={styles.hintArrow} width={HINT_W} height={HINT_H} viewBox={`0 0 ${HINT_W} ${HINT_H}`} fill="none">
          {HINT_PATHS.map((d, i) => (
            <path key={i} d={d} stroke="currentColor" strokeWidth={LINE_STROKE_WIDTH} strokeLinecap="round" />
          ))}
        </svg>
        <span className={styles.hintText}>
          click to learn
          <br />
          about me!
        </span>
      </div>
      {/* The page behind darkens while it's open; clicking it turns it back. */}
      <motion.div
        className={styles.flipScrim}
        aria-hidden="true"
        initial={false}
        animate={{ opacity: open ? ROADMAP_SCRIM_OPACITY : 0 }}
        transition={{ duration: ROADMAP_SCRIM_S, ease: open ? EASE_OUT : EASE_IN }}
        style={{ pointerEvents: open ? "auto" : "none" }}
        onClick={() => {
          flipTo(false);
          frontRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
        }}
      />
      <div
        ref={wrapRef}
        className={styles.postcardWrap}
        data-open={open || undefined}
        style={{ "--rest-deg": `${REST_DEG}deg` } as CSSProperties}
      >
        <motion.div
          className={styles.postcard}
          style={{ x, y, scale, rotate, rotateY, opacity, transformPerspective: 1600 }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (drag.current = null)}
          onPointerEnter={(e) => e.pointerType === "mouse" && peek(true)}
          onPointerLeave={(e) => e.pointerType === "mouse" && peek(false)}
        >
          {/* The front: the photo. */}
          <button
            ref={frontRef}
            type="button"
            className={`${styles.stampFace} ${styles.stampFront}`}
            aria-label="Amy's photo. Turn it over to read about her"
            aria-expanded={open}
            tabIndex={open ? -1 : 0}
            onClick={(e) => {
              // Pointer clicks are handled on pointer up; this is the keyboard.
              if (e.detail === 0) flipTo(true);
            }}
          >
            <StampPaper />
            <span className={styles.postcardPhoto}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/about/me-tree.webp" alt="Amy smiling under a yellow autumn tree" draggable={false} />
            </span>
          </button>

          {/* The back: the blurb, on the same paper. */}
          <div className={`${styles.stampFace} ${styles.stampBack}`} aria-hidden={!open}>
            <div className={styles.backBox} style={backBox}>
              <StampPaper />
              <button
                ref={closeRef}
                type="button"
                data-close
                className={styles.backClose}
                aria-label="Turn the photo back over"
                tabIndex={open ? 0 : -1}
                onClick={() => {
                  flipTo(false);
                  frontRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
                }}
              >
                <svg width={CLOSE} height={CLOSE} viewBox={`0 0 ${CLOSE} ${CLOSE}`} fill="none" aria-hidden="true">
                  {CLOSE_PATHS.map((d, i) => (
                    <path key={i} d={d} stroke="currentColor" strokeWidth={LINE_STROKE_WIDTH} strokeLinecap="round" />
                  ))}
                </svg>
              </button>
              <div className={styles.backText}>
                <h2 className={styles.backHeading}>{copy.heading}</h2>
                <p>{copy.paragraphs.intro}</p>
                <p>
                  {copy.paragraphs.perfectionist.before}
                  <em>{copy.paragraphs.perfectionist.emphasis}</em>
                  {copy.paragraphs.perfectionist.after}
                </p>
                <p>
                  {copy.paragraphs.knownAs.intro}
                  {copy.paragraphs.knownAs.bullets.map((bullet) => (
                    <span key={bullet}>
                      <br />- {bullet}
                    </span>
                  ))}
                </p>
                <p>
                  {copy.paragraphs.contact.before}
                  <BlurbLink href={links.linkedin.href} label="LinkedIn" seed={661} open={open} />
                  {copy.paragraphs.contact.betweenLinkedinAndX}
                  <BlurbLink href={links.twitter.href} label="X/Twitter" seed={662} open={open} />
                  {copy.paragraphs.contact.betweenXAndEmail}
                  <BlurbLink href={links.email.href} label="email" seed={663} open={open} />
                  {copy.paragraphs.contact.after}
                </p>
              </div>
            </div>
          </div>
        </motion.div>
        <motion.span
          className={styles.tape}
          aria-hidden="true"
          initial={false}
          animate={{ opacity: taped ? 1 : 0 }}
          transition={{ duration: ROADMAP_FLIP_TAPE_S, ease: EASE_OUT }}
        />
      </div>
    </>
  );
}

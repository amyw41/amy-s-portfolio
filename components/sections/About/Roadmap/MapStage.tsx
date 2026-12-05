"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { geist } from "@/lib/fonts";
import { ROADMAP_MAP, ROADMAP_PIN_POPUP, ROADMAP_STOPS, type RoadmapStop } from "@/lib/roadmap";
import { buildWobblyLinePath, LINE_STROKE_WIDTH } from "@/lib/wobbly";
import {
  EASE_IN,
  EASE_OUT,
  EASE_OVERSHOOT,
  ROADMAP_PIN_POP_S,
  ROADMAP_PIN_HOVER_SCALE,
  ROADMAP_PIN_LIFT_PX,
  ROADMAP_PIN_PRESS_S,
  ROADMAP_PIN_PRESS_SCALE,
  ROADMAP_PIN_SETTLE_S,
  ROADMAP_POPUP_FROM_SCALE,
  ROADMAP_POPUP_IN_S,
  ROADMAP_POPUP_OUT_S,
  ROADMAP_ROUTE_DELAY_S,
  ROADMAP_ROUTE_DRAW_S,
  ROADMAP_SCRIM_OPACITY,
  ROADMAP_SCRIM_S,
  slowTransition,
} from "@/lib/motion";
import { MAP_H, MAP_SHAPES, MAP_W, PAPER_H, PAPER_PATH, PAPER_W, ROUTE_PATH, STOP_ROUTE_T } from "./mapDrawing";
import styles from "./Roadmap.module.css";

// The route is drawn at one steady pace (linear), like a pen moving along
// it, so it reaches each stop at that stop's share of the route; each pin
// pops up just as the route gets there.

const PIN_DELAYS = STOP_ROUTE_T.map((t, i) =>
  i === 0 ? ROADMAP_ROUTE_DELAY_S - ROADMAP_PIN_POP_S * 0.4 : ROADMAP_ROUTE_DELAY_S + t * ROADMAP_ROUTE_DRAW_S - ROADMAP_PIN_POP_S * 0.4,
);

// ---------- the pins ----------

// Each pin is a real red pushpin (a photo, public/images/about/pin.png),
// seen from above, PIN_D across, centred on its spot, with its own soft
// shadow (an element of its own, so it can move with the pin's height).
const PIN_D = 12;
const PIN_SRC = "/images/about/pin.png";

// The popup's close ×.
const CLOSE = 16;
const CLOSE_PATHS = [
  buildWobblyLinePath(641, [2, 2], [CLOSE - 2, CLOSE - 2], 0.2),
  buildWobblyLinePath(642, [CLOSE - 2, 2], [2, CLOSE - 2], 0.2),
];

const PIN_VARS = { "--pin-d": `${PIN_D}px` } as CSSProperties;

// ---------- pieces ----------

function Pin({
  stop,
  index,
  grown,
  open,
  reduced,
  onHover,
  onActivate,
  pinRef,
}: {
  stop: RoadmapStop;
  index: number;
  grown: boolean;
  open: boolean;
  reduced: boolean;
  onHover: (id: string | null) => void;
  onActivate: (id: string, pointer: string) => void;
  pinRef: (el: HTMLButtonElement | null) => void;
}) {
  const pointer = useRef("mouse");
  const side = stop.label ?? "right";
  // The first time it comes to rest is the landing (with its delay and its
  // squash); after that, rest is just the way back from a hover or press.
  const [landed, setLanded] = useState(reduced);
  const settle = { duration: ROADMAP_PIN_SETTLE_S, ease: EASE_OUT };
  const pop = slowTransition({ duration: ROADMAP_PIN_POP_S, ease: EASE_OVERSHOOT, delay: PIN_DELAYS[index] });
  // The pin pops up out of the paper at its spot (from nothing, a little
  // overshoot) as the route reaches it; hovered it lifts, pressed it's
  // pushed in.
  const ball = {
    drop: { scale: 0, y: 0, opacity: 0 },
    rest: { scale: 1, y: 0, opacity: 1, transition: landed ? settle : pop },
    lift: { scale: ROADMAP_PIN_HOVER_SCALE, y: -ROADMAP_PIN_LIFT_PX, opacity: 1, transition: settle },
    press: { scale: ROADMAP_PIN_PRESS_SCALE, y: 0, opacity: 1, transition: { duration: ROADMAP_PIN_PRESS_S, ease: EASE_OUT } },
  };
  // Its shadow grows in with it.
  const shadow = {
    drop: { scale: 0, x: -3, y: 3, opacity: 0 },
    rest: { scale: 1, x: -3, y: 3, opacity: 1, transition: landed ? settle : pop },
    lift: { scale: 1.35, x: -6, y: 7, opacity: 0.6, transition: settle },
    press: { scale: 0.85, x: -1.5, y: 1.5, opacity: 1, transition: { duration: ROADMAP_PIN_PRESS_S, ease: EASE_OUT } },
  };
  return (
    <div
      className={styles.pinSpot}
      style={{ left: `${stop.x}%`, top: `${stop.y}%`, zIndex: grown ? 3 : 2 }}
      data-grown={grown || undefined}
      data-side={side}
    >
      <motion.button
        ref={pinRef}
        type="button"
        className={styles.pin}
        data-pin
        data-open={open || undefined}
        aria-label={`${stop.place}: ${stop.marker.caption}`}
        aria-haspopup={ROADMAP_PIN_POPUP ? "dialog" : undefined}
        data-popup={ROADMAP_PIN_POPUP || undefined}
        tabIndex={ROADMAP_PIN_POPUP ? undefined : -1}
        aria-hidden={ROADMAP_PIN_POPUP ? undefined : true}
        initial={reduced ? false : "drop"}
        animate={grown ? "lift" : "rest"}
        whileTap={reduced || !ROADMAP_PIN_POPUP ? undefined : "press"}
        onAnimationComplete={(def) => def === "rest" && setLanded(true)}
        onPointerDown={(e: PointerEvent) => (pointer.current = e.pointerType)}
        onPointerEnter={(e: PointerEvent) => e.pointerType === "mouse" && onHover(stop.id)}
        onPointerLeave={(e: PointerEvent) => e.pointerType === "mouse" && onHover(null)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && onHover(stop.id)}
        onBlur={() => onHover(null)}
        onClick={(e) => {
          e.stopPropagation();
          // A keyboard click (detail 0) acts like the mouse: it opens.
          onActivate(stop.id, e.detail === 0 ? "mouse" : pointer.current);
          pointer.current = "mouse";
        }}
      >
        <motion.span className={styles.pinShadow} variants={shadow} aria-hidden="true" />
        <motion.img className={styles.pinBall} src={PIN_SRC} alt="" draggable={false} variants={ball} />
      </motion.button>
      <motion.span
        className={styles.pinText}
        aria-hidden="true"
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={slowTransition({ duration: 0.3, ease: EASE_OUT, delay: PIN_DELAYS[index] + ROADMAP_PIN_POP_S * 0.5 })}
      >
        {/* Just the place: nothing more comes up on hover (Amy, 2026-12-02). */}
        <span className={styles.pinLabel}>{stop.place}</span>
      </motion.span>
    </div>
  );
}

/** The popup: in the middle of the window over the darkened page, with a
 * stop's story and photos. */
function Popup({ stop, reduced, onClose }: { stop: RoadmapStop; reduced: boolean; onClose: () => void }) {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [stop.id]);
  return (
    <div className={`${geist.variable} ${styles.popupLayer}`}>
      <motion.div
        className={styles.scrim}
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: ROADMAP_SCRIM_OPACITY, transition: slowTransition({ duration: ROADMAP_SCRIM_S, ease: EASE_OUT }) }}
        exit={{ opacity: 0, transition: slowTransition({ duration: ROADMAP_SCRIM_S, ease: EASE_IN }) }}
      />
      <motion.section
        className={styles.popup}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: ROADMAP_POPUP_FROM_SCALE }}
        animate={{ opacity: 1, scale: 1, transition: slowTransition({ duration: ROADMAP_POPUP_IN_S, ease: EASE_OUT }) }}
        exit={reduced ? { opacity: 0 } : { opacity: 0, scale: ROADMAP_POPUP_FROM_SCALE, transition: slowTransition({ duration: ROADMAP_POPUP_OUT_S, ease: EASE_IN }) }}
      >
        <button type="button" className={styles.popupClose} onClick={onClose} aria-label="Close">
          <svg width={CLOSE} height={CLOSE} viewBox={`0 0 ${CLOSE} ${CLOSE}`} fill="none" aria-hidden="true">
            {CLOSE_PATHS.map((d, i) => (
              <path key={i} d={d} stroke="currentColor" strokeWidth={LINE_STROKE_WIDTH} strokeLinecap="round" />
            ))}
          </svg>
        </button>
        <h2 id={headingId} ref={headingRef} tabIndex={-1} className={styles.popupTitle}>
          {stop.place}
        </h2>
        <p className={styles.popupWhen}>{stop.when}</p>
        {stop.panel.paragraphs.map((p) => (
          <p key={p} className={styles.popupParagraph}>
            {p}
          </p>
        ))}
        {stop.panel.photos.length > 0 && (
          <div className={styles.popupPhotos}>
            {stop.panel.photos.map((photo) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={photo.src} src={photo.src} alt={photo.alt} draggable={false} />
            ))}
          </div>
        )}
      </motion.section>
    </div>
  );
}

// ---------- the map ----------

/**
 * The map on its torn paper (the placeholder drawing, or Amy's own once
 * ROADMAP_MAP is set), the dashed route drawing itself in from stop to
 * stop, a pin on each stop. Hovering (or focusing) a pin grows it, its head
 * opening onto the stop's photo, with its caption under the label; clicking
 * it opens the stop's popup in the middle of the window over the darkened
 * page. On touch, the first tap does the hover's job and a second opens the
 * popup. Esc, ×, or clicking the dark closes it.
 */
export default function MapStage() {
  const reduced = useReducedMotion() ?? false;
  const [hovered, setHovered] = useState<string | null>(null);
  const [touchShown, setTouchShown] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const pinEls = useRef(new Map<string, HTMLButtonElement>());
  const maskId = useId().replace(/:/g, "");
  // On the client (where <body> exists to portal the popup into).
  const isClient = useSyncExternalStore(
    () => () => { },
    () => true,
    () => false,
  );

  // No popup (lib/roadmap.ts ROADMAP_PIN_POPUP), no hover either: the pins
  // just sit there.
  const grownId = ROADMAP_PIN_POPUP ? (hovered ?? touchShown) : null;
  const openStop = ROADMAP_STOPS.find((s) => s.id === openId);

  const close = () => {
    const id = openId;
    setOpenId(null);
    if (id) pinEls.current.get(id)?.focus({ preventScroll: true });
  };

  // While the popup is open: Esc closes it, and the page behind doesn't
  // scroll.
  useEffect(() => {
    if (!openId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpenId(null);
      pinEls.current.get(openId)?.focus({ preventScroll: true });
    };
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [openId]);

  const activate = (id: string, pointer: string) => {
    if (!ROADMAP_PIN_POPUP) {
      // No popup for now: a tap on touch just lifts the pin (or drops it).
      if (pointer !== "mouse") setTouchShown(touchShown === id ? null : id);
      return;
    }
    if (pointer !== "mouse" && touchShown !== id) {
      // Touch: the first tap does the hover's job.
      setTouchShown(id);
      return;
    }
    setTouchShown(null);
    setHovered(null);
    setOpenId(id);
  };

  const routeTransition = slowTransition({ duration: ROADMAP_ROUTE_DRAW_S, ease: "linear" as const, delay: ROADMAP_ROUTE_DELAY_S });

  return (
    <div className={styles.paper} style={PIN_VARS} onClick={() => setTouchShown(null)}>
      {/* The paper the map is drawn on: its squiggly, softly torn edge
       * and rounded corners give it personality, and its bottom right
       * corner curls up. */}
      <svg className={styles.paperSvg} viewBox={`0 0 ${PAPER_W} ${PAPER_H}`} preserveAspectRatio="none" aria-hidden="true">
        <path className={styles.paperFill} d={PAPER_PATH} strokeWidth={LINE_STROKE_WIDTH} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {/* A strip of the stamp's masking tape across the paper's top right
       * corner, holding it to the page like the stamp (Amy, 2026-12-03). */}
      <span className={styles.mapTape} aria-hidden="true" />
      <div className={styles.mapBox}>
        {/* The title, on the paper, centred at the top (Amy, 2026-12-02). */}
        <h1 className={styles.title}>{"Where I've been"}</h1>
        {/* The map drawing: Amy's own image, or the placeholder. */}
        {ROADMAP_MAP ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className={styles.mapImage} src={ROADMAP_MAP.src} alt={ROADMAP_MAP.alt} draggable={false} />
        ) : (
          <svg className={styles.mapSvg} viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden="true">
            {MAP_SHAPES.map((p, i) => (
              <path
                key={i}
                d={p.d}
                fill={p.fill ?? "none"}
                stroke={p.ink ? "currentColor" : "none"}
                strokeWidth={p.ink}
                strokeDasharray={p.dash}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
        )}

        {/* The route: a dashed line, revealed by a solid one drawn along it
         * in a mask, so it appears as the pen passes. */}
        <svg className={styles.routeSvg} viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden="true">
          <defs>
            <mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={MAP_W} height={MAP_H}>
              <motion.path
                d={ROUTE_PATH}
                fill="none"
                stroke="#fff"
                strokeWidth={16}
                strokeLinecap="round"
                initial={reduced ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={routeTransition}
              />
            </mask>
          </defs>
          <path className={styles.route} d={ROUTE_PATH} mask={`url(#${maskId})`} vectorEffect="non-scaling-stroke" />
        </svg>

        {ROADMAP_STOPS.map((stop, i) => (
          <Pin
            key={stop.id}
            stop={stop}
            index={i}
            grown={grownId === stop.id}
            open={openId === stop.id}
            reduced={reduced}
            onHover={setHovered}
            onActivate={activate}
            pinRef={(el) => {
              if (el) pinEls.current.set(stop.id, el);
              else pinEls.current.delete(stop.id);
            }}
          />
        ))}
      </div>

      {/* Portalled to <body>: the paper is turned, and a transformed
       * ancestor would trap the fixed popup inside it. */}
      {isClient &&
        createPortal(
          <AnimatePresence>{openStop && <Popup key="popup" stop={openStop} reduced={reduced} onClose={close} />}</AnimatePresence>,
          document.body,
        )}
    </div>
  );
}

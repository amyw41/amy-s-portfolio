"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAnimate, usePresence, useReducedMotion, type AnimationPlaybackControls } from "framer-motion";
import styles from "./Home.module.css";
import JarStage from "@/components/sections/Hero/JarStage";
import ScrollHint from "./ScrollHint";
import { JAR_ITEMS } from "@/components/sections/Hero/items.manifest";
import { LAYER_ORDER } from "@/components/sections/Hero/jar-layout";
import {
  EASE_IN,
  EASE_OUT,
  JAR_ANTICIPATE_PX,
  JAR_ANTICIPATE_S,
  JAR_ANTICIPATE_SCALE_Y,
  JAR_DROP_IN_S,
  JAR_POP_IN_PX,
  JAR_POP_IN_S,
  JAR_POP_IN_SCALE,
  JAR_LOAD_CLINKS,
  JAR_DROP_OUT_S,
  JAR_ITEMS_DELAY_MS,
  JAR_JOSTLE_STRENGTH,
  JAR_LAND_S,
  JAR_LAND_SCALE_X,
  JAR_LAND_SCALE_Y,
  JAR_MOVES_STOP_MOTION,
  JAR_RETURN_S,
  SCROLL_HINT_DELAY_S,
  slowMs,
  stopMotion,
} from "@/lib/motion";

/** The jar's easing: smooth at the display's frame rate, or stepped on the
 * STOP_MOTION_FPS clock when JAR_MOVES_STOP_MOTION is on. */
function jarEase(ease: readonly [number, number, number, number], durationS: number) {
  return JAR_MOVES_STOP_MOTION ? stopMotion(ease, durationS) : ease;
}

/** Seconds, scaled by ?slow. */
const slowS = (s: number) => slowMs(s * 1000) / 1000;

interface JarViewProps {
  /** Arriving from work mode: drop in from above and land before the items
   * fall in. False on first load, where the jar is simply there. */
  entering: boolean;
  /** Case study hovered in the sidebar — see JarStage's isolatedId. */
  isolatedId: string | null;
  /** Told whether the jar has fully arrived (landed, items in). Home uses it
   * to only play the clink when leaving a settled jar. */
  onSettledChange?: (settled: boolean) => void;
  /** The "scroll down!" doodle beside the jar was clicked: go to the work. */
  onHintActivate?: () => void;
  /** An item hit the jar's glass (strength 0-1) — see JarStage's onImpact.
   * Home plays the clink. */
  onImpact?: (strength: number) => void;
  /** The pile has settled: the clinks stop. */
  onImpactsEnd?: () => void;
  /** Keep the items from falling in yet (the intro is still drawing). */
  holdItems?: boolean;
  /** The page's load-in (with `entering`): before the jar drops, get the
   * fall ready out of sight, at rest (decoding the items and working out the
   * whole fall the first time takes a moment), so the drop, the items and
   * the landing squash then run in one go with no pause. `onLoadInStart`
   * fires as the drop begins, so the rest of the page comes in with it. */
  loadIn?: boolean;
  onLoadInStart?: () => void;
  /** Phones: the items fall in from above, past the star and the intro
   * (marked data-jar-cover-text), some in front of the words and some behind
   * (COVER_TEXT_Z). The jar itself doesn't drop in: it fades up where it
   * sits (JAR_POP_IN_*). No landing squash: it would carry the words with it. */
  coverText?: boolean;
}

/** Phones' falling items and the words above the jar (Amy, 2026-12-02): the
 * pile's back layers (the flat cards, the mirror, the bottle, the chips, the
 * skullpanda) pass behind the words, and from the rabbit on (the small
 * objects at the front of LAYER_ORDER) in front, so the pile's own order
 * never changes and the words stay readable. */
const COVER_TEXT_Z = LAYER_ORDER.indexOf("rabbit");

/** Fully off the stage, above or below: the view is the stage's own height,
 * so translating it by just over 100% clears it either way. */
const OFF_STAGE = "110%";

/**
 * Jar mode's stage, with the jar's cartoon moves (brief Part 2.4). They run
 * smooth; JAR_MOVES_STOP_MOTION puts them back on the stepped
 * STOP_MOTION_FPS clock (jarEase).
 *
 * Arriving (work → jar, once the grid has gone): drops in from above and,
 * the moment it stops, lets the items spawn and fall (JarStage's `start`) —
 * useJarPhysics measures the jar's position on screen, so it mustn't run
 * while the jar is mid-drop or squashed. Once they exist it lands with a
 * squash and springs back while they fall in.
 *
 * Leaving (jar → work, via AnimatePresence + usePresence):
 * - settled jar (landed, items in): kicks the items up (jostle) so they
 *   knock around inside, lifts and squashes for a beat of anticipation,
 *   then accelerates down out of the stage;
 * - not settled yet (still dropping in, or landed but items not in): every
 *   queued step is cancelled — the item spawn included, so no items ever
 *   appear — and it skips its exit: gone at once, so work comes straight in.
 *
 * Coming back mid-exit (jar clicked again before it's gone): the exit stops
 * and the jar rises back into place from where it is, then carries on as
 * if it had never left.
 *
 * Reduced motion: plain fades, items appear already settled.
 */
export default function JarView({
  entering,
  isolatedId,
  onSettledChange,
  onHintActivate,
  onImpact,
  onImpactsEnd,
  holdItems = false,
  loadIn = false,
  onLoadInStart,
  coverText = false,
}: JarViewProps) {
  const reduced = useReducedMotion() ?? false;
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const jostleRef = useRef<((strength: number) => void) | null>(null);
  const [isPresent, safeToRemove] = usePresence();
  // The load-in warms the physics first (at rest, hidden), so it starts on.
  const warmFirst = entering && loadIn && !reduced;
  const [start, setStart] = useState(!entering || warmFirst);
  const [warming, setWarming] = useState(warmFirst);
  // Resolved by JarStage's onWarm (same pattern as itemsReady below).
  const warmDoneRef = useRef(false);
  const warmWaitersRef = useRef<(() => void)[]>([]);
  const warmed = () =>
    warmDoneRef.current ? Promise.resolve() : new Promise<void>((resolve) => warmWaitersRef.current.push(resolve));
  const handleWarm = useCallback(() => {
    warmDoneRef.current = true;
    warmWaitersRef.current.forEach((resolve) => resolve());
    warmWaitersRef.current = [];
  }, []);

  // Every animation still running, so any of them can be stopped mid-way.
  const runningRef = useRef<AnimationPlaybackControls[]>([]);
  // Bumped whenever the current sequence is superseded (leave, return);
  // a sequence checks it after every await and bails if it's stale.
  const sequenceRef = useRef(0);
  const landedRef = useRef(!entering);
  const itemsReadyRef = useRef(false);
  // Resolved by JarStage's onReady: the arrival waits on it before the
  // landing squash.
  const readyWaitersRef = useRef<(() => void)[]>([]);
  const itemsReady = () =>
    itemsReadyRef.current ? Promise.resolve() : new Promise<void>((resolve) => readyWaitersRef.current.push(resolve));
  const leavingRef = useRef(false);
  // Landed (in place, at rest), for coverText's words.
  const [landed, setLanded] = useState(!entering);

  const run = (...args: Parameters<typeof animate>) => {
    const controls = (animate as (...a: Parameters<typeof animate>) => AnimationPlaybackControls)(...args);
    runningRef.current.push(controls);
    return controls;
  };
  const stopAll = () => {
    runningRef.current.forEach((c) => c.stop());
    runningRef.current = [];
  };
  // The "scroll down!" doodle: drawn on a beat after the jar has settled,
  // gone the moment it starts leaving.
  const [hintShown, setHintShown] = useState(false);
  const hintTimerRef = useRef<number | undefined>(undefined);
  const syncHint = (settled: boolean) => {
    window.clearTimeout(hintTimerRef.current);
    if (settled) hintTimerRef.current = window.setTimeout(() => setHintShown(true), slowMs(SCROLL_HINT_DELAY_S * 1000));
    else setHintShown(false);
  };
  useEffect(() => () => window.clearTimeout(hintTimerRef.current), []);
  const reportSettled = () => {
    const settled = landedRef.current && itemsReadyRef.current && !leavingRef.current;
    onSettledChange?.(settled);
    syncHint(settled);
  };
  // Stable, so the memoised JarStage doesn't re-render (all 13 items) every
  // time this view does — e.g. the moment it starts leaving.
  const handleReady = useCallback(() => {
    itemsReadyRef.current = true;
    readyWaitersRef.current.forEach((resolve) => resolve());
    readyWaitersRef.current = [];
    const settled = landedRef.current && itemsReadyRef.current && !leavingRef.current;
    onSettledChange?.(settled);
    // Only ever shows it from here (the timer's setState is stable); hiding
    // goes through reportSettled.
    if (settled) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = window.setTimeout(() => setHintShown(true), slowMs(SCROLL_HINT_DELAY_S * 1000));
    }
  }, [onSettledChange]);

  // Arriving.
  useEffect(() => {
    if (!entering) return;
    const seq = sequenceRef.current;
    (async () => {
      if (reduced) {
        onLoadInStart?.();
        await run(scope.current, { opacity: [0, 1] }, { duration: 0.2 });
      } else {
        if (warmFirst) {
          await warmed();
          if (seq !== sequenceRef.current) return;
          // Ready: stop the warm-up run and drop the jar in from above.
          setStart(false);
          setWarming(false);
          if (coverText) scope.current.style.opacity = "0";
          scope.current.style.visibility = "";
        }
        onLoadInStart?.();
        if (coverText) {
          // Phones: no drop. The jar fades up where it sits, then the items
          // fall in.
          const popS = slowS(JAR_POP_IN_S);
          await run(
            scope.current,
            { opacity: [0, 1], y: [JAR_POP_IN_PX, 0], scale: [JAR_POP_IN_SCALE, 1] },
            { duration: popS, ease: EASE_OUT },
          );
        } else {
          const dropS = slowS(JAR_DROP_IN_S);
          await run(scope.current, { y: [`-${OFF_STAGE}`, "0%"], opacity: [1, 1] }, { duration: dropS, ease: jarEase(EASE_IN, dropS) });
        }
        if (seq !== sequenceRef.current) return;
        setLanded(true);
        // The items start the moment the jar stops (useJarPhysics measures
        // it now, at rest), and the landing squash plays as they fall in.
        setStart(true);
        await itemsReady();
        if (seq !== sequenceRef.current) return;
        const landS = slowS(JAR_LAND_S);
        if (wrapperRef.current && !coverText) {
          await run(
            wrapperRef.current,
            { scaleX: [1, JAR_LAND_SCALE_X, 1], scaleY: [1, JAR_LAND_SCALE_Y, 1] },
            { duration: landS, times: [0, 0.3, 1], ease: jarEase(EASE_OUT, landS) },
          );
        }
      }
      if (seq !== sequenceRef.current) return;
      landedRef.current = true;
      setStart(true);
      reportSettled();
    })();
    // Runs once, on mount — `entering` is fixed for this view's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Leaving, and coming back mid-exit.
  useEffect(() => {
    if (!isPresent) {
      leavingRef.current = true;
      reportSettled();
      const seq = ++sequenceRef.current;
      stopAll();
      const settled = landedRef.current && itemsReadyRef.current;
      (async () => {
        if (reduced) {
          await run(scope.current, { opacity: 0 }, { duration: 0.2 });
        } else if (!settled) {
          // Interrupted arrival: call off the item spawn and skip ahead —
          // hidden at once, so work mode comes straight in.
          setStart(false);
          await run(scope.current, { opacity: 0 }, { duration: 0 });
        } else {
          jostleRef.current?.(JAR_JOSTLE_STRENGTH);
          const anticipateS = slowS(JAR_ANTICIPATE_S);
          if (wrapperRef.current) {
            await run(
              wrapperRef.current,
              { y: -JAR_ANTICIPATE_PX, scaleY: JAR_ANTICIPATE_SCALE_Y },
              { duration: anticipateS, ease: jarEase(EASE_OUT, anticipateS) },
            );
            if (seq !== sequenceRef.current) return;
            // Un-squash as it starts to fall.
            run(wrapperRef.current, { scaleY: 1 }, { duration: anticipateS, ease: jarEase(EASE_OUT, anticipateS) });
          }
          const dropS = slowS(JAR_DROP_OUT_S);
          await run(scope.current, { y: OFF_STAGE }, { duration: dropS, ease: jarEase(EASE_IN, dropS) });
        }
        // Only let go if nothing superseded the exit (e.g. jar clicked again).
        if (seq === sequenceRef.current) safeToRemove?.();
      })();
      return;
    }

    if (!leavingRef.current) return;
    // Back before the exit finished: rise back into place from wherever the
    // jar is, then carry on — spawning the items if the exit had cancelled
    // them.
    leavingRef.current = false;
    const seq = ++sequenceRef.current;
    stopAll();
    (async () => {
      const returnS = slowS(JAR_RETURN_S);
      if (wrapperRef.current) run(wrapperRef.current, { y: 0, scaleX: 1, scaleY: 1 }, { duration: returnS, ease: EASE_OUT });
      await run(scope.current, { y: "0%", opacity: 1 }, { duration: reduced ? 0 : returnS, ease: EASE_OUT });
      if (seq !== sequenceRef.current) return;
      landedRef.current = true;
      setStart(true);
      reportSettled();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPresent]);

  useEffect(() => () => onSettledChange?.(false), [onSettledChange]);

  // coverText: once the jar is in place, a copy of the words above it is
  // laid exactly over them inside this view, at COVER_TEXT_Z among the
  // items (the real words sit outside the jar's layers, so they can't be
  // between them). The real words stay for reading, links and clicks, just
  // see-through, so the text isn't drawn twice.
  useEffect(() => {
    const view = scope.current;
    if (!coverText || !landed || reduced || !view) return;
    const originals = [...document.querySelectorAll<HTMLElement>("[data-jar-cover-text]")];
    if (!originals.length) return;
    const layer = document.createElement("div");
    layer.className = styles.coverTextLayer;
    layer.style.zIndex = String(COVER_TEXT_Z);
    layer.setAttribute("aria-hidden", "true");
    layer.inert = true;
    const copies = originals.map((original) => {
      const copy = original.cloneNode(true) as HTMLElement;
      copy.removeAttribute("data-jar-cover-text");
      layer.appendChild(copy);
      return copy;
    });
    const place = () => {
      const at = view.getBoundingClientRect();
      originals.forEach((original, i) => {
        const box = original.getBoundingClientRect();
        const cs = getComputedStyle(original);
        Object.assign(copies[i].style, {
          position: "absolute",
          left: `${box.left - at.left}px`,
          top: `${box.top - at.top}px`,
          width: `${box.width}px`,
          margin: "0",
          font: cs.font,
          letterSpacing: cs.letterSpacing,
          color: cs.color,
          transform: "none",
          opacity: "1",
          transition: "none",
        });
      });
    };
    place();
    // First, so an item on the same layer still goes in front.
    view.prepend(layer);
    originals.forEach((original) => original.style.setProperty("opacity", "0"));
    view.setAttribute("data-cover-landed", "");
    const ro = new ResizeObserver(place);
    ro.observe(view);
    originals.forEach((original) => ro.observe(original));
    return () => {
      ro.disconnect();
      layer.remove();
      originals.forEach((original) => original.style.removeProperty("opacity"));
      view.removeAttribute("data-cover-landed");
    };
    // scope is a stable ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coverText, landed, reduced]);

  return (
    <div
      ref={scope}
      className={styles.jarView}
      // Start where the arrival begins, so there's no flash of the jar in
      // place before the first animation frame.
      // The load-in's warm-up measures the jar at rest, so it waits there,
      // hidden, until the drop.
      style={
        entering
          ? reduced
            ? { opacity: 0 }
            : warmFirst
              ? { visibility: "hidden", ...(coverText ? { transformOrigin: "50% 100%" } : null) }
              : coverText
                ? { opacity: 0, transformOrigin: "50% 100%" }
                : { transform: `translateY(-${OFF_STAGE})` }
          : undefined
      }
    >
      {/* data-intro-jar: marks the jar (handy for tests and debugging). */}
      <div ref={wrapperRef} className={`${styles.jarWrapper} ${coverText ? styles.jarWrapperFlat : ""}`} data-intro-jar>
        {/* Unmounted (not hidden) in work mode: useJarPhysics sizes
         * everything off this box's measured width, and a hidden
         * (display:none) box measures 0 — remounting rebuilds the world
         * cleanly and the items fall in again. */}
        <JarStage
          items={JAR_ITEMS}
          projectsOn={false}
          favouritesOn={false}
          isolatedId={isolatedId}
          start={start && !holdItems}
          jostleRef={jostleRef}
          // Home never highlights a category, so no item is ever bordered.
          outlines={false}
          entranceDelayMs={JAR_ITEMS_DELAY_MS}
          skipOffscreenFall
          onReady={handleReady}
          // The same fixed run of clinks every time the items fall in (the
          // load-in and every return from the work).
          clinkPattern={JAR_LOAD_CLINKS}
          warmOnly={warming}
          onWarm={handleWarm}
          onImpact={onImpact}
          onImpactsEnd={onImpactsEnd}
        />
        <ScrollHint shown={hintShown} onActivate={() => onHintActivate?.()} />
      </div>
    </div>
  );
}

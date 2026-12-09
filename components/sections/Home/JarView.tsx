"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAnimate, usePresence, useReducedMotion, type AnimationPlaybackControls } from "framer-motion";
import styles from "./Home.module.css";
import JarStage from "@/components/sections/Hero/JarStage";
import ScrollHint from "./ScrollHint";
import { JAR_ITEMS } from "@/components/sections/Hero/items.manifest";
import {
  EASE_IN,
  EASE_OUT,
  JAR_ANTICIPATE_PX,
  JAR_ANTICIPATE_S,
  JAR_ANTICIPATE_SCALE_Y,
  JAR_DROP_IN_S,
  JAR_DROP_STEADY_FRAMES,
  JAR_DROP_STEADY_FRAME_MS,
  JAR_DROP_STEADY_MAX_MS,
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

/** Resolves once frames are coming smoothly (JAR_DROP_STEADY_FRAMES in a
 * row, each under JAR_DROP_STEADY_FRAME_MS), or after JAR_DROP_STEADY_MAX_MS.
 * The load-in's drop waits on it, so a stall from something painting for the
 * first time (the caption's foil) passes while the jar is still hidden. */
function steadyFrames(): Promise<void> {
  return new Promise((resolve) => {
    const startedAt = performance.now();
    let last = startedAt;
    let streak = 0;
    const tick = (now: number) => {
      streak = now - last < JAR_DROP_STEADY_FRAME_MS ? streak + 1 : 0;
      last = now;
      if (streak >= JAR_DROP_STEADY_FRAMES || now - startedAt > JAR_DROP_STEADY_MAX_MS) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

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
  /** Phones: the jar doesn't drop in; it fades up where it sits
   * (JAR_POP_IN_*), with no landing squash, then the items fall in. */
  popIn?: boolean;
}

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
  popIn = false,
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
          await steadyFrames();
          if (seq !== sequenceRef.current) return;
          // Ready: stop the warm-up run and drop the jar in from above.
          setStart(false);
          setWarming(false);
          if (popIn) scope.current.style.opacity = "0";
          // Already above the stage before it's shown: steadyFrames resolves
          // inside a frame, so the drop's own first frame only comes on the
          // next one, and the jar flashed at rest in between (2026-12-09).
          else scope.current.style.transform = `translateY(-${OFF_STAGE})`;
          scope.current.style.visibility = "";
        }
        onLoadInStart?.();
        if (popIn) {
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
        // The items start the moment the jar stops (useJarPhysics measures
        // it now, at rest), and the landing squash plays as they fall in.
        setStart(true);
        await itemsReady();
        if (seq !== sequenceRef.current) return;
        const landS = slowS(JAR_LAND_S);
        if (wrapperRef.current && !popIn) {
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
              ? { visibility: "hidden", ...(popIn ? { transformOrigin: "50% 100%" } : null) }
              : popIn
                ? { opacity: 0, transformOrigin: "50% 100%" }
                : { transform: `translateY(-${OFF_STAGE})` }
          : undefined
      }
    >
      {/* data-intro-jar: marks the jar (handy for tests and debugging). */}
      <div ref={wrapperRef} className={styles.jarWrapper} data-intro-jar>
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
          // Phones: an item dragged out falls down the page in view, never
          // off the side (Amy, 2026-12-03).
          keepInWindow={popIn}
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

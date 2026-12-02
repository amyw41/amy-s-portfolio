"use client";

import { useSyncExternalStore } from "react";

/** The phone layout (Home.module.css's 1071px breakpoint): the jar on top,
 * everything else under it in one scrolling page, no jar / work switch. */
const PHONE_QUERY = "(max-width: 1071px)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(PHONE_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** Whether the window is phone-sized. False on the server and the first
 * render (the desktop markup), then the real answer. */
export function useIsPhone(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
}

export function isPhoneNow(): boolean {
  return typeof window !== "undefined" && window.matchMedia(PHONE_QUERY).matches;
}

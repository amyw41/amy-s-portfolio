"use client";

import type { CSSProperties } from "react";
import { MESH_TOGGLE_MS } from "@/lib/motion";
import styles from "./MeshDemo.module.css";

/**
 * A two-way toggle for CyberSea's 3D demo, in the CyberSea project's own
 * style (2026-12-02, Amy: on/off switches read as harder): both choices
 * side by side in one square-cornered box with a white/30% outline, the
 * chosen one filled blue (#3b82f6, white text), the other white/50%. The
 * blue slides across to the one you pick over MESH_TOGGLE_MS. Labels in the
 * panel's mono, 14px / -0.6px, uppercase.
 */
export default function ModelSwitch<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [{ value: T; text: string }, { value: T; text: string }];
  onChange: (value: T) => void;
}) {
  const second = value === options[1].value;
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={styles.toggle}
      data-second={second || undefined}
      style={{ "--toggle-ms": `${MESH_TOGGLE_MS}ms` } as CSSProperties}
    >
      <span className={styles.toggleFill} aria-hidden="true" />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={styles.toggleOption}
          onClick={() => onChange(o.value)}
        >
          {o.text}
        </button>
      ))}
    </div>
  );
}

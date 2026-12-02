"use client";

import { memo, useId, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type PointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { ChevronDown } from "lucide-react";
import styles from "./Sidebar.module.css";
import { content } from "@/lib/content";
import { PROJECTS } from "@/lib/projects";
import {
  ARROW_HOVER_DEG,
  CHEVRON_OPEN_DEG,
  CHEVRON_TURN_S,
  DROPDOWN_CLOSE_S,
  DROPDOWN_ITEM_DROP_PX,
  DROPDOWN_ITEM_STAGGER_S,
  DROPDOWN_OPEN_S,
  OVAL_DRAW_S,
  slowTransition,
  FOOTER_CREDIT_SHIFT_MS,
} from "@/lib/motion";
import { buildWobblyLinePath, buildWobblyPillPath, LINE_STROKE_WIDTH, PILL_VIEW_BOX } from "@/lib/wobbly";
import BuzzPath from "@/components/ui/BuzzPath";
import { useCaseZoom } from "@/components/ui/CaseZoom";
import { FoilGlow, FoilText, foilHostLight, foilHostText, useFoil } from "@/components/ui/Foil";
import StarLogo from "@/components/ui/StarLogo/StarLogo";

const copy = content.en.sidebar;
const links = content.en.footer.links;

export type HomeMode = "jar" | "work";

interface SidebarProps {
  /** The case study being hovered/focused in Works (its slug), or null. */
  onCaseFocus: (id: string | null) => void;
}

// X, LinkedIn, and Mail marks — drawn flush to their bottom bounding box so
// all three share an identical bottom baseline. Both fill/stroke with currentColor
// so the row stays plain black.
function XIcon() {
  return (
    <svg viewBox="1.25 2.25 21.6 19.5" width="16.6" height="15" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg viewBox="3.42 3.5 16.08 16.0" width="15.1" height="15" fill="currentColor" aria-hidden="true">
      <path d="M5.34 3.5a1.92 1.92 0 1 1 0 3.84 1.92 1.92 0 0 1 0-3.84zM3.68 8.9h3.32v10.6H3.68zM9.08 8.9h3.18v1.45h.05c.44-.84 1.53-1.73 3.16-1.73 3.38 0 4 2.22 4 5.11v5.77h-3.32v-5.12c0-1.22-.02-2.79-1.7-2.79-1.7 0-1.96 1.33-1.96 2.7v5.21H9.08z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg viewBox="1.1 3.1 21.8 17.8" width="17.2" height="14" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}

// Plain black icon row (no border), at the very top of the sidebar — order
// matches the mockup: X, LinkedIn, mail. hrefs from footer.links.
const SOCIAL_LINKS = [
  { href: links.twitter.href, label: copy.social.twitter, icon: <XIcon /> },
  { href: links.linkedin.href, label: copy.social.linkedin, icon: <LinkedInIcon /> },
  { href: links.email.href, label: copy.social.email, icon: <MailIcon /> },
];

// The projects listed under Works: only Amy's strongest, finished case
// studies (2026-11-26), in lib/projects.ts order. The rest still have their
// card in the work grid. Then Extras last (it isn't a Project, see
// ExtrasCard.tsx, but has its own case study at /extras). `id` is the
// project's slug — also its jar item's id and its work-mode tile's id.
const SIDEBAR_PROJECTS = new Set(["cybersea", "spotify"]);
const WORK_LINKS = [
  ...PROJECTS.filter((project) => SIDEBAR_PROJECTS.has(project.slug)).map((project) => ({
    id: project.slug,
    href: `/${project.slug}`,
    label: project.title,
    description: project.description,
  })),
  { id: "extras", href: "/extras", label: copy.extras, description: content.en.projects.extras.description },
];

/** Hover/keyboard-focus tracking for a heading — drives its DrawnOval.
 * :focus-visible only, so a mouse click (which also focuses the button)
 * doesn't leave the oval drawn after the pointer has left. */
function useHoverOval() {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  return {
    drawn: hovered || focused,
    props: {
      // Mouse only: on a tap the oval would draw and un-draw in one flash.
      onPointerEnter: (e: PointerEvent<HTMLElement>) => e.pointerType === "mouse" && setHovered(true),
      onPointerLeave: () => setHovered(false),
      onFocus: (e: FocusEvent<HTMLElement>) => setFocused(e.currentTarget.matches(":focus-visible")),
      onBlur: () => setFocused(false),
    },
  };
}

/** The hand-drawn oval around a hovered heading: buzzes while it's
 * visible, pen-drawn on (pathLength 0 → 1) when `drawn` turns true and
 * un-drawn when it turns false. Instant under reduced motion (BuzzPath). */
function DrawnOval({ seed, drawn }: { seed: number; drawn: boolean }) {
  const variants = useMemo(() => [0, 1, 2].map((v) => buildWobblyPillPath(seed, 1, v)), [seed]);
  return (
    <BuzzPath
      className={styles.oval}
      variants={variants}
      viewBox={PILL_VIEW_BOX}
      preserveAspectRatio="none"
      strokeWidth={LINE_STROKE_WIDTH}
      drawn={drawn}
      drawDuration={OVAL_DRAW_S}
    />
  );
}

/** Dropdown chevron: points down when closed, turns CHEVRON_OPEN_DEG when
 * open. */
function Chevron({ open }: { open: boolean }) {
  const reduced = useReducedMotion();
  return (
    <motion.span
      className={styles.chevron}
      initial={false}
      animate={{ rotate: open ? CHEVRON_OPEN_DEG : 0 }}
      transition={reduced ? { duration: 0 } : slowTransition({ duration: CHEVRON_TURN_S, ease: "easeOut" as const })}
      aria-hidden="true"
    >
      <ChevronDown size={14} strokeWidth={1.75} />
    </motion.span>
  );
}

// Opening: the list grows while its items fade down into place one after
// another. Closing: everything goes at once, quicker. Durations are scaled
// by ?slow where the variants are built (dropdownVariants below).
function dropdownVariants(reduced: boolean): { list: Variants; item: Variants } {
  if (reduced) {
    return {
      list: { open: { height: "auto" }, closed: { height: 0 } },
      item: { open: { opacity: 1, y: 0 }, closed: { opacity: 0, y: 0 } },
    };
  }
  const open = slowTransition({ duration: DROPDOWN_OPEN_S, ease: "easeOut" as const });
  const close = slowTransition({ duration: DROPDOWN_CLOSE_S, ease: "easeIn" as const });
  return {
    list: {
      open: {
        height: "auto",
        transition: { ...open, staggerChildren: slowTransition({ duration: DROPDOWN_ITEM_STAGGER_S }).duration },
      },
      closed: { height: 0, transition: close },
    },
    item: {
      open: { opacity: 1, y: 0, transition: open },
      closed: { opacity: 0, y: -DROPDOWN_ITEM_DROP_PX, transition: close },
    },
  };
}

/** A heading with a dropdown (Experience, Works): the heading text and its
 * chevron are one button. Starts closed unless `defaultOpen`. */
function DropdownGroup({
  title,
  seed,
  items,
  defaultOpen = false,
}: {
  title: string;
  seed: number;
  items: ReactNode[];
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const listId = useId();
  const oval = useHoverOval();
  const reduced = useReducedMotion() ?? false;
  const variants = useMemo(() => dropdownVariants(reduced), [reduced]);

  return (
    <div className={styles.group}>
      <button
        type="button"
        className={styles.heading}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
        {...oval.props}
      >
        <DrawnOval seed={seed} drawn={oval.drawn} />
        {title}
        <Chevron open={open} />
      </button>
      {/* initial={false}: lists that start open don't animate in on load. */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            key="list"
            id={listId}
            className={styles.items}
            variants={variants.list}
            initial="closed"
            animate="open"
            exit="closed"
          >
            {items.map((item, i) => (
              <motion.li key={i} className={styles.item} variants={variants.item}>
                {item}
              </motion.li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

// The ↗ after each case study's name: two hand-ruled strokes (shaft, then
// the head's corner) in an ARROW_SIZE box, low wobble like the jar's ink.
const ARROW_SIZE = 9;
const ARROW_STROKE = 1;
const ARROW_PATHS = [
  buildWobblyLinePath(120, [1, ARROW_SIZE - 1], [ARROW_SIZE - 1, 1], 0.2),
  buildWobblyLinePath(121, [2.5, 1], [ARROW_SIZE - 1, 1], 0.15) +
    " " +
    buildWobblyLinePath(122, [ARROW_SIZE - 1, 1], [ARROW_SIZE - 1, ARROW_SIZE - 2.5], 0.15),
];

// The hover turn's angle and speed, for the CSS (Sidebar.module.css).
const ARROW_VARS = {
  "--arrow-turn": `${ARROW_HOVER_DEG}deg`,
  "--arrow-turn-ms": `${CHEVRON_TURN_S * 1000}ms`,
} as CSSProperties;

function UpRightArrow() {
  return (
    <svg
      className={styles.itemArrow}
      style={ARROW_VARS}
      width={ARROW_SIZE}
      height={ARROW_SIZE}
      viewBox={`0 0 ${ARROW_SIZE} ${ARROW_SIZE}`}
      fill="none"
      aria-hidden="true"
    >
      {ARROW_PATHS.map((d, i) => (
        <path key={i} d={d} stroke="currentColor" strokeWidth={ARROW_STROKE} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

/** A case study under Works: the name, then a small hand-drawn ↗ that
 * turns to point straight right while the row is hovered (the project's
 * description is in the data but no longer shown here). Hovering
 * or keyboard-focusing it isolates that project on the stage
 * (onFocusChange → Home). */
function CaseStudyRow({
  href,
  label,
  seed,
  onFocusChange,
}: {
  href: string;
  label: string;
  seed: number;
  onFocusChange: (active: boolean) => void;
}) {
  const zoom = useCaseZoom();
  // The foil hover on the name (components/ui/Foil), as on the icons.
  const foil = useFoil(seed);
  return (
    <Link
      href={href}
      className={`${styles.itemLink} ${styles.caseLink}`}
      // Zooms into the case study (components/ui/CaseZoom) from its jar
      // item, or its work-view card; Extras (no item, no card) navigates.
      onClick={(e) => {
        if (!zoom || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        const project = PROJECTS.find((p) => `/${p.slug}` === href);
        if (!project) return;
        const from =
          document.querySelector<HTMLElement>(`[data-jar-item="${project.slug}"]`) ??
          document.querySelector<HTMLElement>(`[data-work-card="${project.slug}"] [class*="cover"]`);
        if (from && zoom.start({ href, slug: project.slug, from, src: project.cover })) e.preventDefault();
      }}
      onPointerEnter={(e) => {
        // A finger has no hover: no lift in the jar on a tap.
        if (e.pointerType === "mouse") onFocusChange(true);
        foil.handlers.onPointerEnter(e);
        // Fetch the case study now, so the zoom lands on it without a wait.
        zoom?.prefetch(href);
      }}
      onPointerMove={foil.handlers.onPointerMove}
      onPointerLeave={(e) => {
        onFocusChange(false);
        foil.handlers.onPointerLeave(e);
      }}
      onFocus={(e) => {
        if (e.currentTarget.matches(":focus-visible")) onFocusChange(true);
      }}
      onBlur={() => onFocusChange(false)}
    >
      <span className={`${styles.itemName} ${foilHostText}`}>
        <FoilText foil={foil}>{label}</FoilText>
      </span>
      <UpRightArrow />
    </Link>
  );
}

/** The foil cloud's colours (app/globals.css --foil-cloud), all about the
 * same brightness so any two blend cleanly. */
const CAPTION_BLOB_COLOURS = ["#ffd45c", "#ffa07a", "#ff8cc0", "#b38cf0", "#4f8ff0", "#6fa8f5", "#e0408a"];

/** A small seeded random (mulberry32), so a name's blobs are the same on the
 * server and in the browser, and on every visit. */
function seededRandom(text: string) {
  let a = 0;
  for (const ch of text) a = (Math.imul(a ^ ch.charCodeAt(0), 2654435761) + 0x9e3779b9) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Blue next to yellow blends to grey (the foil cloud keeps them apart too). */
const clashes = (a: string, b: string) => {
  const blue = (c: string) => c === "#4f8ff0" || c === "#6fa8f5";
  return (a === "#ffd45c" && blue(b)) || (b === "#ffd45c" && blue(a));
};

/** A caption link's fill: a random scatter of overlapping soft blobs in the
 * foil colours over a wash of one of them, one blob for every ~3 letters.
 * Seeded by the name, so each company gets its own and keeps it. */
function captionBlobs(label: string): string {
  const rand = seededRandom(label);
  const pick = () => CAPTION_BLOB_COLOURS[Math.floor(rand() * CAPTION_BLOB_COLOURS.length)];
  const count = Math.max(5, Math.round(label.length / 3));
  const blobs: string[] = [];
  let last = "";
  for (let i = 0; i < count; i++) {
    let c = pick();
    while (c === last || clashes(c, last)) c = pick();
    last = c;
    const x = ((i + rand()) / count) * 100;
    const y = rand() * 100;
    const w = 14 + rand() * 18;
    const h = 90 + rand() * 80;
    blobs.push(`radial-gradient(ellipse ${w.toFixed(0)}% ${h.toFixed(0)}% at ${x.toFixed(0)}% ${y.toFixed(0)}% in oklch, ${c}, ${c}00)`);
  }
  const wash = pick();
  blobs.push(`linear-gradient(${wash}, ${wash})`);
  return blobs.join(", ");
}

/** A company in the sidebar's caption: a link (new tab) filled with its own
 * random scatter of foil blobs (captionBlobs); with a mouse over it the
 * blobs slide through the letters with the pointer and ease back on leave.
 * Reduced motion: it stays put. */
function CaptionLink({ href, label }: { href: string; label: string }) {
  const reduced = useReducedMotion() ?? false;
  const ref = useRef<HTMLAnchorElement>(null);
  const shift = (e: PointerEvent<HTMLAnchorElement> | null) => {
    const el = ref.current;
    if (!el || reduced || (e && e.pointerType !== "mouse")) return;
    if (!e) {
      el.style.removeProperty("--caption-shift");
      return;
    }
    const box = el.getBoundingClientRect();
    const t = box.width ? (e.clientX - box.left) / box.width : 0.5;
    el.style.setProperty("--caption-shift", `${(t * 100).toFixed(1)}%`);
  };
  return (
    <a
      ref={ref}
      className={styles.captionLink}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{ backgroundImage: captionBlobs(label), "--caption-shift-ms": `${FOOTER_CREDIT_SHIFT_MS}ms` } as CSSProperties}
      onPointerMove={shift}
      onPointerLeave={() => shift(null)}
    >
      {label}
    </a>
  );
}

/** A page under Extra (About Me, Play), with the foil hover on its name
 * (components/ui/Foil) instead of a grey fade. */
function ExtraLink({ href, label, seed }: { href: string; label: string; seed: number }) {
  const foil = useFoil(seed);
  return (
    <Link href={href} className={`${styles.itemLink} ${styles.foilLink}`} {...foil.handlers}>
      <span className={foilHostText}>
        <FoilText foil={foil}>{label}</FoilText>
      </span>
    </Link>
  );
}

// Where the intro breaks onto its next line on desktop, so it reads as
// Amy laid it out: "…builds as the user." / "She adds charm to intuitive" /
// "experiences and loves to overthink interactions!" (the sidebar is sized
// so the longest line fits). On mobile the breaks are hidden and it wraps
// naturally. A phrase that's no longer in the copy just gets no break.
const INTRO_BREAKS_AFTER: string[] = [];

function introLines(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let rest = text;
  INTRO_BREAKS_AFTER.forEach((phrase, i) => {
    const at = rest.indexOf(phrase);
    if (at === -1) return;
    const end = at + phrase.length;
    // The space stays: dropped at the start of a line on desktop, and
    // between the words on mobile, where the break is hidden.
    parts.push(rest.slice(0, end), <br key={i} className={styles.introBreak} />);
    rest = rest.slice(end);
  });
  parts.push(rest);
  return parts;
}

/** One icon in the top row, with the foil hover (useFoil). */
function SocialIcon({ href, label, icon, seed }: { href: string; label: string; icon: ReactNode; seed: number }) {
  const foil = useFoil(seed);
  return (
    <li>
      <a
        className={`${styles.socialIcon} ${foilHostLight}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        {...foil.handlers}
      >
        {icon}
        <FoilGlow foil={foil} />
      </a>
    </li>
  );
}

// Memoised: Home re-renders on every mode switch, and re-rendering every
// motion component in here at that moment was a visible hitch. Its only
// prop is a stable state setter.
export default memo(function Sidebar({ onCaseFocus }: SidebarProps) {
  return (
    <aside className={styles.sidebar}>
      {/* The top: the star logo, the intro (the name and description as one
          paragraph — no separate title), then the social icons, a group gap
          apart (Sidebar.module.css). */}
      {/* data-jar-cover-text: on phones the falling items pass these, some
       * in front and some behind (JarView's coverText). */}
      <StarLogo size={36} jarCoverText />
      <h1 className={styles.intro} data-jar-cover-text>{introLines(`${copy.name} ${copy.intro}`)}</h1>
      <ul className={styles.socialRow} aria-label={copy.social.label}>
        {SOCIAL_LINKS.map((link, i) => (
          <SocialIcon key={link.href} {...link} seed={30 + i} />
        ))}
      </ul>

      <nav className={styles.menu} aria-label="Main">
        {/* Both start open (More since 2026-12-02, so About Me and Play show
         * straight away). Experience was a third dropdown until 2026-12-02;
         * the caption below replaced it. */}
        <DropdownGroup
          title={copy.nav.works}
          seed={21}
          items={WORK_LINKS.map((link) => (
            <CaseStudyRow
              key={link.href}
              href={link.href}
              label={link.label}
              seed={60 + WORK_LINKS.indexOf(link)}
              onFocusChange={(active) => onCaseFocus(active ? link.id : null)}
            />
          ))}
          defaultOpen
        />
        <DropdownGroup
          title={copy.nav.extra}
          seed={22}
          items={[
            <ExtraLink key="about" href="/about" label={copy.nav.about} seed={70} />,
            <ExtraLink key="play" href="/playground" label={copy.nav.play} seed={71} />,
          ]}
          defaultOpen
        />
      </nav>

      <p className={styles.caption}>
        {copy.caption.map((part, i) =>
          typeof part === "string" ? (
            part
          ) : (
            <CaptionLink key={i} href={part.href} label={part.label} />
          ),
        )}
      </p>
    </aside>
  );
});

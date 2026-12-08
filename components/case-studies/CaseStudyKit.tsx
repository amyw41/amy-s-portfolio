"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import type { ReactElement, ReactNode } from "react";
import { Children, cloneElement, isValidElement, useEffect, useState } from "react";
import { useAutoPlayInView } from "@/lib/useAutoPlayInView";
import { FADE_IN_TRANSITION } from "@/lib/motion";
import MediaFade from "@/components/ui/MediaFade/MediaFade";
import FooterStrip from "@/components/ui/FooterStrip";
import BackToTop from "@/components/ui/BackToTop/BackToTop";
import { amyHand } from "@/lib/fonts";
import Link from "next/link";
import { buildWobblyLinePath } from "@/lib/wobbly";
import { useCaseZoom, ZOOM_TARGET_ATTR } from "@/components/ui/CaseZoom";
import { usePathname } from "next/navigation";
import layoutStyles from "./CaseStudyLayout.module.css";
import HeroPreview from "./HeroPreview";

// Shared building blocks behind every written case study on the site
// (SkinSprout, Spotify Guessr, CyberSea) — extracted so the three don't
// carry independent copies of the same layout system, text styles, and
// sidebar scroll-spy nav. Each case study still owns all of its actual
// content (copy, images, meta/insight data) and its own SECTION_NAV; only
// the presentational shell and primitives live here.
//
// Ported from an older portfolio (jar-portfolio) largely as-is — the
// Tailwind-based layout/animation work was already built and tuned there,
// and hand-converting it to this site's own CSS-Modules system would be a
// high-risk rewrite of animation-heavy, already-correct code for no visual
// benefit. See app/[slug]/case-study.css for how Tailwind is
// scoped to just this route so it can't affect the rest of the site.

// Text system every case study page uses:
//   header    — section number/title (e.g. "01 / Initial Planning"): black, medium, 28px
//   subheader — the sub-label (e.g. "The Problem"): black/60, regular, 24px
//   content   — body copy: black/70, light, 18px
//   frame     — text sitting inside a colorful/placeholder box: black/60, light, 24px
//   groupHeader — mid-section group labels above a cluster of Rows, one
//     notch bolder than subheader so it reads as a grouping label, not just
//     another row in the list
export const TEXT = {
  // The case studies' type (docs/rebrand/design-system.md "Case-study type"):
  // headers 17px (home's intro size), everything else 14px; small headers
  // italic; all black.
  // Amy's type scale (2026-11-26): header 18, subheader 14, body 14.
  header: "font-body text-[18px] font-normal leading-[1.3] text-black text-left",
  // The small label above a title (a section's "01 / Initial Planning"):
  // the page's own Geist, just smaller and lighter (2026-11-26: one font
  // across the page, no mono), with the title under it in `header`.
  subheader: "font-body text-[14px] font-normal leading-[1.45] text-black/50 text-left",
  content: "font-body text-[14px] font-light leading-[1.45] text-black text-left",
  frame: "font-body text-[14px] font-light leading-[1.45] text-black text-left",
  groupHeader: "font-body text-[18px] font-normal leading-[1.3] text-black text-left",
};

// The measure (2026-11-25): everything, writing and images alike, sits in
// one narrow column, 680px at most, centred in the content area, so the
// images' edges line up exactly with the words' (comfortable line lengths,
// and an editorial page rather than one wide block). Images shrink to fit.
export const MEASURE = "mx-auto w-full max-w-[680px]";
export const MEDIA_MEASURE = MEASURE;

// Fallback tint behind a placeholder/neutral image box when a case study
// doesn't pass its own — each case study's actual highlight color (Spotify's
// lavender EFEDF5, CyberSea's pale blue e5eef7, SkinSprout's pink faf1f6)
// is supplied per-call via the `highlightColor` prop below rather than this
// shared module hardcoding one project's color as everyone's default.
const DEFAULT_HIGHLIGHT = "#EFEDF5";

// `ratio` is only meaningful for boxes that stand in for a real
// image/screenshot — omit it and the box sizes itself off its own text with
// tight py-[14px] padding instead of a fixed aspect-ratio height.
// `bg` (on by default) is the neutral backdrop for screenshots/diagrams shot
// on white; turn it off for media that already carries its own background
// (e.g. a phone mockup PNG with a transparent/device-framed backdrop baked
// in) so this box doesn't add a second one behind it.
// `video` needs autoplay/muted/loop instead of next/image, but still shares
// this same box (aspect-ratio, rounded corners, optional bg) rather than
// duplicating the wrapper just for one case.
export function CaseStudyImage({
  src,
  alt,
  ratio,
  bg = true,
  video = false,
  highlightColor = DEFAULT_HIGHLIGHT,
  className = "",
  sizes = "(min-width: 768px) 900px, 100vw",
}: {
  src: string;
  alt: string;
  ratio: string;
  bg?: boolean;
  video?: boolean;
  highlightColor?: string;
  className?: string;
  sizes?: string;
}) {
  const videoRef = useAutoPlayInView<HTMLVideoElement>();

  return (
    <div
      style={{ aspectRatio: ratio, backgroundColor: bg ? highlightColor : undefined }}
      // Border removed per request — every case-study image (screenshots,
      // phone mockups, videos alike) went through this one component, so
      // dropping it here removes it everywhere at once.
      className={`relative w-full overflow-hidden rounded-[2px] ${className}`}
    >
      {/* Loads in softly: a pulsing grey, then a blur-to-sharp fade. */}
      <MediaFade>
      {video ? (
        // No `autoPlay` — see useAutoPlayInView, starts fresh from the
        // beginning once actually scrolled into view instead of on mount.
        <video
          ref={videoRef}
          src={src}
          muted
          loop
          playsInline
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          // Turbopack's dev-mode image-optimization cache doesn't bust when
          // a file is replaced at the same path (it keeps serving the
          // first-ever encode indefinitely) — case-study images get swapped
          // often during design iteration, so skip the optimizer in dev to
          // always show the current file. Production still gets normal
          // next/image optimization.
          unoptimized={process.env.NODE_ENV !== "production"}
          className="object-cover"
        />
      )}
      </MediaFade>
    </div>
  );
}

export function PlaceholderBox({
  ratio,
  label = "Image placeholder",
  highlightColor = DEFAULT_HIGHLIGHT,
  className = "",
}: {
  ratio?: string;
  label?: string;
  highlightColor?: string;
  className?: string;
}) {
  return (
    <div
      style={{ ...(ratio ? { aspectRatio: ratio } : undefined), backgroundColor: highlightColor }}
      className={`flex w-full items-center justify-center rounded-[2px] px-6 text-center ${TEXT.frame} ${ratio ? "" : "py-[14px]"} ${className}`}
    >
      {label}
    </div>
  );
}

// Rounded, tinted callout box for a single centered line (or two) of text —
// a problem statement, a challenge, a WIP notice. Was independently
// hand-copied at 8 sites across the 3 written case studies (CyberSea x2,
// SkinSprout x3, Spotify x3) with an identical className string, which had
// already drifted once (an earlier rounded-[2px]/px-5 py-6 version had to be
// hand-corrected back to rounded-[2px]/px-5 py-5 at every single site — see
// this repo's own git history) before landing here as one shared component.
// `bg` isn't defaulted the way CaseStudyImage/PlaceholderBox default
// `highlightColor` — every one of the 8 original sites picked its own tint
// (SkinSprout's own HIGHLIGHT constant, or a one-off hex), so callers keep
// choosing it explicitly rather than silently inheriting some new "default"
// tint that never actually appeared in the original 8.
export function HighlightBox({
  children,
  bg,
  className = "",
}: {
  children: ReactNode;
  bg: string;
  className?: string;
}) {
  return (
    <div className={`rounded-[2px] px-5 py-5 ${className}`} style={{ backgroundColor: bg }}>
      <p className="font-body text-[14px] font-light leading-relaxed text-black text-center">{children}</p>
    </div>
  );
}

// Outbound "Check it out on GitHub!" / "Check out the Figma prototype!"
// button — identical className copy-pasted at 3 sites (CyberSea, SkinSprout,
// Spotify), each just varying href/label/highlightColor.
export function CaseStudyCta({
  href,
  highlightColor = DEFAULT_HIGHLIGHT,
  children,
}: {
  href: string;
  highlightColor?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{ backgroundColor: highlightColor }}
      className={`block w-full rounded-[2px] px-6 py-[14px] !text-center transition-transform duration-200 hover:scale-[1.01] ${TEXT.frame}`}
    >
      {children}
    </a>
  );
}

// Small 3-column stat callout ("12-15% of global shipping...", "5/5
// completed the flow...") — was defined locally inside SkinSproutCaseStudy
// (for its own 2 uses) while CyberSea independently hand-copied the exact
// same markup for its own "Why does this matter?" block instead of
// importing SkinSprout's version, so a future tweak to one would silently
// never reach the other. `bg` isn't defaulted for the same reason as
// HighlightBox above — every original call site picked its own tint.
export function StatRow({
  stats,
  bg,
}: {
  stats: { stat: string; caption: string }[];
  bg: string;
}) {
  return (
    <div
      className={`grid grid-cols-1 gap-6 rounded-[2px] p-6 text-center sm:p-8 ${
        stats.length === 1 ? "" : stats.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"
      }`}
      style={{ backgroundColor: bg }}
    >
      {stats.map((s) => (
        <div key={s.stat}>
          <p className="font-body text-[14px] font-medium text-black">{s.stat}</p>
          {/* Not TEXT.content directly — it bakes in text-left, which as a
              rule on this same element overrides the parent's text-center
              regardless of class order in the string. */}
          <p className="mt-1 font-body text-[14px] font-light leading-relaxed text-black text-center">
            {s.caption}
          </p>
        </div>
      ))}
    </div>
  );
}

// One row of a case study's 2-col rhythm. `eyebrow` only appears on the
// first row of a numbered section, stacked above `heading`.
//
// Real CSS grid (not flexbox) on purpose: `media` is a grid item spanning
// both columns (md:col-span-2), so grid's own auto-placement puts it in a
// *new grid row* that starts below whichever of the label/content columns
// is taller — not just "24px after the paragraph regardless of what's
// happening in the other column". With flexbox, each column stacked
// independently off its own content, so a full-width image could land right
// under a short label with almost no visual gap, purely by coincidence of
// the two columns' heights nearly matching.
// `after` is for the rare case where more text follows the media — it also
// becomes its own grid row, again positioned correctly regardless of
// media's actual rendered height.
export function Row({
  eyebrow,
  heading,
  headingClassName,
  children,
  media,
  after,
  tight,
}: {
  eyebrow?: string;
  heading: string;
  // Overrides the default TEXT.subheader styling on `heading` — for a
  // heading that should read as the bolder TEXT.header/groupHeader tier
  // instead (e.g. Spotify's "Wireframing").
  headingClassName?: string;
  children?: ReactNode;
  media?: ReactNode;
  after?: ReactNode;
  // Forces the tighter heading-to-children gap even when children is
  // present — for a heading whose very first line reads as one
  // header/subheader pair with it, not two separate ideas.
  tight?: boolean;
}) {
  // Per-block margins instead of one shared grid `gap-y` — needed so
  // tightening one relationship (heading-to-media) can't also tighten a
  // different one (media-to-after) that happens to sit in the very next
  // grid row. A single `gap-y` can't tell those two gaps apart; explicit
  // margins on each block can.
  //
  // `mediaGap`: a heading with no `children` has nothing standing between
  // it and `media` — the media *is* what the heading is labeling, not a
  // separate idea introduced by a paragraph in between. That's a tight
  // header/caption relationship by default, so it gets the smaller gap
  // automatically rather than needing every such Row to opt in
  // individually — but only when children is genuinely absent; if children
  // *is* present, media is following real paragraph text (not the heading
  // directly) and keeps the normal gap.
  //
  // `after` deliberately always keeps the normal 36px gap regardless of
  // `mediaGap`/`tight` — it's real trailing content, not a caption, so
  // squeezing it against `media` the same way would read as cramped rather
  // than related.
  // One column on every screen: the heading, then its writing under it.
  // The spacing scale (CaseStudyLayout.module.css --space-*).
  const childrenGap = tight ? "mt-[var(--space-sm)]" : "mt-[var(--space-md)]";
  const mediaGap = children ? "mt-[var(--space-lg)]" : "mt-[var(--space-sm)]";
  return (
    <div>
      <div className="grid grid-cols-1">
        <div className={MEASURE}>
          {/* The section's number and name small on top (mono caps), the
              part's own title big under it (like rachelchen.tech /
              franceszhao.ca). */}
          {eyebrow && <p className={`${TEXT.subheader} mb-[var(--space-xs)]`}>{eyebrow}</p>}
          <p className={headingClassName ?? TEXT.header}>{heading}</p>
        </div>
        {children && (
          <div className={`min-w-0 ${MEASURE} ${childrenGap} ${TEXT.content}`}>{children}</div>
        )}
        {media && <div className={`${MEDIA_MEASURE} ${mediaGap}`}>{media}</div>}
        {/* Full width (md:col-span-2, matching `media`) — `after` follows a
            full-width image with no heading of its own beside it, so
            confining it to just the narrow content column (like `children`)
            left it looking squeezed relative to the image directly above
            it. */}
        {after && <div className={`min-w-0 ${MEASURE} mt-[var(--space-lg)] ${TEXT.content}`}>{after}</div>}
      </div>
    </div>
  );
}

// One numbered section (01 Initial Planning, 02 Research, ...). Its spacing,
// and Row's, come from the case studies' spacing scale (--space-* in
// CaseStudyLayout.module.css; design-system.md "Case-study spacing"), so
// every case study's rhythm stays the same.
export function Section({ id, children }: { id: string; children: ReactNode }) {
  return (
    // The spacing scale (CaseStudyLayout.module.css --space-*): 96px between
    // sections, 64px between a section's parts and before the first one.
    <section
      id={id}
      className="mt-[var(--space-3xl)] first-of-type:mt-[var(--space-2xl)] scroll-mt-24 space-y-[var(--space-2xl)]"
    >
      {children}
    </section>
  );
}

export function BulletList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="font-body text-[14px] font-light text-black text-left">{title}</p>
      <ul className={`mt-2 space-y-1 ${TEXT.content}`}>
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span aria-hidden="true">–</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export type SectionNavItem = { id: string; label: string };

// Which section is currently scrolled into view — "active" means whichever
// Section's own element is the one actually in view right now (these are
// same-page #anchor links, not routes, so there's no pathname to match
// against). rootMargin biases the observer toward a line near the top of
// the viewport (not the full viewport height) so the active link swaps
// roughly when a section's heading reaches the top, not whenever any sliver
// of it is visible.
function useActiveSection(ids: string[]) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const idKey = ids.join(",");

  useEffect(() => {
    const idList = idKey ? idKey.split(",") : [];
    const elements = idList.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        }
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [idKey]);

  return activeId;
}

// The sidebar's contents: each section by name, the one in view
// (useActiveSection) in medium weight, each jumping to its section. Plain
// hash links would push a history entry per click, so Back would step
// through them instead of leaving the page: preventDefault + replaceState
// updates the hash without that.
function RailContents({ sectionNav }: { sectionNav: SectionNavItem[] }) {
  const activeId = useActiveSection(sectionNav.map((s) => s.id));
  if (sectionNav.length === 0) return null;
  return (
    <nav aria-label="Contents">
      <ol className={layoutStyles.contents}>
        {sectionNav.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              title={s.label}
              aria-label={s.label}
              aria-current={activeId === s.id ? "location" : undefined}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth" });
                history.replaceState(null, "", `#${s.id}`);
              }}
              className={`${layoutStyles.contentsLink} ${activeId === s.id ? layoutStyles.contentsActive : ""}`}
            >
              {s.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
// The back-home arrow at the top of the sidebar: a hand-drawn ← (low
// wobble, like the ↗s in home's Works list), in a BACK_SIZE box.
const BACK_SIZE = 18;
const BACK_PATHS = [
  buildWobblyLinePath(131, [BACK_SIZE - 1, BACK_SIZE / 2], [1.5, BACK_SIZE / 2], 0.2),
  buildWobblyLinePath(132, [7, 3.5], [1.5, BACK_SIZE / 2], 0.15) +
    " " +
    buildWobblyLinePath(133, [1.5, BACK_SIZE / 2], [7, BACK_SIZE - 3.5], 0.15),
];

function BackArrow() {
  return (
    <svg width={BACK_SIZE} height={BACK_SIZE} viewBox={`0 0 ${BACK_SIZE} ${BACK_SIZE}`} fill="none" aria-hidden="true">
      {BACK_PATHS.map((d, i) => (
        <path key={i} d={d} stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}


// Every case study's hero box locks to 3/2 to match the homepage's project
// thumbnail ratio. object-cover (inside CaseStudyImage) crops each source
// video/image to this shape instead of showing it at its own native proportions.
// Not exported — only CaseStudyHero below (in this same file) ever applies it.
const HERO_RATIO = "3/2";

// The hero block — title, subtitle, hero image, and the timeline/team/role/
// skills meta box, rendered (and animated) as one unit: it fades in on
// mount in step with TableOfContents's own fade-in (see TOC_DELAY there),
// so opening a case study reads as everything arriving together rather than
// one piece settling before the next. Takes the hero media's own
// src/alt/video/highlightColor directly (not a pre-built <CaseStudyImage/>
// node) so this component is the one place HERO_RATIO gets applied — a
// case study can't accidentally diverge from it the way it could if each
// page built its own hero image element by hand.
export function CaseStudyHero({
  title,
  titleClassName,
  subtitle,
  heroSrc,
  heroAlt,
  heroVideo = false,
  highlightColor,
  meta,
  tldr,
  redesignNote = false,
  layoutPart,
}: {
  title: string;
  // Overrides the default title size below — for SkinSprout, whose own
  // "SkinSprout" title read a bit large next to the rest of its page, per
  // request. Per-call, not a shared shrink: CyberSea/Spotify keep the
  // original shared clamp() untouched.
  titleClassName?: string;
  subtitle: string;
  heroSrc: string;
  heroAlt: string;
  heroVideo?: boolean;
  highlightColor?: string;
  meta: { label: string; values: string[] }[];
  // Short summary shown as its own full-width, standout block right below
  // the meta grid — a skim-friendly "here's the whole thing in one breath"
  // for anyone who won't read all the way down through 01–06. Optional so a
  // page can still opt out, though every current case study passes one.
  tldr?: string;
  /** Shows the handwritten "* currently going through a redesign!" over the
   * TL;DR (Spotify Guessr and SkinSprout; Amy, 2026-12-07). */
  redesignNote?: boolean;
  /** Set by CaseStudyLayout, which places the hero's pieces itself (the
   * title and the media too): "subtitle" (the caption, under the title),
   * "meta" (the timeline box, in the right column), "body" (the TL;DR, in
   * the centre column). */
  layoutPart?: "subtitle" | "meta" | "body";
  /** The title and caption sit over the full-screen cover: white by
   * default, "dark" for a light cover. */
  heroText?: "light" | "dark";
  /** A live demo over the cover (CyberSea's 3D viewer): drawn by
   * CaseStudyLayout over the cover's media, under the title. */
  heroDemo?: ReactNode;
  /** "cover" (the default): the media fills the top of the page. "preview":
   * the media (and demo) fill the whole first screen (HeroPreview.tsx), with
   * the title, caption and facts over it. */
  heroStyle?: "cover" | "preview" | "inline";
}) {
  const body = layoutPart !== undefined;
  const show = (part: "subtitle" | "meta" | "body") => !layoutPart || layoutPart === part;
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={FADE_IN_TRANSITION}
    >
      {/* Title and hero media: drawn here only when this hero stands on its
          own; inside CaseStudyLayout the layout draws them (title on top,
          media as the sticky thumbnail). font-light (300) matches the
          homepage's own h1 weight. */}
      {!body && (
        <h1
          className={`font-instrument ${titleClassName ?? "text-[clamp(2.75rem,7.5vw,4.5rem)]"} font-light leading-none tracking-[-0.6px] text-black`}
        >
          {title}
        </h1>
      )}
      {show("subtitle") && (
        <p className={`${body ? "" : "mt-3 "}font-body text-[14px] font-light leading-[1.45] text-black`}>{subtitle}</p>
      )}

      {!body && (
        <div className="mt-8">
          <CaseStudyImage
            src={heroSrc}
            alt={heroAlt}
            ratio={HERO_RATIO}
            video={heroVideo}
            highlightColor={highlightColor}
            sizes="(min-width: 768px) 946px, 100vw"
          />
        </div>
      )}

      {show("meta") && (
      <div
        className={
          layoutPart === "meta"
            ? "grid grid-cols-2 items-start gap-x-8 gap-y-5 text-left sm:grid-cols-4"
            : "mt-8 grid grid-cols-2 items-start justify-items-center gap-6 rounded-[2px] border border-gray-200 p-6 text-center sm:grid-cols-4"
        }
      >
        {/* Extra bottom padding on every column but the first — added
            per-column instead of bumping the box's own shared p-6, which
            would pad every column (including ones with a single short
            value) and grow the box/border taller than necessary just to
            give the already-tallest columns more breathing room. */}
        {meta.map((m, i) => (
          <div key={m.label} className={layoutPart === "meta" ? "" : `text-center ${i !== 0 ? "pb-3" : ""}`}>
            {/* Matches TEXT.subheader's own size (clamp(19px,2vw,24px), above) per
                request — was clamp(15px,1.5vw,19px). */}
            <p className="font-body text-[14px] font-normal italic leading-[1.45] text-black">{m.label}</p>
            {m.values.map((v) => (
              <p key={v} className="mt-1 font-body text-[14px] font-light leading-[1.45] text-black">
                {v}
              </p>
            ))}
          </div>
        ))}
      </div>
      )}

      {/* TL;DR — deliberately its own block below the meta grid, not folded
          into it: meta is scannable facts (timeline, team, role), this is a
          plain-English summary, so they read as two different kinds of
          "skim this first" content rather than competing for the same box.
          No box/border/fill (per request, that read too heavy) — stands out
          through the bold "TL;DR" label alone; the summary text itself is
          plain TEXT.content, matching every other paragraph on the page
          rather than its own separate size/color (per request). */}
      {tldr && show("body") && (
        <div className={`${MEASURE} ${layoutPart === "body" ? "text-left" : "mt-6 text-left"}`}>
          {/* A handwritten aside over the TL;DR while the site is mid
              redesign (Amy, 2026-12-07): Amy Hand 19px, +0.02em, black, the big
              gap (xl, 40px) under it. */}
          {redesignNote && (
          <p
            className={`${amyHand.variable} mb-[var(--space-xl)] text-[19px] font-light leading-[1.1] tracking-[0.02em] text-black`}
            style={{ fontFamily: "var(--font-annotation), var(--font-geist), sans-serif" }}
          >
            * currently going through a redesign!
          </p>
          )}
          <p className={`${TEXT.header} mb-[var(--space-sm)]`}>TL;DR</p>
          <p className={`${TEXT.content} whitespace-pre-line`}>{tldr}</p>
        </div>
      )}
    </motion.div>
  );
}

// The case-study page frame (brief Part 3.3): the cover (the hero image
// filling the first screen, the title and caption over it), then the
// sidebar (the "aw" logo back home, then the sections by name) and the
// content (the overview box, the TL;DR, every section), and the footer strip
// at the end. Styles: CaseStudyLayout.module.css.
//
// Each case study still renders <CaseStudyHero> first and its sections after
// it, unchanged: this finds the hero among its children and lays its pieces
// out (the cover, then the overview and TL;DR at the top of the content).

type HeroProps = Parameters<typeof CaseStudyHero>[0];

export function CaseStudyLayout({
  sectionNav,
  sidebarExtra,
  children,
}: {
  sectionNav: SectionNavItem[];
  // Shown at the top of the right column (the Extras page's category
  // filters). Optional.
  sidebarExtra?: ReactNode;
  children: ReactNode;
}) {
  const all = Children.toArray(children);
  const heroIndex = all.findIndex((child) => isValidElement(child) && child.type === CaseStudyHero);
  const hero = heroIndex >= 0 ? (all[heroIndex] as ReactElement<HeroProps>) : null;
  const rest = all.filter((_, i) => i !== heroIndex);
  // Arriving by the zoom from the home page: the thumbnail stays hidden
  // while the zoom's copy grows into its spot, then takes over.
  const zoom = useCaseZoom();
  const slug = usePathname().replace(/^\//, "");
  const thumbHidden = !!zoom && zoom.phase !== "idle" && zoom.slug === slug;
  const preview = hero?.props.heroStyle === "preview";
  // "inline" (an unfinished case study, Amy's mock 2026-11-26): no cover; at
  // the top of the writing the caption as the title, the media in a 3:2 box
  // the writing's width, and the facts in a row under it.
  const inline = hero?.props.heroStyle === "inline";

  return (
    <div className={`tw-scope ${layoutStyles.frame}`}>
      {/* The cover: the top 5/8 of the screen, the whole window wide: the
       * project's image or video (or a live demo, heroDemo) edge to edge.
       * It's where the zoom from home lands. */}
      {hero && !preview && !inline && (
        <section className={layoutStyles.hero}>
          <div
            className={layoutStyles.heroMedia}
            {...{ [ZOOM_TARGET_ATTR]: slug }}
            style={thumbHidden ? { visibility: "hidden" } : undefined}
          >
            <CaseStudyImage
              src={hero.props.heroSrc}
              alt={hero.props.heroAlt}
              ratio="auto"
              video={hero.props.heroVideo}
              highlightColor={hero.props.highlightColor}
              className={layoutStyles.heroImage}
              sizes="100vw"
            />
          </div>
          {hero.props.heroDemo}
        </section>
      )}

      {/* No cover but the preview: the live demo (or the media) filling the
       * whole first screen, edge to edge, with the title, caption and facts
       * over it. */}
      {hero && preview && (
        <section className={layoutStyles.heroFull}>
          <HeroPreview
            className={layoutStyles.previewFull}
            squareProps={{
              [ZOOM_TARGET_ATTR]: slug,
              style: thumbHidden ? { visibility: "hidden" } : undefined,
            }}
            media={
              <CaseStudyImage
                src={hero.props.heroSrc}
                alt={hero.props.heroAlt}
                ratio="auto"
                video={hero.props.heroVideo}
                highlightColor={hero.props.highlightColor}
                className={layoutStyles.heroImage}
                sizes="100vw"
              />
            }
            demo={hero.props.heroDemo}
          />
          {/* Over the preview (Amy's sketch, 2026-11-25): the title in the
              top left corner (no caption), the facts along the bottom left.
              Clicks go through to the demo. */}
          <header
            className={`${layoutStyles.heroOverlay} ${hero.props.heroText === "dark" ? layoutStyles.heroOverlayDark : ""}`}
          >
            <div className={layoutStyles.heroOverlayHead}>
              <h1 className={layoutStyles.heroOverlayTitle}>{hero.props.title}</h1>
            </div>
            <div className={layoutStyles.heroOverlayFacts} aria-label="Overview">
              {hero.props.meta.map((m) => (
                <div key={m.label}>
                  <p className={layoutStyles.heroFactLabel}>{m.label.charAt(0) + m.label.slice(1).toLowerCase()}</p>
                  {/* Every item on its own line (Amy, 2026-12-06): a comma
                      list ("3 designers, 2 PMs") splits one per line. */}
                  {m.values.flatMap((v) => v.split(/,\s*/)).map((v) => (
                    <p key={v} className={layoutStyles.heroFactValue}>
                      {v}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </header>
        </section>
      )}

      {/* The sidebar, in its own box the height of the content (not the
       * cover or the footer), so it sticks only that far. */}
      <div className={layoutStyles.side}>
        <aside className={layoutStyles.rail}>
          {/* Back home: a hand-drawn ←, where home's social icons sit. */}
          <Link href="/" className={layoutStyles.back} aria-label="Back home">
            <BackArrow />
          </Link>
          <RailContents sectionNav={sectionNav} />
        </aside>

      </div>

      <main className={layoutStyles.content}>
        <div className={`${layoutStyles.sections} ${layoutStyles.coverEnd} text-left`}>
          {/* Under the cover: the title, its caption, then the facts. */}
          {hero && inline && (
            <motion.header
              className={`${MEASURE} ${layoutStyles.inline}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={FADE_IN_TRANSITION}
            >
              <h1 className={layoutStyles.inlineTitle}>{hero.props.subtitle}</h1>
              <HeroPreview
                className={layoutStyles.inlineMedia}
                squareProps={{
                  [ZOOM_TARGET_ATTR]: slug,
                  style: thumbHidden ? { visibility: "hidden" } : undefined,
                }}
                media={
                  <CaseStudyImage
                    src={hero.props.heroSrc}
                    alt={hero.props.heroAlt}
                    ratio="auto"
                    video={hero.props.heroVideo}
                    highlightColor={hero.props.highlightColor}
                    className={layoutStyles.heroImage}
                    sizes="(min-width: 768px) 680px, 100vw"
                  />
                }
                demo={hero.props.heroDemo}
              />
              <div className={layoutStyles.inlineFacts} aria-label="Overview">
                {hero.props.meta.map((m) => (
                  <div key={m.label}>
                    <p className={layoutStyles.inlineFactLabel}>{m.label.charAt(0) + m.label.slice(1).toLowerCase()}</p>
                    {m.values.map((v) => (
                      <p key={v} className={layoutStyles.heroFactValue}>
                        {v}
                      </p>
                    ))}
                  </div>
                ))}
              </div>
            </motion.header>
          )}
          {hero && !preview && !inline && (
            <motion.header
              className={layoutStyles.intro}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={FADE_IN_TRANSITION}
            >
              <h1 className={layoutStyles.title}>{hero.props.title}</h1>
              <p className={layoutStyles.caption}>{hero.props.subtitle}</p>
              <div className={layoutStyles.overview} aria-label="Overview">
                {cloneElement(hero, { layoutPart: "meta" })}
              </div>
            </motion.header>
          )}
          {sidebarExtra}
          {hero && cloneElement(hero, { layoutPart: "body" })}
          {rest}
        </div>
      </main>

      {/* The last row, the whole window wide (under the sidebar too). */}
      <FooterStrip className={layoutStyles.footerPlace} showBackToTop={false} />
      {/* "back to top", floating bottom right once the page has scrolled. */}
      <BackToTop />
    </div>
  );
}

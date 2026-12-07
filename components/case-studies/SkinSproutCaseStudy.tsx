"use client";

import type { ReactNode } from "react";
import {
  MEASURE,
  CaseStudyCta,
  CaseStudyHero,
  CaseStudyImage,
  CaseStudyLayout,
  HighlightBox,
  PlaceholderBox,
  Row,
  Section,
  StatRow,
  TEXT,
  type SectionNavItem,
} from "@/components/case-studies/CaseStudyKit";
import TextHighlight from "@/components/case-studies/TextHighlight";

// SkinSprout case study — same shell/primitives as Spotify Guessr and
// CyberSea (see CaseStudyKit.tsx), copy transcribed verbatim from Amy's own
// pasted text (not a screenshot read this time — she flagged the source
// page as still a WIP, and a couple of spots below still show it, see the
// `// CHECK:` comments).
//
// Highlight color: #faf1f6, per Amy — used both as the background box color
// (WIP banner, StatRow, Problem Statement) and as the TextHighlight color
// below (TextHighlight has its own hardcoded default otherwise, unrelated
// to this constant).
const HIGHLIGHT = "#faf1f6";

const SECTION_NAV: SectionNavItem[] = [
  { id: "initial-planning", label: "01 Initial Planning" },
  { id: "research", label: "02 Research" },
  { id: "design-process", label: "03 Design Process" },
  { id: "final-project", label: "04 Final Project" },
  { id: "learnings", label: "05 Learnings" },
];

// The facts over the cover, in CyberSea's order and style (2026-11-25):
// Team, Role, Timeline (no Results: no award to show).
const META = [
  { label: "TEAM", values: ["1 designer (solo)"] },
  { label: "ROLE", values: ["Product Designer"] },
  { label: "TIMELINE", values: ["May 2026"] },
];

// Accent color for the "Pain Points:"/"Needs:" labels on each persona card
// — a muted plum/mauve in the reference screenshot, not black like the rest
// of the card text. CHECK: eyeballed from the screenshot, not
// pixel-sampled — nudge the hex if it's slightly off from the original.
// Now black, like all the case-study text (design-system.md).
const PERSONA_ACCENT = "#000";

// Persona cards for the Research section — real copy from Amy's reference
// screenshot (photo + name, an intro bullet list, then Pain Points and
// Needs). Same card shell as CyberSea's PERSONAS, but with a leading
// bullet list before Pain Points/Needs instead of a single "role" line.
const PERSONAS: {
  name: string;
  top: ReactNode[];
  painPoints: string[];
  needs: string[];
}[] = [
    {
      name: "Abby",
      top: [
        <>
          Skincare <strong className="font-medium">intermediate</strong> (understands to an extent)
        </>,
        "Loves trying new skincare",
      ],
      painPoints: [
        "Forgets what products she's tried before and whether it worked or not",
        "Spends too much $ on skincare",
        "Difficulty finding new products that work",
        "Can't afford a dermatologist",
      ],
      needs: ["A way to track her skincare history", "Customized skincare recommendations"],
    },
    {
      name: "Grace",
      top: [
        <>
          Skincare <strong className="font-medium">beginner</strong> (knows nothing about skincare)
        </>,
      ],
      painPoints: [
        "Wants to get into skincare but there's too much to learn!",
        "Overwhelmed by the amount of products",
        "Uses products that don't work",
      ],
      needs: [
        "A simple app that provides skincare info",
        "A way to track her skincare progress",
        "Customized skincare recommendations",
      ],
    },
  ];

// Real competitive analysis copy from Amy — Skin Bliss, ACloset, and
// Incidecoder, the three apps compared in the competitive-analysis.png
// screenshot collage above (see the Competitive Analysis Row below). Laid
// out as one row per evaluation criteria (not one card per app) so it
// renders as an actual comparison table via ComparisonTable, in the same
// criteria-by-app style as Amy's reference table for Spotify Guessr's own
// competitive analysis (ca_result.avif).
//
// Each app cell now carries an explicit `rating` alongside its `text` so
// ComparisonTable can render a strong/medium/weak dot (same filled-circle
// language as the homepage's category dots — ProjectCard.module.css's
// .dot / CircleToggle.tsx — just re-colored per rating instead of per
// project category) rather than leaving the reader to infer strength from
// the copy alone. Ratings below read directly off Amy's own copy where a
// cell already names its strength ("Strong", "Weak", "Low", "None", etc.);
// the two rows that don't grade themselves in the copy —
// "Effort to reach value" (low/high effort is a tradeoff, not itself
// strong/weak) and ACloset's "Not applicable" trust cell — are judgment
// calls, called out inline below, worth Amy's own sanity check.
type Rating = "strong" | "medium" | "weak";
type Cell = { text: string; rating: Rating };
const COMPARISON_ROWS: { criteria: string; skinBliss: Cell; acloset: Cell; incidecoder: Cell }[] = [
  {
    criteria: "Information hierarchy",
    skinBliss: { text: "Weak; competing signals, hard to scan", rating: "weak" },
    acloset: { text: "Strong; clean and easy to read", rating: "strong" },
    incidecoder: { text: "Strong; but dense with raw data", rating: "strong" },
  },
  {
    criteria: "Effort to reach value",
    // Judgment call: low effort is the win this criteria is grading for,
    // but each cell's own "but/isn't" clause undercuts it, so these land
    // medium rather than strong — flag if that doesn't match your intent.
    skinBliss: { text: "Low effort; but the payoff isn't credible", rating: "medium" },
    acloset: { text: "High effort; long intake before any payoff", rating: "weak" },
    incidecoder: { text: "Low effort; but the payoff isn't personal", rating: "medium" },
  },
  {
    criteria: "Personalization",
    skinBliss: { text: "Claims personalization; doesn't show why", rating: "weak" },
    acloset: { text: "Personalizes via upfront form", rating: "strong" },
    incidecoder: { text: "None; same content for every user", rating: "weak" },
  },
  {
    criteria: "Trust / transparency",
    skinBliss: { text: "Low; no reasoning behind match scores", rating: "weak" },
    // Judgment call: "not applicable" isn't itself weak, so this lands
    // medium rather than weak — flag if you'd rather it read as weak.
    acloset: { text: "Not applicable; not a rec engine", rating: "medium" },
    incidecoder: { text: "High on ingredients; low on relevance", rating: "medium" },
  },
];

// Rating → the same saturated-color-on-mostly-grayscale-page accent
// language the homepage's category dots use (--c-red/--c-blue/--c-magenta
// in lib/tokens.css), just mapped to strong/medium/weak instead of
// project category.
const RATING_COLOR: Record<Rating, string> = {
  strong: "var(--c-green)",
  medium: "var(--c-amber)",
  weak: "var(--c-red)",
};
const RATING_LABEL: Record<Rating, string> = {
  strong: "Strong",
  medium: "Medium",
  weak: "Weak",
};

// One legend dot + label, reused for both the table legend and each cell's
// own dot. Filled circle with a matching border — same construction as
// ProjectCard.module.css's .dot (border: 2px solid var(--dot-color);
// background-color: var(--dot-color)) and CircleToggle.tsx's "active"
// state — just sized down to sit inline with table copy instead of beside
// a project title.
function RatingDot({ rating, size = 10 }: { rating: Rating; size?: number }) {
  return (
    <span
      className="inline-block shrink-0 rounded-full border-2"
      style={{
        width: size,
        height: size,
        borderColor: RATING_COLOR[rating],
        backgroundColor: RATING_COLOR[rating],
      }}
      aria-hidden="true"
    />
  );
}

function RatingLegend() {
  const ratings: Rating[] = ["strong", "medium", "weak"];
  return (
    <div className="mb-2 flex flex-wrap items-center gap-x-8 gap-y-2">
      {ratings.map((r) => (
        <div key={r} className="inline-flex items-center gap-[10px]">
          <RatingDot rating={r} size={14} />
          <span className="font-body text-[14px] font-light text-black">{RATING_LABEL[r]}</span>
        </div>
      ))}
    </div>
  );
}

// `body` is a ReactNode (not a plain string) so the 3 insights Amy flagged
// as highlighted can wrap their closing clause in <TextHighlight> — the
// 4th insight wasn't marked as highlighted in her reference, so it stays
// plain body text.
const INSIGHTS: { title: string; body: ReactNode }[] = [
  {
    title: "Too many voices with no way to weigh them.",
    body: (
      <>
        Influencers, brands, and buzzwords all compete for trust, leaving users{" "}
        <TextHighlight color={HIGHLIGHT}>unable to tell good advice from marketing.</TextHighlight>
      </>
    ),
  },
  {
    title: "Generic advice doesn't work for everyone.",
    body: (
      <>
        Broad categories like “oily” or “sensitive” hide the fact that{" "}
        <TextHighlight color={HIGHLIGHT}>
          two people can react completely differently to the same product.
        </TextHighlight>
      </>
    ),
  },
  {
    title: "Ingredients are unreadable, so cause and effect stays hidden.",
    body: (
      <>
        Users can&apos;t connect a reaction to its cause when{" "}
        <TextHighlight color={HIGHLIGHT}>
          they don&apos;t understand what&apos;s in the product to begin with.
        </TextHighlight>
      </>
    ),
  },
  {
    title: "Without a record, past products vanish, so nothing gets learned.",
    body: "People can't recall what they've tried before, and tracking tools don't have enough payoff to motivate real use.",
  },
];

// Criteria-by-app comparison table for the Competitive Analysis row — same
// visual language as Amy's reference table for Spotify Guessr's own
// competitive analysis (ca_result.avif): no vertical grid lines, just a
// heavier rule under the header row and a hairline rule under every data
// row, generous vertical padding, left-aligned throughout. Every cell — the
// column headers, the row labels, and the values — shares the same 16px
// font-body size (2pt down from TEXT.content's 18px, per Amy — sized/built
// locally rather than reusing TEXT.content directly since that constant is
// shared site-wide and shouldn't shrink everywhere else it's used), with
// only weight/color doing the hierarchy (header: medium black, row label:
// medium black/80, value: light black/60). Header rule lightened from
// black/70 to black/30 — less harsh than the original near-solid line.
function ComparisonTable({ rows }: { rows: typeof COMPARISON_ROWS }) {
  const headingCell = "py-4 font-body text-[14px] font-medium text-black";
  const valueCell = "py-5 pr-6 align-top font-body text-[14px] font-light leading-relaxed text-black text-left";
  return (
    <div className="overflow-x-auto">
      <RatingLegend />
      <table className="w-full min-w-[560px] border-collapse text-left">
        <thead>
          <tr className="border-b border-black/30">
            <th className={`${headingCell} pr-6`}>Criteria</th>
            <th className={`${headingCell} pr-6`}>Skin Bliss</th>
            <th className={`${headingCell} pr-6`}>ACloset</th>
            <th className={headingCell}>Incidecoder</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.criteria} className="border-b border-black/10">
              <td className="w-[180px] py-5 pr-6 align-top font-body text-[14px] font-medium text-black">
                {r.criteria}
              </td>
              <td className={valueCell}>
                <span className="inline-flex items-start gap-[10px]">
                  <span className="mt-[6px]">
                    <RatingDot rating={r.skinBliss.rating} />
                  </span>
                  {r.skinBliss.text}
                </span>
              </td>
              <td className={valueCell}>
                <span className="inline-flex items-start gap-[10px]">
                  <span className="mt-[6px]">
                    <RatingDot rating={r.acloset.rating} />
                  </span>
                  {r.acloset.text}
                </span>
              </td>
              <td className={`${valueCell} pr-0`}>
                <span className="inline-flex items-start gap-[10px]">
                  <span className="mt-[6px]">
                    <RatingDot rating={r.incidecoder.rating} />
                  </span>
                  {r.incidecoder.text}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function SkinSproutCaseStudy() {
  return (
    <CaseStudyLayout sectionNav={SECTION_NAV}>
      <CaseStudyHero
        title="Skincare Tracking for Beginners"
        // Its cover flips between white and pink frames: black text reads
        // on both, white doesn't.
        heroText="dark"
        // A bit smaller than the shared default clamp() — per request, this
        // page's own title read too large. CyberSea/Spotify are untouched.
        titleClassName="text-[clamp(2.5rem,6.75vw,4rem)]"
        subtitle="Helping people learn what works on their skin."
        heroSrc="/images/projects/skinsprout/skinsprout.mp4"
        heroAlt="SkinSprout app preview"
        heroVideo
        // The small header (2026-11-26): only case studies with a playable
        // demo (CyberSea, Spotify) get the big full-screen one.
        heroStyle="inline"
        highlightColor={HIGHLIGHT}
        meta={META}
        redesignNote
        tldr="SkinSprout helps people track their skincare history and get product recommendations that actually fit their skin — built for everyone from beginners overwhelmed by choice to routine-trackers who forget what they've already tried."
      />

      {/* Amy's source page still carries this literal banner — keeping it
          verbatim per "accurately put this onto my website," but it's an
          easy one-line delete in this file once the page is actually done.
          py-8 (was py-[14px]) and the same text treatment as the Problem
          Statement/Navigation problem boxes below (was a one-off
          text-[14px] font-medium) — per request, so all 3 highlight boxes
          on this page read as one consistent component instead of 3
          hand-tuned ones. Spelled out the same way those two do (not
          `${TEXT.frame} text-center`) since TEXT.frame's own text-left
          and an appended text-center would both be real utility classes
          competing for the same property — safer to just match their
          exact className than rely on Tailwind's generated stylesheet
          order to pick the right one. */}
      <HighlightBox bg={HIGHLIGHT} className={`${MEASURE} mt-8`}>
        THIS PAGE IS CURRENTLY A WIP!
      </HighlightBox>

      {/* 01 / Initial Planning */}
      <Section id="initial-planning">
        <Row
          eyebrow="01 / Initial Planning"
          heading="The Problem"
          media={
            <div className="grid grid-cols-1 gap-[var(--space-md)] sm:grid-cols-2">
              <CaseStudyImage
                src="/images/projects/skinsprout/current1.webp"
                alt="A skincare recommendations app recommending a product"
                ratio="1024/598"
                bg={false}
              />
              <CaseStudyImage
                src="/images/projects/skinsprout/current2.avif"
                alt="A dense skincare ingredient list"
                ratio="1024/527"
                bg={false}
              />
            </div>
          }
          after={
            <>
              <p>
                {/* CHECK: highlight placement is a best-effort read of the
                    reference screenshot (too low-res to confirm exact word
                    boundaries) — the position/length of the highlighted
                    block matched this closing clause most closely. */}
                Even users who do know skincare have a hard time.{" "}
                <TextHighlight color={HIGHLIGHT}>
                  Ingredient lists are dense and never optimized for a consumer.
                </TextHighlight>
              </p>
              <p className="mt-[var(--space-lg)]">
                {/* CHECK: same best-effort caveat as above. */}
                Users are stuck choosing between two bad options:{" "}
                <TextHighlight color={HIGHLIGHT}>
                  trust marketing they know is unreliable, or self-educate through a
                  system that was never built to be understood.
                </TextHighlight>
              </p>
              <div className="mt-[var(--space-lg)]">
                <StatRow
                  bg={HIGHLIGHT}
                  stats={[
                    { stat: "13/20", caption: "people discover products on social media." },
                    { stat: "10/13", caption: "find the products ineffective." },
                    { stat: "9/10", caption: "struggle to figure out why." },
                  ]}
                />
              </div>
            </>
          }
        >
          <p>Finding skincare that actually works for your skin shouldn&apos;t be this difficult.</p>
          <p className="mt-[var(--space-lg)]">
            But the industry is built to sell, not to inform. Influencers promote
            anything that would give them a brand deal, and marketing is hinged on
            exaggerations.
          </p>
          <p className="mt-[var(--space-lg)]">
            <TextHighlight color={HIGHLIGHT}>
              The result: Users end up buying based on who has the biggest following, not
              what they actually need.
            </TextHighlight>
          </p>
        </Row>

        <Row
          heading="The Solution"
          media={
            <div className="space-y-[var(--space-xl)]">
              {[
                {
                  caption: 'A tracking system where you can log your skincare in your "shelf".',
                  src: "/images/projects/skinsprout/sol1.avif",
                  alt: "SkinSprout's My Shelf screen, showing tracked skincare products",
                },
                {
                  caption: "Product info, based on your own opinions and other general facts.",
                  src: "/images/projects/skinsprout/sol2.avif",
                  alt: "A tracked product's detail screen with rating, cost, and personal notes",
                },
                {
                  caption:
                    "A comparison page listing out which product is recommended — and the reasoning based on your skincare history.",
                  src: "/images/projects/skinsprout/sol3.avif",
                  alt: "A product comparison screen showing a recommended vs. not recommended product",
                },
              ].map((f, i) => {
                // Alternating sides, aligned to the BODY TEXT column, not
                // the full media block. Row lays out as
                // `grid-cols-[16rem_1fr] gap-x-12` (heading col + body col)
                // and `media` spans both columns (md:col-span-2) — so its
                // left edge sits under the heading, not under the body
                // text, and its right edge equals the body column's right
                // edge (both stretch to the grid's right border).
                //
                // Also: every class here uses the SAME `md:` breakpoint as
                // Row's own grid (`md:grid-cols-[16rem_1fr]`) — mixing `sm:`
                // (640px) for the row/width switch with `md:` (768px) for
                // the ml-[19rem] offset would leave a broken zone between
                // 640-768px where the row layout kicks in without its
                // offset.
                const isLeftItem = i === 1;
                return (
                  <div
                    key={f.src}
                    className={
                      isLeftItem
                        ? // The "left" item: phone flush to the section's
                        // LEFT edge (sections are one column now: no
                        // heading column to clear), text flush to its RIGHT edge —
                        // spanning the box to the body column's own width
                        // (no fixed width here, just the left offset) so
                        // justify-between's gap is scoped to that column,
                        // and the text lands aligned with the phone in
                        // the item directly above it (both flush to the
                        // same right edge).
                        "flex flex-col items-center gap-8 md:flex-row md:flex-row-reverse md:justify-between"
                        : // The "right" items: shrink to fit their own
                        // content (phone+text+gap) and hug the body
                        // column's right edge.
                        "flex flex-col items-center gap-8 md:w-fit md:flex-row md:ml-auto"
                    }
                  >
                    <div className="w-full md:w-[320px]">
                      <p className={TEXT.content}>{f.caption}</p>
                    </div>
                    <div className="w-full md:w-[220px] flex-shrink-0">
                      <CaseStudyImage src={f.src} alt={f.alt} ratio="906/1824" bg={false} />
                    </div>
                  </div>
                );
              })}
            </div>
          }
        >
          <p>
            A mobile app that allows users to track products, and recommends future
            products based on their skincare history.
          </p>
        </Row>
      </Section>

      {/* 02 / Research */}
      <Section id="research">
        <Row
          eyebrow="02 / Research"
          heading="Affinity Mapping"
          media={
            <div className="space-y-[var(--space-lg)]">
              <CaseStudyImage
                src="/images/projects/skinsprout/am.avif"
                alt="Affinity map grouping survey responses into 4 key insight clusters"
                ratio="1024/803"
                bg={false}
              />
              {/* "This revealed 4 key insights:" sits here, between the map
                  image and the insight cards, instead of in `children` above
                  — it reads as the lead-in to the cards it sits right on top
                  of, not as a continuation of the intro paragraph. */}
              <p className={TEXT.content}>This revealed 4 key insights:</p>
              <div className="space-y-4">
                {INSIGHTS.map((insight, i) => (
                  <div key={insight.title} className="flex gap-4 rounded-[2px] bg-[#f7f7f7] p-6">
                    <span className="font-body text-[14px] font-medium text-black">{i + 1}</span>
                    <div>
                      <p className="font-body text-[14px] font-light text-black text-left">{insight.title}</p>
                      <p className={`mt-1 ${TEXT.content}`}>{insight.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          }
        >
          <p>
            {/* CHECK: cross-referenced against Spotify's own Affinity Mapping
                paragraph, which uses this exact phrase — high-confidence
                match, not a guess from the low-res screenshot alone. */}
            Through analysis of{" "}
            <TextHighlight color={HIGHLIGHT}>20 user survey responses (aged 17-24)</TextHighlight>, I
            mapped out the responses to better understand the problem.
          </p>
        </Row>

        {/* Personas render in `children` (the normal narrow content column),
            not `media` — keeps them from stretching edge-to-edge. No
            eyebrow here (unlike CyberSea's own Personas row) since
            "Affinity Mapping" above already carries "02 / Research" as the
            first row in this section. */}
        <Row heading="Personas">
          <div className="space-y-4">
            {PERSONAS.map((p) => (
              <div key={p.name} className="rounded-[2px] bg-[#f7f7f7] p-6">
                <div className="flex items-center gap-3">
                  {/* Placeholder for a real persona photo — solid circle,
                      same idea as PlaceholderBox elsewhere on the page.
                      Swap for a real headshot if/when you have one. */}
                  <div className="h-12 w-12 flex-shrink-0 rounded-full bg-black" aria-hidden="true" />
                  <p className="font-body text-[14px] font-medium text-black text-left">{p.name}</p>
                </div>

                <ul className={`mt-4 space-y-1 ${TEXT.content}`}>
                  {p.top.map((item, i) => (
                    <li key={i} className="flex gap-2">
                      <span aria-hidden="true">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                {/* "Pain Points:"/"Needs:" are the only labels here that
                    aren't plain body copy — 2pt above TEXT.content's 18px
                    (was 16px, smaller than the surrounding body text,
                    which read as inconsistent rather than as a label). */}
                <p className="mt-4 font-body text-[14px] font-semibold text-left" style={{ color: PERSONA_ACCENT }}>
                  Pain Points:
                </p>
                <ul className={`mt-1 space-y-1 ${TEXT.content}`}>
                  {p.painPoints.map((n, i) => (
                    <li key={i} className="flex gap-2">
                      <span aria-hidden="true">•</span>
                      <span>{n}</span>
                    </li>
                  ))}
                </ul>

                {/* "Pain Points:"/"Needs:" are the only labels here that
                    aren't plain body copy — 2pt above TEXT.content's 18px
                    (was 16px, smaller than the surrounding body text,
                    which read as inconsistent rather than as a label). */}
                <p className="mt-4 font-body text-[14px] font-semibold text-left" style={{ color: PERSONA_ACCENT }}>
                  Needs:
                </p>
                <ul className={`mt-1 space-y-1 ${TEXT.content}`}>
                  {p.needs.map((n, i) => (
                    <li key={i} className="flex gap-2">
                      <span aria-hidden="true">•</span>
                      <span>{n}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Row>

        {/* Intro line sits in `children` (beside the "Competitive Analysis"
            heading, the normal Row layout every other row on this page
            uses). The screenshot follows via `media`, and the criteria-by-
            app comparison table goes last via `after`, full-width under the
            image — a real table instead of a plain callout box, styled like
            Amy's Spotify Guessr competitive-analysis table (see
            ComparisonTable above). */}
        <Row
          heading="Competitive Analysis"
          media={
            <CaseStudyImage
              src="/images/projects/skinsprout/competitive-analysis.png"
              alt="Competitive analysis screenshots comparing Skin Bliss, ACloset, and Incidecoder"
              ratio="1542/623"
              bg={false}
            />
          }
          after={<ComparisonTable rows={COMPARISON_ROWS} />}
        >
          <p>
            Finally, I needed to understand what the market currently looks like, so I
            conducted some quick competitive analysis!
          </p>
        </Row>

        <Row heading="The Gap">
          <p>
            None of the three apps offer a recommendation users could actually trust
            with a process that doesn&apos;t feel like work. Skin Bliss is personalized
            but doesn&apos;t justify any reasoning, so the match score doesn&apos;t earn
            belief. ACloset is easy to use once you&apos;re in, but requires more effort
            than most users are willing to give before seeing any payoff. Incidecoder is
            transparent and informative, but generic. It explains what an ingredient
            does, not what it does for this person&apos;s skin.
          </p>
        </Row>

        <Row heading="What This Meant For My Design">
          <p>This shaped three priorities going into my own app:</p>
          <ol className="mt-4 space-y-4">
            <li className="flex gap-3">
              <span aria-hidden="true">1.</span>
              <span>
                Recommendations needed to be trustworthy. They needed to show their
                reasoning, not just a score, so users could see <em>why</em> a product
                was or wasn&apos;t a fit.
              </span>
            </li>
            <li className="flex gap-3">
              <span aria-hidden="true">2.</span>
              <span>
                Building a user&apos;s profile needed to happen gradually, through a
                user&apos;s skincare history, so the app gets smarter over time instead
                of asking for everything up front.
              </span>
            </li>
            <li className="flex gap-3">
              <span aria-hidden="true">3.</span>
              <span>
                Ingredient-level detail needed to stay tied back to the
                individual&apos;s skin, not presented as generic reference information.
              </span>
            </li>
          </ol>
        </Row>

        <Row
          heading="Problem Statement:"
          media={
            <HighlightBox bg={HIGHLIGHT}>
              How can we make skincare easier to purchase based on each user&apos;s
              personalized skincare history?
            </HighlightBox>
          }
        />
      </Section>

      {/* 03 / Design Process */}
      <Section id="design-process">
        {/* "03 / Design Process" sits above the Row instead of inside its
            own eyebrow column, so the body text lines up with "Moodboard"
            (the subheader) rather than with the eyebrow above it. mb-2, not
            the old -mt-0.5 (a line-height-overlap hack) — same real gap
            Row's own eyebrow now uses, so this reads identically to it and
            to CyberSea's "06 / Learnings" restructure. */}
        <p className={`${TEXT.subheader} ${MEASURE} mb-2`}>03 / Design Process</p>
        <Row
          heading="Moodboard"
          media={
            <CaseStudyImage
              src="/images/projects/skinsprout/moodboard.avif"
              alt="Moodboard of skincare apps and modern, simplistic UI references"
              ratio="1024/648"
              bg={false}
            />
          }
        >
          <p>
            In order to fully understand the vision, I created a mood board. The main
            inspiration was made of skincare apps and other apps with modern,
            simplistic UI.
          </p>
        </Row>

        <Row
          heading="User Flow Chart"
          media={
            <CaseStudyImage
              src="/images/projects/skinsprout/map.avif"
              alt="User flow chart for adding a new item to the shelf"
              ratio="1024/300"
              bg={false}
            />
          }
        >
          <p>
            I didn&apos;t feel the need to make a chart for every interaction as I
            already had a pretty good idea of what the app should look like. However, I
            did make one for some areas where I felt unsure, such as{" "}
            <TextHighlight color={HIGHLIGHT}>how adding new items to the shelf would look.</TextHighlight>
          </p>
        </Row>

        {/* CHECK: "Branding" had no body copy in what you sent — just the
            heading, matching the group-label rows in Spotify's own page
            ("Spotify's Design System", "Branding"). Add real copy once
            it's ready.
            Was a hand-rolled <div><p>heading</p><div className="-mt-0.5">
            image</div></div> — that -mt-0.5 was borrowed from the eyebrow-
            to-heading idiom elsewhere in this file (a near-zero
            compensation for line-height, not a real gap), so this title
            sat almost flush against the image below it: a visibly tighter
            gap than "Design Choices"/"Problem Statement" have to THEIR own
            media below (both plain Rows, whose own mediaGap gives a real
            mt-2 when there's no body copy — see Row's own comment in
            CaseStudyKit.tsx). Switched to an actual Row (same heading/
            headingClassName/media shape "Wireframing" below already uses)
            so this gets that same mt-2 gap for free, and can't quietly
            drift out of sync with it again the way a second hand-tuned
            magic number could. */}
        <Row
          heading="Branding"
          headingClassName={TEXT.header}
          media={
            <CaseStudyImage
              src="/images/projects/skinsprout/branding.avif"
              alt="SkinSprout brand mark, color palette, typography, and buttons"
              ratio="1024/590"
              bg={false}
            />
          }
        />

        <Row
          heading="Wireframing"
          headingClassName={TEXT.header}
          media={
            <CaseStudyImage
              src="/images/projects/skinsprout/wireframe.avif"
              alt="Low-fidelity wireframes of the SkinSprout screens and flow"
              ratio="1516/2048"
              bg={false}
            />
          }
        >
          <p>
            I mapped out the screens + flow using low-fidelity wireframes, ensuring
            navigation was smooth.
          </p>
        </Row>

        <Row
          heading="Testing"
          media={
            <StatRow
              bg={HIGHLIGHT}
              stats={[
                { stat: "5/5", caption: "Completed the flow without any help." },
                { stat: "4/5", caption: "found the information easy to read." },
                { stat: "3/5", caption: "Had trouble editing products inside the shelf." },
              ]}
            />
          }
        >
          <p>
            The low-fi was my first iteration to ensure everything made sense. I tested
            the flow with{" "}
            <TextHighlight color={HIGHLIGHT}>5 users who all know different amounts of skincare.</TextHighlight>
          </p>
        </Row>

        <div className="space-y-10">
          <Row
            eyebrow="Design Decisions"
            heading="Challenge"
            media={
              <HighlightBox bg="#fbeded">
                How might we surface user-entered data (ratings, notes, purchase history) without overwhelming the screen?
              </HighlightBox>
            }
          />

          <div className="space-y-10">
            {/* Before */}
            <div>
              <p className="font-body text-[14px] font-medium leading-tight text-black text-left">
                Before
              </p>
              <div className="mt-2.5 grid grid-cols-1 items-start md:grid-cols-[14rem_1fr] lg:grid-cols-[16rem_1fr] md:gap-x-8 lg:gap-x-12">
                <div className="w-full flex-shrink-0">
                  <CaseStudyImage
                    src="/images/projects/skinsprout/before-shelf.png"
                    alt="Pop-up screen wireframe before redesign"
                    ratio="453/912"
                    bg={false}
                  />
                </div>
                <div className="space-y-3.5 mt-8 md:mt-0">
                  <h3 className="font-body text-[14px] font-normal leading-tight text-black md:text-[14px]">
                    Pop-up Screen
                  </h3>
                  <ul className="space-y-2.5">
                    {[
                      "Busy and dense",
                      "Difficult to navigate (how will scroll look?)",
                      "Poor information architecture (where do I look first?)",
                    ].map((text) => (
                      <li key={text} className="flex items-start gap-2.5">
                        <span
                          className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#d65b5b] text-white"
                          aria-hidden="true"
                        >
                          <svg
                            width="8"
                            height="8"
                            viewBox="0 0 12 12"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                          >
                            <path d="M2.5 2.5L9.5 9.5M9.5 2.5L2.5 9.5" />
                          </svg>
                        </span>
                        <span className="font-body text-[14px] font-light leading-snug text-black md:text-[14px]">
                          {text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="rounded-[2px] px-5 py-5" style={{ backgroundColor: "#fbeded" }}>
              <p className="font-body text-[14px] font-light leading-relaxed text-center text-black">
                3/5 users flagged this as too unclear
              </p>
            </div>

            {/* After */}
            <div>
              <p className="font-body text-[14px] font-medium leading-tight text-black text-left">
                After
              </p>
              <div className="mt-2.5 grid grid-cols-1 items-start md:grid-cols-[28rem_1fr] lg:grid-cols-[30rem_1fr] md:gap-x-8 lg:gap-x-12">
                {/* The 2 wireframes side-by-side */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4 w-full md:w-[440px] lg:w-[460px] flex-shrink-0">
                  <div className="w-full">
                    <CaseStudyImage
                      src="/images/projects/skinsprout/after-shelf1.png"
                      alt="Slide-up tab wireframe partially open"
                      ratio="453/912"
                      bg={false}
                    />
                  </div>
                  <div className="w-full">
                    <CaseStudyImage
                      src="/images/projects/skinsprout/after-shelf2.png"
                      alt="Slide-up tab wireframe fully opened"
                      ratio="453/912"
                      bg={false}
                    />
                  </div>
                </div>

                <div className="space-y-3.5 mt-8 md:mt-0">
                  <h3 className="font-body text-[14px] font-normal leading-tight text-black md:text-[14px]">
                    Slide-up Tab
                  </h3>
                  <p className="font-body text-[14px] font-light leading-relaxed text-black md:text-[14px]">
                    Tap/slide up to bring the full tab up.
                  </p>
                  <ul className="space-y-2.5 pt-1">
                    {[
                      "Easy to navigate",
                      "Important info shown at once",
                    ].map((text) => (
                      <li key={text} className="flex items-start gap-2.5">
                        <span
                          className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#3b9a5f] text-white"
                          aria-hidden="true"
                        >
                          <svg
                            width="9"
                            height="9"
                            viewBox="0 0 12 12"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M2.5 6.5L5 9L9.5 3" />
                          </svg>
                        </span>
                        <span className="font-body text-[14px] font-light leading-snug text-black md:text-[14px]">
                          {text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>{/* end space-y-10 Before/After */}
        </div>{/* end outer space-y-10 wrapping Challenge + Before/After */}

        <Row heading="Decision">
          <p>
            A slide-up tab made much more sense as the important info was immediately displayed. This way, users had significantly more control over what they wanted to view.
          </p>
        </Row>
      </Section>

      {/* 04 / Final Project */}
      <Section id="final-project">
        <Row
          eyebrow="04 / Final Project"
          heading="Screens"
          media={
            // CHECK: no real final-screens grid yet.
            <PlaceholderBox
              ratio="16/9"
              label="Final SkinSprout app screens"
              highlightColor={HIGHLIGHT}
            />
          }
          after={
            // CHECK: this is the biggest one — the Figma link Amy pasted
            // (".../spotify-game?...") is literally the Spotify Guessr
            // prototype link, carried over from that case study while this
            // page was being drafted. Swap in the real SkinSprout Figma URL
            // before this goes live.
            <CaseStudyCta
              href="https://www.figma.com/proto/0i9bMQFOCCtSDtrcVcJqNO/spotify-game?node-id=66-264&starting-point-node-id=66%3A264&t=hoMOqtYUHmmOuSGe-1"
              highlightColor={HIGHLIGHT}
            >
              Check out the Figma prototype!
            </CaseStudyCta>
          }
        />
      </Section>

      {/* 05 / Learnings */}
      <Section id="learnings">
        <p className={`${TEXT.subheader} ${MEASURE} mb-2`}>05 / Learnings</p>
        <Row heading="Research first">
          <p>
            This was my first complete solo project. As silly as it sounds, I
            didn&apos;t realize the importance of research in the past (my old workflow
            was pretty messed up, it was idea &rarr; execution &rarr; maybe conduct a
            bit of research to back it up). I now know that research is quite literally
            the most important step in UX. (Maybe I can even say I&apos;m pretty good
            at it now.)
          </p>
        </Row>
      </Section>
    </CaseStudyLayout>
  );
}

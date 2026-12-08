"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  MEASURE,
  CaseStudyHero,
  CaseStudyLayout,
  PlaceholderBox,
  Row,
  Section,
  StatRow,
  TEXT,
  type SectionNavItem,
} from "@/components/case-studies/CaseStudyKit";
import { ConstructionSign } from "@/components/ui/UnderConstruction";
import TextHighlight from "@/components/case-studies/TextHighlight";
import BlueprintCRM, { type CRMFocus, type CRMScene } from "@/components/case-studies/blueprint/BlueprintCRM";
import crmStyles from "@/components/case-studies/blueprint/BlueprintCRM.module.css";

// Blueprint case study (Amy, 2026-12-06): plan at
// https://claude.ai/artifact/1GN8qPcvcHxArm52ASNUUU. Built around live,
// clickable screens of her Volunteer CRM (blueprint/BlueprintCRM.tsx).
// Copy: Amy's own edit in the Blueprint copy doc
// (https://claude.ai/artifact/3v2yQTY1hJ1Y4cJgZLSh2X), 2026-12-08.
// `CHECK:` marks copy that still needs Amy's real detail before launch.

// Off while the rest of the case study is under construction.
const SHOW_REST = false;

const HIGHLIGHT = "#e4ecfd"; // Blueprint's light blue (the card's tint)

const SECTION_NAV: SectionNavItem[] = [
  { id: "overview", label: "01 Overview" },
  // 02 to 05 come back when the rest is finished (they sit under the
  // under-construction fade for now).
];

const META = [
  { label: "TEAM", values: ["2 PMs", "2 designers (+ me!)", "5 developers"] },
  { label: "ROLE", values: ["UX Designer", "Brand + UI Designer"] },
  { label: "TIMELINE", values: ["Sep – Dec 2026"] },
];

// Small grey caption under a live demo: what to try.
function Try({ children }: { children: ReactNode }) {
  return <p className={`${TEXT.subheader} mt-[var(--space-sm)] text-center`}>{children}</p>;
}

// A short dash list of a feature's parts (same style as the kit's BulletList).
function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span aria-hidden="true">–</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

// Step-by-step feature showcase (Amy, 2026-12-08: show each part one by one
// so readers don't have to play with it). The live CRM plays each step's
// scene in turn while it's on screen; the steps under it say what's showing,
// with a thin line filling for the current one. Click a step to jump to it;
// hovering the CRM pauses it so readers can take over.
const STEP_MS = 4500;
type Step = { text: string; scene: CRMScene };
function Showcase({ focus, steps, height = 560 }: { focus: CRMFocus; steps: Step[]; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [inView, setInView] = useState(false);
  const [hover, setHover] = useState(false);
  const running = inView && !hover;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The bar's animationend advances the step, so pausing (hover, scrolled
  // away) holds both the bar and the step.
  const next = () => setStep((n) => (n + 1) % steps.length);

  return (
    <div ref={ref} className={MEASURE}>
      <div onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
        <BlueprintCRM focus={focus} scene={steps[step].scene} height={height} />
      </div>
      <ol className="mt-[var(--space-md)] grid grid-cols-1 gap-[var(--space-sm)] sm:auto-cols-fr sm:grid-flow-col">
        {steps.map((s, n) => (
          <li key={s.text}>
            <button
              onClick={() => setStep(n)}
              className={`block w-full ${TEXT.content}`}
              style={{ opacity: n === step ? 1 : 0.4, transition: "opacity 200ms" }}
            >
              <span className="mb-[var(--space-xs)] block h-[2px] overflow-hidden rounded-full bg-black/10">
                {n === step && (
                  <span
                    key={step}
                    className={`block h-full rounded-full bg-black ${crmStyles.stepBar} ${running ? "" : crmStyles.stepPaused
                      }`}
                    style={{ ["--step-ms" as string]: `${STEP_MS}ms` }}
                    onAnimationEnd={next}
                  />
                )}
              </span>
              {s.text}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Amy's four tries at where Accept / Reject live, as tiny sketches of the
// applications table. Only the last one is in colour.
const TRIES = [
  { name: "Actions on every row", why: "Felt repetitive" },
  {
    name: "Actions only on hover",
    why: "Hid an important action, and would be difficult for someone not tech-savvy to use",
  },
  { name: "Always visible at the top, disabled when not selected", why: "Took up too much space the table needed" },
  { name: "In the table header, after an admin selects applicants", why: "What I went with" },
];
function MiniTable({ kind }: { kind: number }) {
  const final = kind === 3;
  const ink = final ? "#2563eb" : "#bdbdbd";
  const btns = (
    <span className="flex gap-[3px]">
      <span className="h-[7px] w-[14px] rounded-[2px]" style={{ background: final ? "#cfe8d6" : "#e3e3e3" }} />
      <span className="h-[7px] w-[14px] rounded-[2px]" style={{ background: final ? "#f6d4d4" : "#e3e3e3" }} />
    </span>
  );
  return (
    <div className="rounded-[2px] border border-black/10 bg-white p-[8px]">
      {kind === 2 && <div className="mb-[6px] flex justify-end">{btns}</div>}
      <div
        className="mb-[4px] flex h-[12px] items-center justify-between rounded-[2px] px-[4px]"
        style={{ background: final ? "#dce8fd" : "#f1f1f1" }}
      >
        <span className="h-[3px] w-[24px] rounded" style={{ background: final ? ink : "#cfcfcf" }} />
        {final && btns}
      </div>
      {[0, 1, 2, 3].map((r) => (
        <div key={r} className="flex h-[12px] items-center justify-between px-[4px]">
          <span className="flex items-center gap-[4px]">
            <span
              className="h-[6px] w-[6px] rounded-[1px] border"
              style={{ borderColor: ink, background: final && r < 2 ? ink : "transparent" }}
            />
            <span className="h-[3px] w-[34px] rounded bg-black/15" />
          </span>
          {(kind === 0 || (kind === 1 && r === 1)) && btns}
        </div>
      ))}
    </div>
  );
}
function Tries() {
  return (
    <div className="grid grid-cols-2 gap-[var(--space-md)] sm:grid-cols-4">
      {TRIES.map((t, i) => (
        <div key={t.name} style={{ opacity: i === 3 ? 1 : 0.6 }}>
          <MiniTable kind={i} />
          <p className={`${TEXT.content} mt-[var(--space-sm)]`}>
            {i + 1}. {t.name}
          </p>
          <p className={TEXT.subheader}>{t.why}</p>
        </div>
      ))}
    </div>
  );
}

export default function BlueprintCaseStudy() {
  return (
    <CaseStudyLayout sectionNav={SECTION_NAV}>
      <CaseStudyHero
        title="Reusable CRMs for NPOs"
        subtitle="A volunteer CRM template, so Blueprint can say yes to the nonprofits it used to turn away."
        // What phones show (the live CRM is desktop only).
        heroSrc="/images/projects/blueprint/cover-grain.webp"
        heroAlt="Blueprint's Volunteer CRM"
        // The big opener, like Spotify Guessr: Blueprint has a playable demo.
        heroStyle="preview"
        highlightColor={HIGHLIGHT}
        meta={META}
        heroDemo={
          <div className={crmStyles.hero}>
            <div className={crmStyles.heroGrain} />
            <div className={crmStyles.heroWin}>
              <BlueprintCRM focus="app" fill />
            </div>
          </div>
        }
        tldr={"Only ~2/50 Blueprint projects are still used after handoff. Blueprint turns away non-profits with needs that seem too simple, like volunteer tracking or onboarding... but these are the tools clients WOULD keep using.\n\nSo we designed + built a library including: an onboarding, volunteer CRM, and more that Forward Deployed Engineers can directly use with future clients, so that Blueprint can take on more projects, faster!"}
      />

      {/* 01 / Overview */}
      <Section id="overview">
        <Row eyebrow="01 / Overview" heading="What is Blueprint?">
          <p>
            UW Blueprint is a design team at Waterloo that builds tech for NPOs. Each term, Blueprint scopes new
            NPOs to work with, but only a small number of completed projects remain in use after handoff.
          </p>
          <p className="mt-[var(--space-md)]">
            At the same time,{" "}
            <TextHighlight color={HIGHLIGHT}>
              many nonprofits were being turned away despite needing relatively simple tools
            </TextHighlight>
            , like volunteer trackers, onboarding flows and CRMs.
          </p>
        </Row>
        {/* CHECK: both numbers were quoted verbally in a presentation; confirm before launch. */}
        <div className={MEASURE}>
          <StatRow bg={HIGHLIGHT} stats={[{ stat: "2/50", caption: "Blueprint projects are still used after handoff" }]} />
        </div>

        <Row heading="How we make things easier & faster">
          <p>
            For Winter 2027, Blueprint introduced a Forward Deployed Engineer (FDE) role. FDEs work directly
            with NPOs, acting as an in-between of an engineer and product manager.
          </p>
          <p className="mt-[var(--space-md)]">
            My team, Forward Deployed Infrastructure, designed + built the reusable templates they start from. I
            owned the Volunteer CRM and the sign-in flow!
          </p>
          <p className="mt-[var(--space-md)]">
            The idea is that FDEs can rebrand each template page, adapting it to become client-specific, and hand
            off a finished product QUICKLY without building everything from scratch.
          </p>
          <p className="mt-[var(--space-md)]">
            <TextHighlight color={HIGHLIGHT}>
              We wanted to make smaller, repeatable projects easier to deliver, while giving NPOs tools
              they&apos;re more likely to keep using.
            </TextHighlight>
          </p>
        </Row>
        <div className={MEASURE}>
          <StatRow bg={HIGHLIGHT} stats={[{ stat: "8/10", caption: "projects currently in scoping could start from this template" }]} />
        </div>

      </Section>

      {/* Work in progress (Amy, 2026-12-08): from "We already have clients!"
          on, only the under-construction sign shows. The finished copy stays
          here, unrendered, until SHOW_REST is turned on. */}
      {SHOW_REST && (
        <div>
          <Row
            heading="We already have clients!"
            media={
              // CHECK: to be drawn in the site's hand-drawn line style.
              <PlaceholderBox
                ratio="16/7"
                label="Diagram: Blueprint → FDE team → template → rebrand → add features → handoff, to VITA Centre, Jane Finch Centre and Out on the Shelf"
                highlightColor={HIGHLIGHT}
              />
            }
          />
          <div className="space-y-[var(--space-2xl)]">

            {/* 02 / Features */}
            <Section id="features">
              <Row
                eyebrow="02 / Features"
                heading="Onboarding"
                media={
                  // CHECK: Amy is exporting these at 2x from Figma ("final design").
                  <PlaceholderBox ratio="3/1" label="Log in · Create account · Reset password" highlightColor={HIGHLIGHT} />
                }
              >
                <Bullets
                  items={[
                    "Allows volunteers to log in, create account and reset password",
                    "Branding: team photo and logo on the left",
                    "FDE role: swap photo, logo and colours",
                  ]}
                />
              </Row>

              <Row heading="Volunteer tracking" />
              <Showcase
                focus="filters"
                steps={[
                  { text: "Admins have a view of all volunteers in their org", scene: "directory" },
                  {
                    text: "Click into a profile to open it in a side panel, showing their info (+ can full screen)",
                    scene: "profile",
                  },
                ]}
              />

              <Row heading="Volunteer applications" />
              <Showcase
                focus="applications"
                steps={[
                  { text: "Admins view applications, and can accept/reject", scene: "apps" },
                  { text: "Select volunteers for bulk accept/reject", scene: "appsSelect" },
                  { text: "Click in for a more detailed view of the app!", scene: "appDetail" },
                ]}
              />
            </Section>

            {/* 03 / Challenges */}
            <Section id="challenges">
              <Row eyebrow="03 / Challenges" heading="Designing with a rebrand in mind">
                <p>
                  Every client requires a different branding, so the product needed to work beyond Blueprint&apos;s own
                  identity. We made this easy; the FDEs only need to change the team photo on sign-in, the logo, and a
                  brand colour.
                </p>
              </Row>
              <div className={MEASURE}>
                <BlueprintCRM focus="brand" height={640} />
                <Try>Same CRM, different nonprofits. Switch between them.</Try>
              </div>

              <Row heading="Viewing profiles without losing context">
                <p>
                  Opening a volunteer shows their profile in a side panel instead of a new page, so admins can compare
                  several volunteers without losing their place in the filtered directory. When more space is needed,
                  the panel expands into a full page.
                </p>
              </Row>
              <div className={MEASURE}>
                <BlueprintCRM focus="profile" height={600} />
                <Try>Click any volunteer.</Try>
              </div>

              <Row heading="How do we make Accept/Reject visible without it taking up too much space?">
                <p>This went through 4 iterations!</p>
              </Row>
              <div className={MEASURE}>
                <Tries />
              </div>
              <div className={`${MEASURE} ${TEXT.content}`}>
                <p>
                  <TextHighlight color={HIGHLIGHT}>
                    The trade-off: it isn&apos;t visible unless you&apos;re selecting applicants.
                  </TextHighlight>
                </p>
                <p className="mt-[var(--space-md)]">
                  Why did I still go with it? The only time someone needs a group action is when they have already
                  selected people; otherwise they are reviewing applicants one by one inside each profile, which has
                  its own buttons.
                </p>
              </div>

              <Row heading="Making bulk actions safe">
                <p>
                  Bulk decisions have real consequences for applicants, so both actions have safeguards. Accepting asks
                  you to confirm the number of selected applicants. Rejecting requires a reason, which is saved to each
                  applicant&apos;s history. Both can be undone right after.
                </p>
              </Row>
              <div className={MEASURE}>
                <BlueprintCRM focus="applications" height={600} />
                <Try>Select a few applicants, accept them, then undo.</Try>
              </div>
            </Section>

            {/* 04 / Outcome */}
            <Section id="outcome">
              <Row eyebrow="04 / Outcome" heading="A foundation for the next three nonprofits">
                <p>
                  The templates are complete. In Winter 2027, FDE teams will build on them for VITA Centre, Jane Finch
                  Centre and Out on the Shelf, starting from working sign-in and volunteer management instead of
                  rebuilding them for each client.
                </p>
                <p className="mt-[var(--space-md)]">
                  Long-term success will be measured by two things: how many projects Blueprint ships each term, and
                  how many are still in use after handoff. Neither has been measured yet.
                </p>
              </Row>
            </Section>

            {/* 05 / Reflection */}
            <Section id="reflection">
              <Row eyebrow="05 / Reflection" heading="Simpler interfaces are often better">
                <p>
                  My early iterations relied heavily on cards, which made the dashboard feel generic and fragmented.
                  Moving more information into straightforward tables and sections gave it better structure. I also
                  learned to size layouts around their content instead of stretching sparse information across the
                  page.
                </p>
              </Row>
              <Row heading="Designing for reuse changes how you make decisions">
                <p>
                  This template had to work for nonprofits I hadn&apos;t met yet, so every choice needed to hold up
                  across different branding, users and future features. I started thinking past the screen in front
                  of me, to how another team would build on it.
                </p>
              </Row>
            </Section>
          </div>
        </div>
      )}
      <div className="mt-[var(--space-3xl)]">
        <ConstructionSign />
      </div>
    </CaseStudyLayout>
  );
}

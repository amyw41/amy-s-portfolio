"use client";

import type { ReactNode } from "react";
import {
  MEASURE,
  CaseStudyHero,
  CaseStudyLayout,
  HighlightBox,
  PlaceholderBox,
  Row,
  Section,
  TEXT,
  type SectionNavItem,
} from "@/components/case-studies/CaseStudyKit";
import TextHighlight from "@/components/case-studies/TextHighlight";
import BlueprintCRM from "@/components/case-studies/blueprint/BlueprintCRM";
import crmStyles from "@/components/case-studies/blueprint/BlueprintCRM.module.css";

// Blueprint case study (Amy, 2026-12-06): plan at
// https://claude.ai/artifact/1GN8qPcvcHxArm52ASNUUU. Built around live,
// clickable screens of her Volunteer CRM (blueprint/BlueprintCRM.tsx).
// `CHECK:` marks copy that still needs Amy's real detail before launch.

const HIGHLIGHT = "#e4ecfd"; // Blueprint's light blue (the card's tint)

const SECTION_NAV: SectionNavItem[] = [
  { id: "overview", label: "01 Overview" },
  { id: "getting-in", label: "02 Getting in" },
  { id: "decisions", label: "03 Decisions" },
  { id: "outcome", label: "04 Outcome" },
  { id: "reflection", label: "05 Reflection" },
];

const META = [
  // CHECK: Amy wasn't sure of the dev count.
  { label: "TEAM", values: ["3 designers, 2 PMs, 4 developers"] },
  { label: "ROLE", values: ["UX Designer", "Brand + UI Designer"] },
  { label: "TIMELINE", values: ["Sep – Dec 2026"] },
];

// Small grey caption under a live demo: what to try.
function Try({ children }: { children: ReactNode }) {
  return <p className={`${TEXT.subheader} mt-[var(--space-sm)] text-center`}>{children}</p>;
}

// Amy's four tries at where Accept / Reject live, as tiny sketches of the
// applications table. Only the last one is in colour.
const TRIES = [
  { name: "Every row", why: "Too repetitive" },
  { name: "On hover", why: "Easy to miss, and hard to tell which applicant they belonged to" },
  { name: "Always visible", why: "Took up space the table needed" },
  { name: "On selection", why: "There when it's needed. What I chose" },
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
          <p className={`${TEXT.content} mt-[var(--space-sm)]`}>{t.name}</p>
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
        title="Reusable CRMs for NPOs @ Blueprint"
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
        tldr="Only 2 of roughly 50 Blueprint projects remain in use after handoff. Meanwhile, nonprofits with simpler, repeatable needs were being turned away. I designed a reusable sign-in flow and Volunteer CRM that future Forward Deployed Engineers can adapt for different nonprofits, helping Blueprint take on more projects without starting from scratch."
      />

      {/* 01 / Overview (copy: Amy's revision, 2026-12-06) */}
      <Section id="overview">
        <Row eyebrow="01 / Overview" heading="The problem">
          <p>
            UW Blueprint is a student design team at Waterloo that builds technology for nonprofits. Each term,
            nonprofits pitch projects for Blueprint to take on, but only a small number of completed projects
            remain in use after handoff.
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
        <HighlightBox bg={HIGHLIGHT} className={MEASURE}>
          Only about 2 of every 50 Blueprint projects are still used after handoff.
        </HighlightBox>

        <Row heading="A reusable starting point for nonprofit projects">
          <p>
            In Winter 2027, Blueprint is introducing a Forward Deployed Engineer (FDE) role. FDEs work directly
            with nonprofits to build and adapt software around their needs.
          </p>
          <p className="mt-[var(--space-md)]">
            My team, Forward Deployed Infrastructure, designs the reusable templates they start from. FDEs can
            rebrand each template, extend it with client-specific features, and hand off a tailored product
            without building everything from scratch.
          </p>
          <p className="mt-[var(--space-md)]">
            The goal is to make smaller, repeatable projects easier to deliver, while giving nonprofits tools
            they&apos;re more likely to keep using.
          </p>
        </Row>
        <HighlightBox bg={HIGHLIGHT} className={MEASURE}>
          About 8 in 10 projects currently in scoping could start from this template.
        </HighlightBox>

        <Row
          heading="One template, multiple nonprofits"
          media={
            // CHECK: to be drawn in the site's hand-drawn line style.
            <PlaceholderBox
              ratio="16/7"
              label="Diagram: Blueprint → FDE team → template → rebrand → add features → handoff, to VITA Centre, Jane Finch Centre and Out on the Shelf"
              highlightColor={HIGHLIGHT}
            />
          }
        />
      </Section>

      {/* 02 / Getting in */}
      <Section id="getting-in">
        <Row
          eyebrow="02 / Getting in"
          heading="A consistent entry point for every nonprofit"
          media={
            // CHECK: Amy is exporting these at 2x from Figma ("final design").
            <PlaceholderBox ratio="3/1" label="Log in · Create account · Reset password" highlightColor={HIGHLIGHT} />
          }
        >
          <p>
            The sign-in, sign-up and password reset flows share one layout: a team photo and logo on the left,
            with a focused form on the right. Google sign-in comes first to make getting started easier.
          </p>
          <p className="mt-[var(--space-md)]">
            Since every nonprofit uses the same entry point, the layout stays consistent across projects. FDEs
            only need to swap the photo, logo and colours to make it their own.
          </p>
        </Row>
      </Section>

      {/* 03 / Decisions */}
      <Section id="decisions">
        <Row eyebrow="03 / Decisions" heading="Designed to be rebranded">
          <p>
            Every FDE project starts with customization, so the product needed to work beyond Blueprint&apos;s
            own identity. Branding comes down to a few interchangeable pieces: the team photo on sign-in, the
            logo, an accent colour and its lighter tint. {/* CHECK: confirm against the real design system. */}
          </p>
          <p className="mt-[var(--space-md)]">
            The layouts and components underneath don&apos;t rely on Blueprint-specific imagery or copy, so they
            carry across nonprofits without redesigning the interface.
          </p>
        </Row>
        <div className={MEASURE}>
          <BlueprintCRM focus="brand" height={640} />
          <Try>Same CRM, different nonprofits. Switch between them.</Try>
        </div>

        <Row heading="Finding the right volunteer, faster">
          <p>
            Admins often open the directory looking for someone with specific skills, such as a Spanish-speaking
            math tutor. Rather than sending them to a separate search page, I placed filters directly above the
            volunteer table. Active filters appear as removable chips, so admins can adjust their search without
            losing context.
          </p>
        </Row>
        <div className={MEASURE}>
          <BlueprintCRM focus="filters" height={600} />
          <Try>Open Skills and select two.</Try>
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

        <Row heading="Making bulk actions contextual">
          <p>
            Accept and Reject went through four iterations. Actions on every row felt repetitive, buttons on hover
            were easy to miss, and keeping them at the top all the time took up space the table needed.
          </p>
          <p className="mt-[var(--space-md)]">
            <TextHighlight color={HIGHLIGHT}>
              I settled on showing bulk actions in the table header only after an admin selects applicants.
            </TextHighlight>{" "}
            The only time someone needs a group action is when they have already selected people; otherwise
            they are reviewing applicants one by one inside each profile, which has its own buttons.
          </p>
          <p className="mt-[var(--space-md)]">
            The trade-off is that bulk actions aren&apos;t visible until you select someone, but I chose to keep
            the default table focused.
          </p>
        </Row>
        <div className={MEASURE}>
          <Tries />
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
    </CaseStudyLayout>
  );
}

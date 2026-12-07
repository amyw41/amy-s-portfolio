import { notFound } from "next/navigation";
import type { ComponentType } from "react";
import { PROJECTS } from "@/lib/projects";
import SkinSproutCaseStudy from "@/components/case-studies/SkinSproutCaseStudy";
import CyberSeaCaseStudy from "@/components/case-studies/CyberSeaCaseStudy";
import SpotifyCaseStudy from "@/components/case-studies/SpotifyCaseStudy";
import ExtrasCaseStudy from "@/components/case-studies/ExtrasCaseStudy";
import BlueprintCaseStudy from "@/components/case-studies/BlueprintCaseStudy";
import UnfinishedCaseStudy from "@/components/case-studies/UnfinishedCaseStudy";
import { UNDER_CONSTRUCTION } from "@/lib/underConstruction";

// Keyed by this site's own project slug (lib/projects.ts) — "spotify", not
// jar-portfolio's "spotify-guessr", so this map alone is the single source
// of truth for which projects have a written case study. Every current
// project has one; a future project added to PROJECTS without an entry
// here just 404s (see notFound() below) rather than falling back to a
// generic placeholder shell — there's no such shell on this site, and
// building one wasn't asked for.
//
// "extras" is the one entry here with no matching PROJECTS slug — it has no
// category (see ExtrasCard.tsx's own comment) so it was never a `Project`
// to begin with. generateStaticParams below adds its own path for it
// separately, since the PROJECTS-driven line can't pick it up.
const CASE_STUDIES: Record<string, ComponentType> = {
  skinsprout: SkinSproutCaseStudy,
  cybersea: CyberSeaCaseStudy,
  spotify: SpotifyCaseStudy,
  extras: ExtrasCaseStudy,
  blueprint: BlueprintCaseStudy,
};

// Prerenders one static page per project that actually has a case study —
// no point generating a route for a project slug that would just 404. This
// route lives at the site root (app/[slug]/) rather than app/projects/
// [slug]/ — moved per request ("amyz.wang/name" instead of "amyz.wang/
// projects/name") — so every entry here is a top-level path; a static
// sibling route (about/, playground/) always wins over this dynamic segment
// for the same path, so there's no collision risk as long as no project
// slug is ever literally "about" or "playground".
export function generateStaticParams() {
  const projectSlugs = PROJECTS.filter(
    (project) => project.slug in CASE_STUDIES || UNDER_CONSTRUCTION.caseStudies.has(project.slug),
  ).map((project) => ({
    slug: project.slug,
  }));
  return [...projectSlugs, { slug: "extras" }];
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const CaseStudy = CASE_STUDIES[slug];
  // Not finished (lib/underConstruction.ts; Amy's mock, 2026-11-26): the case
  // study's header (title, cover, facts) with the sign under it.
  // A case study being written (Blueprint, 2026-12-06) shows on the dev
  // server only; the live site keeps its under-construction sign until Amy
  // takes it off lib/underConstruction.ts.
  const preview = process.env.NODE_ENV === "development" && Boolean(CaseStudy);
  if (UNDER_CONSTRUCTION.caseStudies.has(slug) && !preview) return <UnfinishedCaseStudy slug={slug} />;
  if (!CaseStudy) notFound();

  return <CaseStudy />;
}

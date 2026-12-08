// The facts on an unfinished case study's page (app/[slug]/page.tsx: its
// header, then the under-construction sign; Amy's mock, 2026-11-26). Finished
// case studies keep their own (their META). CHECK (Amy): UW Flow's are guesses.
export const UNFINISHED_FACTS: Record<string, { label: string; values: string[] }[]> = {
  cybersea: [
    { label: "TEAM", values: ["1 designer, 2 devs"] },
    { label: "ROLE", values: ["Design Engineer"] },
    { label: "TIMELINE", values: ["Jan 2026 (36h)"] },
  ],
  spotify: [
    { label: "TEAM", values: ["1 designer, 1 dev"] },
    { label: "ROLE", values: ["Product Designer"] },
    { label: "TIMELINE", values: ["June 2026"] },
  ],
  skinsprout: [
    { label: "TEAM", values: ["1 designer (solo)"] },
    { label: "ROLE", values: ["Product Designer"] },
    { label: "TIMELINE", values: ["May 2026"] },
  ],
  uwflow: [
    { label: "TEAM", values: ["UW Flow"] },
    { label: "ROLE", values: ["Designer"] },
    { label: "TIMELINE", values: ["2026"] },
  ],
  blueprint: [
    { label: "TEAM", values: ["Forward Deployed Infrastructure", "3 designers, 2 PMs, 5 devs"] },
    { label: "ROLE", values: ["UX Designer", "Brand + UI Designer"] },
    { label: "TIMELINE", values: ["Sep – Dec 2026"] },
  ],
};

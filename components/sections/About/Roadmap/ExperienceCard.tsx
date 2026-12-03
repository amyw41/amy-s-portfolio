"use client";

import { FoilText, foilHostText, useFoil } from "@/components/ui/Foil";
import { EXPERIENCE, type ExperienceEntry } from "@/lib/experience";
import styles from "./Roadmap.module.css";

/** "Role @ Company", the company a link to its site (new tab), plain
 * black (2026-12-03: no gradient fill) with the site's foil hover, when it
 * has one. */
function Row({ entry, seed }: { entry: ExperienceEntry; seed: number }) {
  const foil = useFoil(seed);
  return (
    <li className={styles.expRow}>
      {entry.title} @{" "}
      {entry.url ? (
        <a
          className={`${styles.expLink} ${styles.expCompany} ${foilHostText}`}
          href={entry.url}
          target="_blank"
          rel="noopener noreferrer"
          {...foil.handlers}
        >
          <FoilText foil={foil}>{entry.company}</FoilText>
        </a>
      ) : (
        <span className={styles.expCompany}>{entry.company}</span>
      )}
    </li>
  );
}

/**
 * Amy's experience (lib/experience.ts) on a little paper note taped under
 * her photo (Amy's sketches, 2026-12-03): each group's heading, then
 * "Role @ Company" a line each. Beside the photo on phones.
 */
export default function ExperienceCard() {
  return (
    <aside className={styles.expCard} aria-label="Experience">
      <span className={styles.expTape} aria-hidden="true" />
      {EXPERIENCE.map((group, gi) => (
        <section key={group.label} className={styles.expGroup}>
          <h2 className={styles.expHeading}>{group.label}</h2>
          <ul className={styles.expRows}>
            {group.entries.map((entry, i) => (
              <Row key={entry.company} entry={entry} seed={700 + gi * 10 + i} />
            ))}
          </ul>
        </section>
      ))}
    </aside>
  );
}

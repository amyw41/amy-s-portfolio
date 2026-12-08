"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import styles from "./BlueprintCRM.module.css";

// A live, clickable rebuild of Amy's Volunteer CRM (Blueprint, Figma file
// "FD Designs", section "HIFI CONFIRMED FINISHED PAGES"), for the Blueprint
// case study. Like CyberSea's 3D viewer, it is the product's own UI, so it
// keeps Blueprint's styles inside the window rather than the site's.
//
// It is laid out at a fixed logical size (W x H) and scaled down to fit its
// box, so it looks the same at every width. `focus` picks what it opens on and
// how much of it shows: the whole app (the opener), or one part for a
// decision section. All names are fake (Amy: they already were in Figma).

const W = 1120;

// Blueprint, then sample nonprofits named in Amy's Figma archive.
type Brand = "blueprint" | "evergreen" | "commongood" | "brightside";
type View = "directory" | "applications";

type Volunteer = {
  name: string;
  skills: string[];
  program: string;
  days: number[]; // 0..4 = Mon..Fri
  last: string;
};

const VOLUNTEERS: Volunteer[] = [
  { name: "Priya Shah", skills: ["Math tutoring", "Spanish"], program: "Tutoring", days: [0, 2], last: "Nov 24, 2026" },
  { name: "Daniel Okafor", skills: ["Event setup", "Driving"], program: "Events", days: [4], last: "Nov 22, 2026" },
  { name: "Mei Lin", skills: ["Photography"], program: "Events", days: [1, 3], last: "Nov 21, 2026" },
  { name: "Lucas Moreno", skills: ["Spanish", "First aid"], program: "Food bank", days: [0, 1], last: "Nov 19, 2026" },
  { name: "Sara Haddad", skills: ["Math tutoring"], program: "Tutoring", days: [2, 3], last: "Nov 18, 2026" },
  { name: "Ethan Park", skills: ["Driving"], program: "Food bank", days: [4], last: "Nov 15, 2026" },
  { name: "Aisha Khan", skills: ["First aid", "Event setup"], program: "Events", days: [1], last: "Nov 14, 2026" },
  { name: "Noah Tremblay", skills: ["Photography", "Driving"], program: "Events", days: [3, 4], last: "Nov 12, 2026" },
  { name: "Grace Liu", skills: ["Math tutoring", "First aid"], program: "Tutoring", days: [0, 3], last: "Nov 10, 2026" },
  { name: "Omar Siddiqui", skills: ["Spanish"], program: "Food bank", days: [2], last: "Nov 9, 2026" },
  { name: "Chloe Martin", skills: ["Event setup"], program: "Events", days: [0, 4], last: "Nov 6, 2026" },
  { name: "Jonah Weiss", skills: ["Math tutoring", "Photography"], program: "Tutoring", days: [1, 2], last: "Nov 3, 2026" },
];

const SKILLS = ["Math tutoring", "Spanish", "Event setup", "Photography", "First aid", "Driving"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

type AppStatus = "pending" | "accepted" | "rejected";
const APPLICANTS = [
  { name: "Hana Yoshida", program: "Tutoring", age: "2 days" },
  { name: "Marcus Bell", program: "Events", age: "3 days" },
  { name: "Leila Farah", program: "Food bank", age: "3 days" },
  { name: "Tom Becker", program: "Events", age: "5 days" },
  { name: "Ines Costa", program: "Tutoring", age: "6 days" },
  { name: "Ravi Menon", program: "Food bank", age: "1 week" },
  { name: "Zoe Adams", program: "Tutoring", age: "1 week" },
  { name: "Felix Wong", program: "Events", age: "2 weeks" },
];

const BRANDS: Record<Brand, { name: string; accent: string; soft: string; text: string }> = {
  blueprint: { name: "UW Blueprint", accent: "#2563eb", soft: "#dce8fd", text: "#1d4ed8" },
  evergreen: { name: "Evergreen", accent: "#2f7d4f", soft: "#dcefe2", text: "#25653f" },
  commongood: { name: "Common Good", accent: "#b5482f", soft: "#f6e1da", text: "#963a25" },
  brightside: { name: "Brightside", accent: "#b8641a", soft: "#f8e8d6", text: "#94500f" },
};

const email = (n: string, brand: Brand) =>
  `${n.toLowerCase().replace(" ", ".")}@${brand === "blueprint" ? "uwblueprint.org" : `${brand}.ca`}`;
const initials = (n: string) =>
  n
    .split(" ")
    .map((w) => w[0])
    .join("");

function Icon({ d, size = 16 }: { d: string; size?: number }) {
  return (
    <svg className={styles.icon} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d={d} />
    </svg>
  );
}
const I = {
  people: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  file: "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7ZM14 2v4a2 2 0 0 0 2 2h4M16 13H8M16 17H8",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z",
  cal: "M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM16 2v4M8 2v4M3 10h18",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M21 21l-4.3-4.3",
  chev: "m6 9 6 6 6-6",
  right: "m9 18 6-6-6-6",
  x: "M18 6 6 18M6 6l12 12",
  check: "M20 6 9 17l-5-5",
  expand: "M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7",
};

export type CRMFocus = "app" | "filters" | "profile" | "applications" | "brand";
// A preset state the case study's step-by-step showcases drive the CRM into
// (Amy, 2026-12-08: show each feature one by one, without the reader having
// to click around). The CRM stays clickable in every scene.
export type CRMScene = "directory" | "profile" | "apps" | "appsSelect" | "appDetail";

// What each applicant wrote, by program (fake, like the names).
const WHY: Record<string, string> = {
  Tutoring: "I tutored math through high school and want to keep helping students feel confident.",
  Events: "I love meeting people and helping big days run smoothly.",
  "Food bank": "My family relied on a food bank once, and I'd like to give back.",
};

export default function BlueprintCRM({
  focus = "app",
  height: fixedHeight = 720,
  fill = false,
  scene,
}: {
  focus?: CRMFocus;
  /** Drive the CRM into a preset state (the step-by-step showcases). */
  scene?: CRMScene;
  /** Logical height of the window (scaled with it). */
  height?: number;
  /** Fill the parent's height instead (the case-study header). */
  fill?: boolean;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);
  const [boxH, setBoxH] = useState(0);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      setScale(e.contentRect.width / W);
      setBoxH(e.contentRect.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const height = fill ? Math.max(400, boxH / scale) : fixedHeight;

  const [brand, setBrand] = useState<Brand>("blueprint");
  const [view, setView] = useState<View>(focus === "applications" ? "applications" : "directory");
  const [query, setQuery] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [profile, setProfile] = useState<number | null>(focus === "profile" ? 8 : null);
  const [full, setFull] = useState(false);
  const [app, setApp] = useState<number | null>(null);

  const [status, setStatus] = useState<AppStatus[]>(() => APPLICANTS.map(() => "pending"));
  const [tab, setTab] = useState<AppStatus>("pending");
  const [selected, setSelected] = useState<number[]>([]);
  const [modal, setModal] = useState<null | "accept" | "reject">(null);
  const [reason, setReason] = useState("");
  const [toast, setToast] = useState<null | { verb: string; ids: number[] }>(null);

  // Each showcase step resets the CRM to its scene. The profile step opens
  // the side panel, then expands it to full screen a beat later.
  useEffect(() => {
    if (!scene) return;
    setFilterOpen(false);
    setModal(null);
    setToast(null);
    setQuery("");
    setSkills([]);
    setReason("");
    let t: ReturnType<typeof setTimeout> | undefined;
    if (scene === "directory" || scene === "profile") {
      setView("directory");
      setFull(false);
      setProfile(scene === "profile" ? 0 : null);
      if (scene === "profile") t = setTimeout(() => setFull(true), 1800);
    } else {
      setView("applications");
      setTab("pending");
      setStatus(APPLICANTS.map(() => "pending"));
      setSelected(scene === "appsSelect" ? [0, 2, 3] : []);
      setApp(scene === "appDetail" ? 1 : null);
    }
    return () => clearTimeout(t);
  }, [scene]);

  const b = BRANDS[brand];
  const showSidebar = focus === "app" || focus === "brand";

  const rows = useMemo(
    () =>
      VOLUNTEERS.map((v, i) => ({ v, i })).filter(
        ({ v }) =>
          v.name.toLowerCase().includes(query.toLowerCase()) &&
          skills.every((s) => v.skills.includes(s)),
      ),
    [query, skills],
  );
  const shown = APPLICANTS.map((a, i) => ({ a, i })).filter(({ i }) => status[i] === tab);
  const count = (s: AppStatus) => status.filter((x) => x === s).length;

  const toggleSkill = (s: string) =>
    setSkills((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));
  const toggleSel = (i: number) =>
    setSelected((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]));

  const decide = (to: AppStatus) => {
    const ids = selected;
    setStatus((cur) => cur.map((s, i) => (ids.includes(i) ? to : s)));
    setToast({ verb: to === "accepted" ? "accepted" : "rejected", ids });
    setSelected([]);
    setModal(null);
    setReason("");
    setApp(null);
  };
  const undo = () => {
    if (!toast) return;
    setStatus((cur) => cur.map((s, i) => (toast.ids.includes(i) ? "pending" : s)));
    setToast(null);
  };
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const vars = {
    "--bp-accent": b.accent,
    "--bp-soft": b.soft,
    "--bp-text": b.text,
  } as CSSProperties;

  const p = profile !== null ? VOLUNTEERS[profile] : null;

  return (
    <div className={`${styles.outer} ${fill ? styles.fillOuter : ""}`}>
      <div ref={boxRef} className={styles.box} style={fill ? undefined : { height: height * scale }}>
        <div
          className={styles.win}
          style={{ ...vars, width: W, height, transform: `scale(${scale})` }}
          onClick={() => setFilterOpen(false)}
        >
          {showSidebar && (
            <aside className={styles.side}>
              <div className={styles.logo}>
                <span className={styles.logoMark}>{BRANDS[brand].name[0]}</span>
                {b.name}
              </div>
              <button
                className={`${styles.nav} ${view === "directory" ? styles.on : ""}`}
                onClick={() => setView("directory")}
              >
                <Icon d={I.people} />
                Volunteers
              </button>
              <button
                className={`${styles.nav} ${view === "applications" ? styles.on : ""}`}
                onClick={() => setView("applications")}
              >
                <Icon d={I.file} />
                Applications
                {count("pending") > 0 && <span className={styles.navCount}>{count("pending")}</span>}
              </button>
              <div className={styles.nav} aria-disabled>
                <Icon d={I.cal} />
                Events
              </div>
              <div className={styles.nav} aria-disabled>
                <Icon d={I.grid} />
                Reporting
              </div>
            </aside>
          )}

          <main className={styles.main}>
            <div className={styles.crumb}>
              {view === "directory" ? "Volunteers" : "Applications"} /{" "}
              <b>{view === "directory" ? "Directory" : "Review"}</b>
            </div>

            {view === "directory" ? (
              <>
                <div className={styles.head}>
                  <h3>Volunteer Directory</h3>
                  <span className={styles.total}>{rows.length} total</span>
                  <span className={`${styles.btn} ${styles.primary}`}>+ Add volunteer</span>
                </div>
                <div className={styles.bar}>
                  <label className={styles.search}>
                    <Icon d={I.search} />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search..."
                      aria-label="Search volunteers"
                    />
                  </label>
                  <div className={styles.filterWrap} onClick={(e) => e.stopPropagation()}>
                    <button
                      className={`${styles.filters} ${filterOpen || skills.length ? styles.filtersOn : ""}`}
                      onClick={() => setFilterOpen((o) => !o)}
                    >
                      Skills
                      {skills.length > 0 && <span className={styles.badge}>{skills.length}</span>}
                      <Icon d={I.chev} size={14} />
                    </button>
                    {filterOpen && (
                      <div className={styles.pop}>
                        <p className={styles.popTitle}>Filter by skill</p>
                        {SKILLS.map((s) => (
                          <button key={s} className={styles.popItem} onClick={() => toggleSkill(s)}>
                            <span className={`${styles.box2} ${skills.includes(s) ? styles.boxOn : ""}`}>
                              {skills.includes(s) && <Icon d={I.check} size={11} />}
                            </span>
                            {s}
                          </button>
                        ))}
                        {skills.length > 0 && (
                          <button className={styles.clear} onClick={() => setSkills([])}>
                            Clear filters
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                {skills.length > 0 && (
                  <div className={styles.chips}>
                    {skills.map((s) => (
                      <button key={s} className={styles.chip} onClick={() => toggleSkill(s)}>
                        {s} <Icon d={I.x} size={11} />
                      </button>
                    ))}
                  </div>
                )}
                <div className={styles.table}>
                  <div className={`${styles.th} ${styles.dirGrid}`}>
                    <span>Volunteer</span>
                    <span>Email</span>
                    <span>Skills</span>
                    <span>Last active</span>
                    <span />
                  </div>
                  {rows.map(({ v, i }) => (
                    <button
                      key={v.name}
                      className={`${styles.tr} ${styles.dirGrid} ${profile === i ? styles.rowOn : ""}`}
                      onClick={() => {
                        setProfile(i);
                        setFull(false);
                      }}
                    >
                      <span className={styles.who}>
                        <span className={styles.av}>{initials(v.name)}</span>
                        {v.name}
                      </span>
                      <span className={styles.muted}>{email(v.name, brand)}</span>
                      <span className={styles.muted}>{v.skills.join(", ")}</span>
                      <span className={styles.muted}>{v.last}</span>
                      <Icon d={I.right} size={14} />
                    </button>
                  ))}
                  {rows.length === 0 && <p className={styles.empty}>No volunteers match these filters.</p>}
                </div>

                {p && (
                  <div
                    className={`${styles.panel} ${full ? styles.panelFull : ""}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className={styles.panelTop}>
                      <span className={styles.muted}>Volunteer profile</span>
                      <span className={styles.panelIcons}>
                        <button onClick={() => setFull((f) => !f)} aria-label="Expand profile">
                          <Icon d={I.expand} size={15} />
                        </button>
                        <button onClick={() => setProfile(null)} aria-label="Close profile">
                          <Icon d={I.x} size={16} />
                        </button>
                      </span>
                    </div>
                    <div className={styles.who}>
                      <span className={`${styles.av} ${styles.avBig}`}>{initials(p.name)}</span>
                      <div>
                        <p className={styles.pName}>{p.name}</p>
                        <span className={styles.active}>Active</span>
                      </div>
                    </div>
                    <dl className={styles.facts}>
                      <dt>Email</dt>
                      <dd>{email(p.name, brand)}</dd>
                      <dt>Program</dt>
                      <dd>{p.program}</dd>
                      <dt>Last active</dt>
                      <dd>{p.last}</dd>
                    </dl>
                    <p className={styles.label}>Skills</p>
                    <div className={styles.chipsRow}>
                      {p.skills.map((s) => (
                        <span key={s} className={styles.tag}>
                          {s}
                        </span>
                      ))}
                    </div>
                    <p className={styles.label}>Availability</p>
                    <div className={styles.days}>
                      {DAYS.map((d, i) => (
                        <span key={d} className={p.days.includes(i) ? styles.dayOn : styles.day}>
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className={styles.head}>
                  <h3>Volunteer Applications</h3>
                </div>
                <div className={styles.tabs}>
                  {(["pending", "accepted", "rejected"] as AppStatus[]).map((t) => (
                    <button
                      key={t}
                      className={`${styles.tab} ${tab === t ? styles.tabOn : ""}`}
                      onClick={() => {
                        setTab(t);
                        setSelected([]);
                      }}
                    >
                      {t[0].toUpperCase() + t.slice(1)} <span className={styles.muted}>{count(t)}</span>
                    </button>
                  ))}
                </div>
                <div className={styles.table}>
                  {/* Amy's call: the bulk actions live in the table's header,
                      and only once rows are selected. */}
                  <div className={`${styles.th} ${styles.appGrid} ${selected.length ? styles.thSel : ""}`}>
                    <button
                      className={`${styles.box2} ${
                        selected.length && selected.length === shown.length ? styles.boxOn : ""
                      }`}
                      onClick={() =>
                        setSelected(selected.length === shown.length ? [] : shown.map(({ i }) => i))
                      }
                      aria-label="Select all"
                      disabled={tab !== "pending" || shown.length === 0}
                    >
                      {selected.length > 0 && selected.length === shown.length && <Icon d={I.check} size={11} />}
                    </button>
                    {selected.length ? (
                      <span className={styles.selBar}>
                        <b>{selected.length} selected</b>
                        <button className={`${styles.btn} ${styles.accept}`} onClick={() => setModal("accept")}>
                          Accept
                        </button>
                        <button className={`${styles.btn} ${styles.reject}`} onClick={() => setModal("reject")}>
                          Reject
                        </button>
                        <button className={styles.clearSel} onClick={() => setSelected([])}>
                          Clear
                        </button>
                      </span>
                    ) : (
                      <>
                        <span>Applicant</span>
                        <span>Email</span>
                        <span>Program</span>
                        <span>Waiting</span>
                      </>
                    )}
                  </div>
                  {shown.map(({ a, i }) => (
                    <div key={a.name} className={`${styles.tr} ${styles.appGrid} ${selected.includes(i) ? styles.rowOn : ""}`}>
                      {tab === "pending" ? (
                        <button
                          className={`${styles.box2} ${selected.includes(i) ? styles.boxOn : ""}`}
                          onClick={() => toggleSel(i)}
                          aria-label={`Select ${a.name}`}
                        >
                          {selected.includes(i) && <Icon d={I.check} size={11} />}
                        </button>
                      ) : (
                        <span />
                      )}
                      <button className={`${styles.who} ${styles.nameBtn}`} onClick={() => setApp(i)}>
                        <span className={styles.av}>{initials(a.name)}</span>
                        {a.name}
                      </button>
                      <span className={styles.muted}>{email(a.name, brand)}</span>
                      <span className={styles.muted}>{a.program}</span>
                      <span className={styles.muted}>{a.age}</span>
                    </div>
                  ))}
                  {shown.length === 0 && <p className={styles.empty}>Nothing here yet.</p>}
                </div>

                {app !== null && (
                  <div className={styles.panel} onClick={(e) => e.stopPropagation()}>
                    <div className={styles.panelTop}>
                      <span className={styles.muted}>Application</span>
                      <span className={styles.panelIcons}>
                        <button onClick={() => setApp(null)} aria-label="Close application">
                          <Icon d={I.x} size={16} />
                        </button>
                      </span>
                    </div>
                    <div className={styles.who}>
                      <span className={`${styles.av} ${styles.avBig}`}>{initials(APPLICANTS[app].name)}</span>
                      <div>
                        <p className={styles.pName}>{APPLICANTS[app].name}</p>
                        <span className={styles.muted}>Waiting {APPLICANTS[app].age}</span>
                      </div>
                    </div>
                    <dl className={styles.facts}>
                      <dt>Email</dt>
                      <dd>{email(APPLICANTS[app].name, brand)}</dd>
                      <dt>Program</dt>
                      <dd>{APPLICANTS[app].program}</dd>
                    </dl>
                    <p className={styles.label}>Why they want to volunteer</p>
                    <p className={styles.why}>{WHY[APPLICANTS[app].program]}</p>
                    {status[app] === "pending" && (
                      <div className={styles.panelBtns}>
                        <button
                          className={`${styles.btn} ${styles.accept}`}
                          onClick={() => {
                            setSelected([app]);
                            setModal("accept");
                          }}
                        >
                          Accept
                        </button>
                        <button
                          className={`${styles.btn} ${styles.reject}`}
                          onClick={() => {
                            setSelected([app]);
                            setModal("reject");
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                )}
                {modal && (
                  <div className={styles.scrim} onClick={() => setModal(null)}>
                    <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                      <p className={styles.modalTitle}>
                        {modal === "accept" ? "Accept" : "Reject"} {selected.length} applicant
                        {selected.length > 1 ? "s" : ""}?
                      </p>
                      <p className={styles.muted}>
                        {modal === "accept"
                          ? "They'll get a welcome email and show up in the Volunteer Directory."
                          : "Add a reason. It's saved to each applicant's history."}
                      </p>
                      {modal === "reject" && (
                        <textarea
                          className={styles.reason}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder="Reason for rejecting (required)"
                        />
                      )}
                      <div className={styles.modalBtns}>
                        <button className={styles.btn} onClick={() => setModal(null)}>
                          Cancel
                        </button>
                        <button
                          className={`${styles.btn} ${modal === "accept" ? styles.primary : styles.danger}`}
                          disabled={modal === "reject" && !reason.trim()}
                          onClick={() => decide(modal === "accept" ? "accepted" : "rejected")}
                        >
                          {modal === "accept" ? "Accept" : "Reject"} {selected.length}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {toast && (
                  <div className={styles.toast}>
                    {toast.ids.length} applicant{toast.ids.length > 1 ? "s" : ""} {toast.verb}
                    <button onClick={undo}>Undo</button>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {focus === "brand" && (
        <div className={styles.brandSwitch} role="group" aria-label="Branding">
          {(Object.keys(BRANDS) as Brand[]).map((k) => (
            <button key={k} className={brand === k ? styles.brandOn : ""} onClick={() => setBrand(k)}>
              {BRANDS[k].name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

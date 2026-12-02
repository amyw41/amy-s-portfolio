// The map for "Amy's life map" (2026-12-02, after HEYTEA's hand-drawn
// maps, then calmed right down at Amy's ask): Canada, drawn properly (the
// real coastline and the big islands from longitude and latitude,
// simplified by hand) in the site's own pen at the jar's 0.6px, with only
// three little Rockies by Calgary. No words, no colour: the red pins are
// the only colour on the page. Drawn in a MAP_W × MAP_H box (lib/roadmap.ts
// MAP_ASPECT), well clear of the title; the route and the pins sit on top
// in % of the box (lib/roadmap.ts places the pins with the same
// projection, ll() below).

import { buildWobblyCurvePath, LINE_STROKE_WIDTH, type CurveSegment } from "@/lib/wobbly";
import { ROADMAP_STOPS } from "@/lib/roadmap";

export const MAP_W = 1000;
export const MAP_H = 640;

type Pt = [number, number];

/** A closed blob through `pts`, as smooth cubic segments (Catmull-Rom). */
function blob(pts: Pt[], tension = 1): CurveSegment[] {
  const n = pts.length;
  const segs: CurveSegment[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const k = tension / 6;
    segs.push([
      p1,
      [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k],
      [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k],
      p2,
    ]);
  }
  return segs;
}

/** An open smooth line through `pts` (Catmull-Rom, ends clamped). */
function through(pts: Pt[]): CurveSegment[] {
  const segs: CurveSegment[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    segs.push([
      p1,
      [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6],
      [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6],
      p2,
    ]);
  }
  return segs;
}


// ---------- the projection ----------

/** Longitude/latitude to the box: a simple equirectangular projection,
 * squashed east-west by about cos(55°) so Canada keeps its shape, the
 * whole country filling the paper, just under the title. */
export function ll(lon: number, lat: number): Pt {
  return [((lon + 141) / 89) * 860 + 70, (72 - lat) * 17.5 + 105];
}
const geo = (pts: [number, number][]): Pt[] => pts.map(([lon, lat]) => ll(lon, lat));

/** One piece of the drawing: an outline (`ink`, its line weight in px),
 * optionally filled white to hide what's under it. */
export type MapShape = { d: string; ink?: number; fill?: string; dash?: string };

const INK = LINE_STROKE_WIDTH;

/** A closed shape through `pts`, wobbled a little. */
const closed = (seed: number, pts: Pt[], amp = 0.4, tension = 1) => buildWobblyCurvePath(seed, blob(pts, tension), amp);
/** An open line through `pts`, wobbled a little. */
const open = (seed: number, pts: Pt[], amp = 0.3) => buildWobblyCurvePath(seed, through(pts), amp);
const ink = (d: string): MapShape => ({ d, ink: INK });
const solid = (d: string): MapShape => ({ d: d + " Z", ink: INK, fill: "#fff" });

// ---------- the land ----------

// The mainland, clockwise from the Yukon's north coast: the Arctic coast,
// down round Hudson Bay and James Bay, Ungava, Labrador, the St. Lawrence,
// the Maritimes, the border along the lakes' north shores and the 49th
// parallel, then up the Pacific coast and the Alaska panhandle.
const MAINLAND = geo([
  // The Arctic coast in detail (Amy, 2026-12-02: one smooth sweep read as
  // a blob): the Mackenzie delta, Cape Bathurst, Amundsen and Coronation
  // Gulfs, the Kent Peninsula, Queen Maud Gulf and the Adelaide Peninsula.
  [-141, 69.6], [-139, 69.5], [-136.5, 68.9], [-135, 69.4], [-133.5, 69.5], [-132, 69.6],
  [-130, 70.1], [-128.5, 69.8], [-127.5, 70.3], [-125.5, 69.4], [-124, 69.6], [-122.5, 69.8],
  [-120, 69.3], [-117.5, 69], [-115, 68], [-113, 67.8], [-110.5, 68.2], [-108.5, 68.5],
  [-107, 68.9], [-106, 68.3], [-104, 68], [-101.5, 67.6], [-98.5, 67.9], [-97, 68.6],
  [-95, 68.2], [-93.5, 66], [-90.7, 63.6], [-92.5, 62.6], [-94, 61.1],
  [-94.2, 58.8], [-92.4, 57], [-88, 56.3], [-85, 55.2], [-82.3, 55.1], [-82, 53], [-80.5, 51.3],
  [-79, 51.5], [-78.8, 53.5], [-77, 55.3], [-78, 58.5], [-77.5, 60.5], [-78, 62.4], [-74, 62.2],
  [-70, 61], [-69.5, 59], [-67.5, 58.5], [-64.6, 60.3], [-62.5, 57.5], [-61, 55.5], [-58, 54],
  [-56, 52.3], [-57.5, 51.4], [-60, 50.3], [-64.5, 50.1], [-67, 49.3], [-66, 48.9],
  [-64.3, 48.8], [-64.8, 47.2], [-63.5, 46.1], [-60.2, 46.9], [-60, 45.8], [-63.6, 44.6],
  [-65.6, 43.7], [-66.3, 44.6], [-67.2, 45.3], [-68, 47.3], [-70, 46.3], [-71.5, 45],
  [-74.7, 45], [-76.5, 44.2], [-79.4, 43.7], [-79.2, 43.2], [-80.5, 42.6], [-82.5, 42],
  [-82.4, 43], [-81.7, 44.6], [-81.3, 45.2], [-84.3, 46.5], [-85, 47.9], [-87.5, 48.8], [-89.3, 48.4],
  [-90, 48.1], [-95.2, 49], [-110, 49], [-123.1, 49], [-124, 49.8], [-125.5, 50.5],
  [-127.5, 51.5], [-128.5, 53], [-130.3, 54.6], [-130.1, 55.9], [-133.5, 58.5],
  [-135.5, 59.6], [-137.5, 59.1], [-139, 60.3], [-141, 60.3],
]);

// Only the big islands, to keep it calm.
const ISLANDS = [
  // Vancouver Island.
  geo([[-123.4, 48.4], [-124.5, 48.6], [-126, 49.4], [-127.5, 50.1], [-128.3, 50.8], [-127, 50.7], [-125, 50], [-123.8, 49.2]]),
  // Newfoundland.
  geo([[-59.4, 47.7], [-58.5, 49], [-57.2, 50.6], [-55.6, 51.6], [-55.5, 49.9], [-53.6, 49.3], [-52.7, 47.6], [-53.6, 46.7], [-55.5, 46.9], [-56.2, 47.6]]),
  // Baffin Island.
  geo([[-80, 73.4], [-73, 71.5], [-68, 70.2], [-63, 67], [-61.8, 66.6], [-65.5, 64.5], [-64.8, 63.3], [-66.5, 62], [-71, 62.8], [-74, 64.5], [-78, 64.4], [-73.5, 66.5], [-72.5, 67.5], [-77, 68.3], [-81, 69.5], [-86, 70.5], [-89, 72.3], [-85, 73.4]]),
];

// ---------- the little drawings ----------

/** A mountain: a peak with a softly rounded top, and a zigzag snow line
 * under it. Filled white so the ones in front hide the ones behind. */
function mountain(seed: number, cx: number, base: number, w: number, h: number): MapShape[] {
  const l: Pt = [cx - w / 2, base];
  const r: Pt = [cx + w / 2, base];
  const top: Pt = [cx, base - h];
  const outline: Pt[] = [l, [cx - w * 0.1, base - h * 0.92], top, [cx + w * 0.1, base - h * 0.92], r];
  const sy = base - h * 0.62;
  const snow: Pt[] = [
    [cx - w * 0.19, sy], [cx - w * 0.09, sy - h * 0.06], [cx, sy + h * 0.06], [cx + w * 0.09, sy - h * 0.05], [cx + w * 0.19, sy],
  ];
  return [solid(open(seed, outline, 0.15)), ink(open(seed + 1, snow, 0.05))];
}

// The Rockies, in a staggered row just south-west of Calgary's pin (drawn back to front, so the front ones hide the back ones).
const MOUNTAINS: MapShape[] = [
  [-126.2, 60.2, 28, 25], [-124.4, 58.8, 32, 29], [-122.6, 57.3, 28, 25],
].flatMap(([lon, lat, w, h], i) => mountain(601 + i * 2, ...ll(lon, lat), w, h));

export const MAP_SHAPES: MapShape[] = [
  ink(closed(501, MAINLAND, 0.3)),
  ...ISLANDS.map((pts, i) => ink(closed(511 + i, pts, 0.25))),
  ...MOUNTAINS,
];


// ---------- the route ----------

// The route swoops down from Calgary to Waterloo and on to the next stop,
// all inside the coastline (round the bottom of James Bay), through these
// points, stopping at each stop (lib/roadmap.ts). Each
// entry is a point, or the id of a stop (its pin's spot).
const WAYPOINTS: (Pt | string)[] = [
  "calgary",
  ll(-112, 58.4), ll(-102, 55.6),
  "waterloo",
  ll(-86.5, 50.4), ll(-80, 49.7), ll(-74, 51.1),
  "next",
];

const ROUTE_PTS: Pt[] = WAYPOINTS.map((w) => {
  if (typeof w !== "string") return w;
  const stop = ROADMAP_STOPS.find((s) => s.id === w)!;
  return [(stop.x / 100) * MAP_W, (stop.y / 100) * MAP_H];
});
const ROUTE_SEGMENTS = through(ROUTE_PTS);

export const ROUTE_PATH = buildWobblyCurvePath(551, ROUTE_SEGMENTS, 0.5);

/** How far along the route (0-1) each stop is (in ROADMAP_STOPS order):
 * where the route's draw-in reaches it, so its pin pops in then. */
export const STOP_ROUTE_T: number[] = (() => {
  const lengths = ROUTE_SEGMENTS.map(([p0, c1, c2, p3]) => {
    let sum = 0;
    let prev = p0;
    for (let i = 1; i <= 40; i++) {
      const t = i / 40;
      const u = 1 - t;
      const pt: Pt = [
        u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1],
      ];
      sum += Math.hypot(pt[0] - prev[0], pt[1] - prev[1]);
      prev = pt;
    }
    return sum;
  });
  const total = lengths.reduce((a, b) => a + b, 0);
  const atIndex = (i: number) => lengths.slice(0, i).reduce((a, b) => a + b, 0) / total;
  return ROADMAP_STOPS.map((s) => atIndex(WAYPOINTS.indexOf(s.id)));
})();

// ---------- the paper ----------

// The map is drawn on a scrap of paper, like a pirate map: the map's
// MAP_W × MAP_H box sits PAPER_MARGIN in from the paper's edges. The scrap
// isn't a true rectangle: its corners sit a little off square, its edges
// bow gently in and out, and they're torn only lightly (a fine raggedness
// with a few small nicks), not jagged all round.
export const PAPER_MARGIN = 64;
export const PAPER_W = MAP_W + PAPER_MARGIN * 2;
export const PAPER_H = MAP_H + PAPER_MARGIN * 2;
const PAPER_CORNER_R = 26;

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildPaperOutline(seed: number): string {
  const rand = seeded(seed);
  const w = PAPER_W;
  const h = PAPER_H;
  // Corners nudged off square (inward only, so the map stays on the paper).
  const corners: Pt[] = [
    [6 + rand() * 18, 4 + rand() * 14],
    [w - 4 - rand() * 14, 10 + rand() * 18],
    [w - 10 - rand() * 18, h - 4 - rand() * 12],
    [4 + rand() * 12, h - 8 - rand() * 18],
  ];
  const pts: Pt[] = [];
  for (let side = 0; side < 4; side++) {
    const a = corners[side];
    const b = corners[(side + 1) % 4];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len;
    const uy = (b[1] - a[1]) / len;
    // Inward normal (clockwise outline).
    const nx = -uy;
    const ny = ux;
    // A gentle bow: a slow wave along the side, in or out.
    const bow = (rand() - 0.5) * 18;
    const phase = rand() * Math.PI * 2;
    // One or two small nicks per side.
    const nicks = [rand() * 0.8 + 0.1, rand() * 0.8 + 0.1];
    // Rounded corners: each side stops PAPER_CORNER_R short of its ends,
    // and the corner between is a soft curve (added after the side).
    for (let t = PAPER_CORNER_R; t < len - PAPER_CORNER_R; t += 12 + rand() * 8) {
      const u = t / len;
      let depth = bow * Math.sin(Math.PI * u) + 3 * Math.sin(u * Math.PI * 3 + phase) + rand() * 3.4;
      for (const n of nicks) if (n > 0 && Math.abs(u - n) * len < 14) depth += 10 - Math.abs(u - n) * len * 0.6;
      pts.push([a[0] + ux * t + nx * depth, a[1] + uy * t + ny * depth]);
    }
    // The corner at b, round from this side's end to the next side's start.
    const c = corners[(side + 2) % 4];
    const lenNext = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const p0: Pt = [b[0] - ux * PAPER_CORNER_R, b[1] - uy * PAPER_CORNER_R];
    const p2: Pt = [b[0] + ((c[0] - b[0]) / lenNext) * PAPER_CORNER_R, b[1] + ((c[1] - b[1]) / lenNext) * PAPER_CORNER_R];
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      const u = 1 - t;
      pts.push([u * u * p0[0] + 2 * u * t * b[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p2[1]]);
    }
  }
  return "M" + pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L") + " Z";
}

export const PAPER_PATH = buildPaperOutline(4242);

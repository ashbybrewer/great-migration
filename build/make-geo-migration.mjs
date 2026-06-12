// build/make-geo-migration.mjs — v2: states + population dot fields + all points.
import { readFileSync, writeFileSync } from "fs";
import * as topojson from "topojson-client";

const topo = JSON.parse(readFileSync("/tmp/states-10m.json", "utf8"));
const fc = topojson.feature(topo, topo.objects.states);

const EXCLUDE = new Set(["02", "15", "60", "66", "69", "72", "78"]);
const SOUTH = new Set(["01","05","12","13","21","22","28","37","40","45","47","48","51"]);
const FIPS2ST = { "28":"MS","01":"AL","13":"GA","45":"SC","37":"NC","51":"VA","12":"FL","22":"LA","48":"TX","05":"AR","47":"TN","21":"KY","40":"OK","36":"NY","17":"IL","42":"PA","26":"MI","39":"OH","34":"NJ","29":"MO","24":"MD","11":"DC","18":"IN","06":"CA","25":"MA","09":"CT","55":"WI","53":"WA" };

// Albers Equal Area Conic — 29.5/45.5, origin 38N 96W
const rad = (d) => (d * Math.PI) / 180;
const p1 = rad(29.5), p2 = rad(45.5), ph0 = rad(38), lm0 = rad(-96);
const n = (Math.sin(p1) + Math.sin(p2)) / 2;
const Cc = Math.cos(p1) ** 2 + 2 * n * Math.sin(p1);
const rho = (ph) => Math.sqrt(Cc - 2 * n * Math.sin(ph)) / n;
const r0 = rho(ph0);
const proj = ([lon, lat]) => {
  const ph = rad(lat), lm = rad(lon);
  const r = rho(ph), th = n * (lm - lm0);
  return [r * Math.sin(th), r0 - r * Math.cos(th)];
};

let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
const rawStates = [];
for (const f of fc.features) {
  if (EXCLUDE.has(f.id)) continue;
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  const rings = [];
  for (const poly of polys) for (const ring of poly) {
    const pts = ring.map(proj);
    for (const [x, y] of pts) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    rings.push(pts);
  }
  rawStates.push({ id: f.id, rings });
}

const W = 960, H = 600, PAD = 14;
const s = Math.min((W - 2 * PAD) / (maxX - minX), (H - 2 * PAD) / (maxY - minY));
const ox = (W - s * (maxX - minX)) / 2, oy = (H - s * (maxY - minY)) / 2;
const T = ([x, y]) => [ox + s * (x - minX), oy + s * (maxY - y)]; // flip y — SVG grows downward
const P = (ll) => T(proj(ll));

// Screen-space rings (full resolution) for point-in-polygon; thinned paths for render
const states = [];
const ringsByST = {};
for (const { id, rings } of rawStates) {
  const tRings = rings.map((pts) => pts.map(T));
  const st = FIPS2ST[id];
  if (st) ringsByST[st] = tRings;
  let d = "";
  for (const t of tRings) {
    let last = null; const kept = [];
    for (const p of t) if (!last || Math.hypot(p[0]-last[0], p[1]-last[1]) > 1.1) { kept.push(p); last = p; }
    if (kept.length < 3) continue;
    d += "M" + kept.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L") + "Z";
  }
  states.push({ id, south: SOUTH.has(id), d });
}

function pip(x, y, rings) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

// ---- SOURCED: Black population by state, thousands, 1910→1970 (Gibson & Jung WP56)
const POPST = {
  MS:[1009,935,1010,1075,986,916,816], AL:[908,901,945,983,980,980,903], GA:[1177,1206,1071,1085,1063,1123,1187],
  SC:[836,865,794,814,822,829,789], NC:[698,763,919,981,1047,1116,1126], VA:[671,690,650,661,734,816,861],
  FL:[309,329,432,514,603,880,1042], LA:[714,700,776,849,882,1039,1087], TX:[690,742,855,924,977,1187,1399],
  AR:[443,472,478,483,426,389,352], TN:[473,452,477,509,530,587,621], KY:[262,236,226,214,202,216,231],
  OK:[138,149,172,169,146,153,172],
  NY:[134,198,413,571,918,1418,2169], IL:[109,182,329,387,646,1037,1426], PA:[194,285,432,470,638,853,1017],
  MI:[17,60,169,208,442,718,991], OH:[111,186,309,339,513,786,970], NJ:[90,117,209,227,319,514,770],
  MO:[157,178,223,244,297,390,480], MD:[232,244,276,302,386,518,699], DC:[94,110,132,187,281,412,538],
  IN:[60,81,112,122,174,269,357], CA:[22,39,81,124,462,884,1400], MA:[38,45,52,55,73,112,176],
  CT:[15,21,29,33,53,107,181], WI:[3,5,11,12,28,75,128], WA:[6,7,7,7,31,49,71],
};

// MODELED: within-state placement clusters [lon, lat, weight, spread°]
const DOTSPEC = {
  MS:[[-90.6,33.8,.5,.8],[-88.7,33.0,.3,.9],[-89.5,31.5,.2,.9]],
  AL:[[-86.9,32.3,.55,.8],[-86.8,34.3,.2,.9],[-88.0,30.9,.25,.5]],
  GA:[[-83.6,32.8,.5,1.0],[-81.4,31.9,.25,.6],[-84.4,33.7,.25,.5]],
  SC:[[-80.4,33.3,.6,.8],[-81.6,34.4,.4,.8]],
  NC:[[-77.7,35.5,.65,1.0],[-80.0,35.8,.35,.8]],
  VA:[[-78.0,37.0,.55,.9],[-76.6,37.2,.45,.5]],
  FL:[[-82.8,30.4,.55,1.0],[-80.6,26.8,.45,1.0]],
  LA:[[-91.1,30.7,.5,.7],[-90.07,29.97,.3,.3],[-92.6,32.3,.2,.8]],
  TX:[[-95.3,31.8,.6,1.1],[-95.4,29.8,.25,.5],[-96.8,32.8,.15,.4]],
  AR:[[-90.9,34.7,.7,.9],[-92.6,33.5,.3,.7]],
  TN:[[-89.5,35.5,.6,.6],[-86.8,36.1,.25,.5],[-83.9,35.9,.15,.6]],
  KY:[[-85.7,38.0,.6,.8],[-87.8,37.2,.4,.7]],
  OK:[[-95.6,35.6,1.0,.9]],
  NY:[[-73.95,40.78,.9,.25],[-78.85,42.9,.1,.3]],
  IL:[[-87.68,41.85,.9,.25],[-90.1,38.6,.1,.25]],
  PA:[[-75.18,40.0,.65,.25],[-79.98,40.44,.35,.3]],
  MI:[[-83.1,42.38,.95,.3],[-83.7,43.0,.05,.2]],
  OH:[[-81.7,41.48,.45,.25],[-84.5,39.12,.25,.25],[-83.0,39.96,.2,.25],[-80.65,41.1,.1,.2]],
  NJ:[[-74.2,40.73,.7,.3],[-75.1,39.93,.3,.3]],
  MO:[[-90.25,38.64,.7,.25],[-94.55,39.08,.3,.25]],
  MD:[[-76.64,39.3,.85,.25],[-76.9,38.88,.15,.25]],
  DC:[[-77.02,38.9,1.0,.06]],
  IN:[[-86.15,39.78,.55,.25],[-87.3,41.6,.45,.2]],
  CA:[[-118.27,34.02,.7,.4],[-122.2,37.78,.3,.35]],
  MA:[[-71.08,42.32,1.0,.25]],
  CT:[[-72.9,41.5,1.0,.4]],
  WI:[[-87.95,43.05,1.0,.2]],
  WA:[[-122.3,47.6,1.0,.25]],
};

// seeded RNG + gaussian
const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const dots = {}, reps = {};
for (const [st, clusters] of Object.entries(DOTSPEC)) {
  const rng = mulberry32([...st].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const gauss = () => { const u = Math.max(rng(), 1e-9), v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const maxN = Math.max(...POPST[st].map((p) => Math.round(p / 10)));
  const rings = ringsByST[st];
  const cum = []; let acc = 0;
  for (const c of clusters) { acc += c[2]; cum.push(acc); }
  reps[st] = P([clusters[0][0], clusters[0][1]]).map((v) => Number(v.toFixed(1)));
  const arr = [];
  for (let i = 0; i < maxN; i++) {
    let placed = null;
    for (let t = 0; t < 30 && !placed; t++) {
      const r = rng() * acc;
      const c = clusters[cum.findIndex((cv) => r <= cv)];
      const lon = c[0] + gauss() * c[3], lat = c[1] + gauss() * c[3] * 0.72;
      const [x, y] = P([lon, lat]);
      if (pip(x, y, rings)) placed = [x, y];
    }
    if (!placed) { const c = clusters[0]; placed = P([c[0] + (rng() - 0.5) * 0.15, c[1] + (rng() - 0.5) * 0.15]); }
    arr.push([Number(placed[0].toFixed(1)), Number(placed[1].toFixed(1))]);
  }
  dots[st] = arr;
}

const PLACES = {
  nyc: [-74.01, 40.71], chi: [-87.63, 41.88], phl: [-75.17, 39.95], det: [-83.05, 42.33],
  was: [-77.04, 38.91], bal: [-76.61, 39.29], stl: [-90.20, 38.63], cle: [-81.69, 41.50],
  pit: [-80.00, 40.44], lax: [-118.24, 34.05], oak: [-122.27, 37.80], mil: [-87.91, 43.04],
  rATL: [-84.39, 33.75], rHOU: [-95.37, 29.76], rDAL: [-96.80, 32.78], rCHA: [-80.84, 35.23], rBNA: [-86.78, 36.16],
  // event sites
  esl: [-90.15, 38.62], tul: [-95.99, 36.15], cla: [-90.57, 34.20], mon: [-90.21, 33.66],
  bham: [-86.80, 33.52], sel: [-87.02, 32.41], nwk: [-74.17, 40.74],
};
const pts = {};
for (const [k, ll] of Object.entries(PLACES)) { const [x, y] = P(ll); pts[k] = [Number(x.toFixed(1)), Number(y.toFixed(1))]; }

const out = { w: W, h: H, states, pts, reps, dots, popst: POPST };
writeFileSync("/home/claude/war-room-atlas/build/geo-migration.json", JSON.stringify(out));
const total = Object.values(dots).reduce((a, d) => a + d.length, 0);
console.log(`geo v2 — ${states.length} states, ${total} max dots, ${(JSON.stringify(out).length/1024).toFixed(0)} KB`);

// Draws the profile art into assets/. Needs gif2webp (brew install webp, apt install webp).
//   GITHUB_TOKEN=... node scripts/draw.mjs         everything
//   GITHUB_TOKEN=... node scripts/draw.mjs hero    only the contribution island
//   GITHUB_TOKEN=... node scripts/draw.mjs count   just print the number
//   node scripts/draw.mjs rest                     app strip and buttons only
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { animal } from "./animals.mjs";
import { Canvas, gif, ramp, textWidth } from "./pixel.mjs";

const LOGIN = "kopon1";
const OUT = new URL("../assets/", import.meta.url);
const LOOP = 384; // frames in one full turn of the world, at 25 frames a second
const DELAY = 4;
const INK = "#0b2530";
const CREAM = "#fff6d6";

mkdirSync(OUT, { recursive: true });
const save = (name, frames, opts) => writeFileSync(new URL(name, OUT), gif(frames, opts));
const turn = (f, waves = 1) => (f / LOOP) * Math.PI * 2 * waves;
const mod = (n, m) => ((n % m) + m) % m;
/** Save a loop as lossless WebP, about a quarter of the size of the same GIF. */
function saveLoop(name, frames) {
  const from = fileURLToPath(new URL(`${name}.tmp.gif`, OUT)), to = fileURLToPath(new URL(`${name}.webp`, OUT));
  writeFileSync(from, gif(frames, { delay: DELAY }));
  execFileSync("gif2webp", ["-quiet", "-m", "3", "-mt", from, "-o", to]);
  rmSync(from);
}
/** Repeatable pseudo-random number for a position. */
const noise = (x, y = 0) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/** Smooth noise: random values on a grid, blended between neighbours. */
const patch = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), ease = (t) => t * t * (3 - 2 * t);
  const u = ease(x - i), v = ease(y - j);
  const row = (k) => noise(i, k) * (1 - u) + noise(i + 1, k) * u;
  return row(j) * (1 - v) + row(j + 1) * v;
};

/** The same 53 weeks GitHub shows on the profile, counted in the Philippines, where the day starts 8 hours before UTC. */
async function contributions() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("Set GITHUB_TOKEN to read the contribution calendar");
  const DAY = 864e5, today = new Date(`${new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" })}T00:00:00Z`);
  const start = new Date(today - 364 * DAY - new Date(today - 364 * DAY).getUTCDay() * DAY), at = (d) => new Date(d).toISOString();
  // GitHub answers for one year at most, and 53 weeks is a little more, so the first week is asked for on its own.
  const part = (name, from, to) => `${name}: contributionsCollection(from: "${at(from)}", to: "${at(to)}") { contributionCalendar { totalContributions weeks { contributionDays { weekday contributionCount } } } }`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { authorization: `bearer ${token}`, "user-agent": "profile-art" },
    body: JSON.stringify({
      query: `query($login: String!) { user(login: $login) { ${part("first", start, +start + 7 * DAY - 1000)} ${part("rest", +start + 7 * DAY, +today + DAY - 1000)} } }`,
      variables: { login: LOGIN },
    }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(`GitHub API: ${JSON.stringify(body.errors ?? body)}`);
  const parts = [body.data.user.first, body.data.user.rest].map((x) => x.contributionCalendar);
  return { totalContributions: parts[0].totalContributions + parts[1].totalContributions, weeks: parts.flatMap((x) => x.weeks) };
}

// ---- shared scenery -------------------------------------------------------

function cloud(c, x, y, w, light = "#ffffff", shade = "#a9d8cf", belly = "#7fbfc0") {
  const bumps = [[0.2, 0.15], [0.42, 0.24], [0.62, 0.19], [0.82, 0.13]];
  for (let i = 0; i < w; i++) {
    let top = 2;
    for (const [cx, r] of bumps) {
      const d = (i / w - cx) / r;
      if (Math.abs(d) < 1) top = Math.max(top, Math.sqrt(1 - d * d) * r * w * 0.8);
    }
    if (i < 2 || i > w - 3) top = 1;
    // the sun is on the right, so right-hand sides catch more light
    for (let j = 0; j < top; j++) c.set(x + i, y - j, ramp([belly, shade, light, light], j / (w * 0.13) + (i / w) * 0.25 - 0.1, x + i, y - j));
  }
}

const BIRDS = [["#.......#", ".##...##.", "...###...", "....#...."], [".........", "###...###", "...###...", "....#...."], [".........", "...###...", ".##.#.##.", "#.......#"], [".........", "###...###", "...###...", "....#...."]];

// ---- hero: every day of the year is a plot on the island --------------------

/** Plant pixels: a = lit side, b = shaded side, h = highlight, f = fruit or flower, t = trunk. */
function plant(kind, size) {
  const w = [3, 5, 6, 7][size], rows = [];
  const put = (x, y, ch) => { (rows[y] ??= Array(7).fill("."))[x] = ch; };
  const left = (7 - w) >> 1;
  if (kind === "round" || kind === "fruit") {
    const h = [3, 5, 5, 7][size];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5) / (w / 2) - 1, dy = (y + 0.5) / (h / 2) - 1;
        if (dx * dx + dy * dy < 1.12) put(left + x, y, dx + dy > 0.35 ? "b" : "a");
      }
    if (size > 0) put(left + 1, 1, "h");
    if (kind === "fruit") for (const [x, y] of [[1, 2], [3, 1], [4, 3], [2, 4]]) if (x < w - 1 && y < h - 1) put(left + x, y, "f");
    for (let i = 0; i < (size > 1 ? 2 : 1); i++) put(3, h + i, "t");
  } else if (kind === "cone") {
    const h = [4, 6, 8, 10][size];
    for (let y = 0; y < h; y++) {
      const half = Math.min(Math.floor(w / 2), Math.floor((y / h) * (w / 2 + 0.6)) + (y % 3 === 2 ? 1 : 0));
      for (let x = -half; x <= half; x++) put(3 + x, y, x > 0 || y % 3 === 2 ? "b" : "a");
    }
    put(3, 0, size ? "h" : "a");
    put(3, h, "t");
  } else if (kind === "palm") {
    const crown = [["..a.a..", "...b..."], [".aa.ab.", "a.aab.b"], [".aa.ab.", "aaaaabb", "a..t..b"], [".aa.aa.", "aahaabb", "a.fft.b", "a.....b"]][size];
    crown.forEach((row, y) => [...row].forEach((ch, x) => ch !== "." && put(x, y, ch)));
    for (let y = crown.length - (size > 1 ? 1 : 0); y < crown.length + size + 1; y++) put(3, y, "t");
  } else {
    // stalks, like rice: a few stems with heavy heads
    const h = [3, 5, 6, 8][size];
    for (const [x, d] of [[1, 2], [3, 0], [5, 1]].slice(0, size ? 3 : 2)) for (let y = d; y < h; y++) put(x, y, y < d + 2 ? (size > 1 ? "f" : "a") : "b");
    if (size > 1) for (const [x, y] of [[2, 1], [4, 0], [6, 2]]) put(x, y, "a");
  }
  return Array.from(rows, (row) => (row ?? Array(7).fill(".")).join(""));
}
const KINDS = ["round", "cone", "fruit", "palm", "stalks", "round", "cone"];
/** Busier days grow bigger plants. */
const sizeOf = (count) => (count < 5 ? 0 : count < 20 ? 1 : count < 60 ? 2 : 3);
const CROPS = [
  ["#8fd66b", "#2f9a5b"], ["#5cc46a", "#1f7f58"], ["#3fb57a", "#16695a"], ["#a6d957", "#4f9b45"],
  ["#f2d24b", "#c08a2c"], ["#f7a94a", "#c2602f"], ["#f5796a", "#b03a55"], ["#f7b7c5", "#c96a93"],
];

let letters;
function bigWord(c, x, y) {
  letters ??= bigWordPixels();
  const left = x - Math.round(letters.width / 2);
  for (const [a, b] of letters.pixels) { c.set(left + a + 1, y + b + 1, "#0d3a52"); c.set(left + a + 2, y + b + 2, "#0d3a52"); }
  for (const [a, b] of letters.pixels) c.set(left + a, y + b, ramp(["#ffffff", CREAM, "#ffd98a", "#ffc073"], (b + 10) / 46, left + a, y + b));
}
function bigWordPixels() {
  // Geometric letters for "Justine": stems, rings and arches. y is the x-height line.
  const S = 9, X = 31, R = X / 2, N = 28;
  const hit = [];
  const add = (test) => hit.push(test);
  const box = (x0, y0, w, h) => add((a, b) => a >= x0 && a < x0 + w && b >= y0 && b < y0 + h);
  /** Elliptical ring with the given stroke, limited to the pixels `keep` accepts. */
  const ring = (cx, cy, rx, ry, stroke, keep = () => true) => add((a, b) => {
    const dx = a + 0.5 - cx, dy = b + 0.5 - cy;
    return keep(dx, dy) && Math.hypot(dx / rx, dy / ry) <= 1 && Math.hypot(dx / (rx - stroke), dy / (ry - stroke)) >= 1;
  });
  let p = 0;
  box(p + 17, -15, S, 33); // J
  ring(p + 13, 18, 13, 13, S, (dx, dy) => dy >= 0);
  p += 26 + 5;
  box(p, 0, S, 17); box(p + N - S, 0, S, X); // u
  ring(p + N / 2, 17, 14, 14, S, (dx, dy) => dy >= 0);
  p += N + 4;
  ring(p + 12, 9.5, 12, 9.5, 7, (dx, dy) => dx <= 0 || dy <= 0); // s
  ring(p + 12, 21.5, 12, 9.5, 7, (dx, dy) => dx >= 0 || dy >= 0);
  p += 24 + 3;
  box(p + 5, -10, S, 41); box(p, 0, 19, 7); // t
  p += 19 + 4;
  box(p, 0, S, X); box(p, -13, S, 9); // i
  p += S + 5;
  box(p, 0, S, X); box(p + N - S, 14, S, X - 14); // n
  ring(p + N / 2, 14, 14, 14, S, (dx, dy) => dy <= 0);
  p += N + 4;
  ring(p + R, R, R, R, 8, (dx, dy) => dx < 0 || dy < 2 || dy > 7); // e
  box(p + 4, 13, X - 5, 5);
  const width = p + X;
  const pixels = [];
  for (let b = -16; b < X + 2; b++) for (let a = -2; a < width + 2; a++) if (hit.some((t) => t(a, b))) pixels.push([a, b]);
  return { pixels, width };
}

const SHADE = "#114540"; // cast shadows, falling away from the sun
const KITE = ["....r....", "...rry...", "..rrryy..", ".rrrryyy.", "rrrrryyyy", ".yyyyrrr.", "..yyyrr..", "...yyr...", "....y...."];
const BOAT = [
  ".......s........", ".......ss.......", ".......sss......", ".......ssss.....", ".......sssss....",
  ".......ssssss...", ".......m........", "w......m.......w", ".wwwwwwwwwwwwww.", "..dddddddddddd..",
];

/** Birds in a loose V that cross the picture once per loop. */
function flock(c, f, { x, y, dir, big }) {
  const W = c.w + 80;
  for (const [i, dx, dy] of [[0, 0, 0], [1, -13, 5], [2, -11, -6], [3, -26, 9], [4, -24, -10]]) {
    const px = Math.round(mod(x + dir * ((f / LOOP) * W + (big ? dx * 1.3 : dx)), W) - 40);
    const py = Math.round(y + (big ? dy : dy * 0.5) + Math.sin(turn(f, 4) + i) * 1.5);
    const pose = Math.floor((f + i * 5) / 4) % 4;
    if (big) { c.sprite(BIRDS[pose], { "#": INK }, px + 1, py + 1); c.sprite(BIRDS[pose], { "#": CREAM }, px, py); }
    else c.sprite([["#...#", ".#.#.", "..#.."], [".....", "##.##", "..#.."]][pose & 1], { "#": "#0f3d56" }, px, py);
  }
}

/** Hot-air balloon with vertical stripes, lit from the right. */
function balloon(c, x, y, r, [light, stripe, dark]) {
  const b = new Canvas(r * 2 + 3, r * 3 + 6);
  const h = Math.round(r * 2.3);
  for (let j = 0; j < h; j++) {
    const t = j / (h - 1), half = t < 0.45 ? r * Math.sqrt(1 - ((0.45 - t) / 0.45) ** 2 * 0.96) : r * (1 - ((t - 0.45) / 0.55) ** 1.7 * 0.72);
    for (let i = -Math.round(half); i <= Math.round(half); i++) {
      const band = Math.floor(((i / (half + 0.5) + 1) / 2) * 5); // stripes bend with the shape
      b.set(r + 1 + i, j, i < -half * 0.6 ? dark : band % 2 ? stripe : light);
    }
  }
  const basket = Math.max(2, Math.round(r * 0.45));
  b.set(r + 1 - (basket >> 1), h, "#6b4630"); b.set(r + 1 + (basket >> 1), h, "#6b4630");
  b.rect(r + 1 - (basket >> 1), h + 1, basket + 1, Math.max(2, basket - 1), "#6b4630");
  c.stamp(b, Math.round(x) - r - 1, Math.round(y), INK);
}

function hero(calendar) {
  const W = 424, H = 218, CREST = 108, R = 700, CX = W / 2;
  const ground = (x) => CREST + R - Math.sqrt(R * R - (x - CX) ** 2);
  const SKY = ["#123a5c", "#17557a", "#22809a", "#4fb0a8", "#a5d8a8", "#f6e7a0", "#ffc073"];

  const sky = new Canvas(W, H);
  sky.fill((x, y) => {
    const sun = Math.hypot(x - 330, (y - 122) * 1.05);
    if (sun < 27) return ramp(["#fffbe0", "#ffe58a"], sun / 27, x, y);
    const above = ground(x) - y; // the air glows where it meets the island
    if (above < 20 && above > 0 && (1 - above / 20) * 0.85 > noise(x, y) * 0.5 + (((x + y) & 1) ? 0.4 : 0.1)) return "#fff6d6";
    return ramp(SKY, y / 142 + Math.max(0, 0.2 - sun / 420), x, y);
  });

  // Grass: long uneven patches of light and shade that follow the curve of the hill.
  const coast = Array.from({ length: W }, (_, x) => 194 + Math.round((patch(x / 34, 3) - 0.5) * 7 + (patch(x / 11, 9) - 0.5) * 3));
  const grass = new Canvas(W, H);
  grass.fill((x, y) => {
    const depth = y - Math.ceil(ground(x));
    if (depth < 0) return null;
    const shade = (patch(x / 58 + depth / 40, depth / 11) - 0.5) * 0.5 + (patch(x / 24 - depth / 30 + 40, depth / 5 + 20) - 0.5) * 0.26 + (patch(x / 9 + 90, depth / 2.5 + 50) - 0.5) * 0.1;
    const fade = Math.min(depth / 12, 1); // the sunlit rim stays clean
    return ramp(["#7ccf6e", "#3da35f", "#27805a", "#1a5f50", "#12464a"], fade * 0.24 + depth / 105 + shade * fade, x, y);
  });

  // Weeks run along the curve, weekdays run down the slope.
  const weeks = calendar.weeks, span = 0.525;
  const exact = (week, day) => {
    const angle = (week / (weeks.length - 1) - 0.5) * span, r = R - 10 - day * 8.1;
    return [CX + Math.sin(angle) * r, CREST + R - Math.cos(angle) * r];
  };
  const spot = (week, day) => exact(week, day).map(Math.round);

  const cropOf = (i) => CROPS[Math.min(CROPS.length - 1, Math.floor((i / weeks.length) * CROPS.length))];

  // The snake comes in from the left and always goes for the closest plant, oldest weeks first.
  const food = new Map();
  weeks.forEach((week, i) => week.contributionDays.forEach((d) => d.contributionCount && food.set(i * 7 + d.weekday, [i, d.weekday])));
  const path = [];
  let [w, d] = [-8, 3];
  const step = () => { path.push([w, d]); };
  step();
  const eatenAt = new Map();
  const bite = () => { if (w >= 0 && food.delete(w * 7 + d)) eatenAt.set(w * 7 + d, path.length - 1); };
  while (food.size) {
    let best, cost = Infinity;
    for (const [fw, fd] of food.values()) {
      const n = Math.abs(fw - w) + Math.abs(fd - d) + fw * 2.5;
      if (n < cost) [best, cost] = [[fw, fd], n];
    }
    while (d !== best[1] || w !== best[0]) {
      if (w !== best[0] && (w < best[0] - 1 || d === best[1])) w += Math.sign(best[0] - w);
      else d += Math.sign(best[1] - d);
      step();
      bite();
    }
  }
  while (w < weeks.length + 24) { w++; step(); }
  const BODY = 18, RUN = LOOP, REGROW = Math.round(RUN * 0.46), SPEED = path.length / REGROW;
  /** Position at any point along the path, with the corners rounded off. */
  const track = path.map(([i, day]) => exact(i, day));
  const along = (n) => {
    const i = Math.round(n), t = n - i + 0.5;
    const at = (k) => track[Math.max(0, Math.min(track.length - 1, k))];
    const mix = [0.5 * (1 - t) ** 2, 0.5 + t * (1 - t), 0.5 * t * t];
    return [0, 1].map((axis) => mix[0] * at(i - 1)[axis] + mix[1] * at(i)[axis] + mix[2] * at(i + 1)[axis]);
  };
  const skin = [];
  const eatenBy = new Map([...eatenAt].map(([cell, n]) => [n, cropOf(Math.floor(cell / 7))]));
  let last = CROPS[0];
  path.forEach((_, n) => { last = eatenBy.get(n) ?? last; skin.push(last); });

  const grow = (i, day, count) => {
    const kind = KINDS[Math.floor(noise(i * 3 + 1, day * 5 + 2) * KINDS.length)];
    return { plant: plant(kind, sizeOf(count)), young: plant(kind, 0) };
  };
  const plots = [];
  for (let day = 0; day < 7; day++)
    weeks.forEach((week, i) => {
      const cell = week.contributionDays.find((d) => d.weekday === day);
      if (!cell) return;
      const [x, y] = spot(i, day);
      const [a, b] = cropOf(i);
      plots.push({ x, y, ...(cell.contributionCount && grow(i, day, cell.contributionCount)),
        key: { a, b, h: "#fffbe0", t: "#6b4630", f: i / weeks.length > 0.45 && i / weeks.length < 0.62 ? "#ef5b4c" : "#ffcf4d" },
        gone: (eatenAt.get(i * 7 + day) ?? 0) / SPEED, back: REGROW + 6 + (i / weeks.length) * 110 });
    });
  const SPROUT = ["a.a", ".b."];

  const label = `${calendar.totalContributions.toLocaleString("en-US")} contributions in the last year`;
  const labelX = Math.round(CX - textWidth(label) / 2);

  return Array.from({ length: LOOP }, (_, f) => {
    const c = new Canvas(W, H);
    c.px.set(sky.px);
    // sun rays turn slowly, long and short by turns
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2 + turn(f, 0.25);
      const reach = (i % 2 ? 37 : 43) + Math.sin(turn(f, 8) + i * Math.PI) * 2;
      for (let r = 31; r < reach; r += 0.5) {
        const rx = 330 + Math.cos(angle) * r, ry = 122 + Math.sin(angle) * r;
        c.rect(Math.round(rx), Math.round(ry), 2, 2, r < 36 ? "#fffbe0" : "#ffe58a");
      }
    }
    // three layers of cloud: the closer they are, the bigger and faster
    const drift = (gap) => (f / LOOP) * gap;
    for (let i = 0; i < 7; i++) cloud(c, Math.round(i * 80 + 30 - drift(80)), 18 + ((i * 7) % 3) * 5, 22, "#5fb3b8", "#3b93a5", "#2f7f98");
    for (let i = 0; i < 5; i++) cloud(c, Math.round(i * 141 + 60 - drift(141)), 64, 40, "#d6f0dc", "#8fcfc4", "#62aeb2");
    flock(c, f, { x: 60, y: 30, dir: 1, big: false });
    flock(c, f, { x: 330, y: 20, dir: -1, big: true });
    bigWord(c, CX, 40);
    const near = [0, 1, 2, 3].map((i) => Math.round(i * 212 - 40 - drift(212)));
    for (const x of near) cloud(c, x, 86, 72);

    // the island stays put; only the water's edge laps gently
    const lap = Math.round(Math.sin(turn(f, 6)));
    for (let x = 0; x < W; x++) {
      const sea = coast[x] + (Math.sin(x / 23) > 0 ? lap : -lap);
      for (let y = Math.ceil(ground(x)); y < H; y++) {
        if (y >= sea) c.set(x, y, ramp(["#1c7f8c", "#14596f", "#0f3d56"], (y - sea) / 22, x, y));
        else if (y >= sea - 3) c.set(x, y, "#f0d592");
        else c.px[y * W + x] = grass.px[y * W + x];
      }
    }

    // balloons bob at their own pace, smaller ones further away
    balloon(c, 44 + Math.sin(turn(f)) * 3, 18 + Math.sin(turn(f, 2)) * 3, 14, ["#fff1b0", "#ef5b4c", "#c2512f"]);
    balloon(c, 372 + Math.sin(turn(f) + 2) * 4, 14 + Math.sin(turn(f, 2) + 2) * 3, 10, ["#fff6d6", "#3f9cc4", "#22708f"]);
    balloon(c, 338 + Math.sin(turn(f) + 4) * 3, 24 + Math.sin(turn(f, 3) + 1) * 2, 6, ["#d9f0a0", "#48b86a", "#24794f"]);
    // kites
    for (const [kx, ky, phase, r, y] of [[84, 62, 0, "#ef5b4c", "#ffd45e"], [388, 74, 5, "#2f6fb0", "#fff6d6"], [318, 50, 2, "#d9578a", "#ffe58a"]]) {
      const dx = Math.round(Math.sin(turn(f, 3) + phase) * 5), dy = Math.round(Math.sin(turn(f, 5) + phase) * 3);
      for (let t = 0; t < 16; t++) c.set(kx + dx + 4 - t * 0.5 + Math.sin(t / 2 + turn(f, 12)) * 1.5, ky + dy + 9 + t, t % 4 === 3 ? r : CREAM);
      c.sprite(KITE, { r, y }, kx + dx, ky + dy);
    }
    // the carabao walks over the hill once per loop
    const cx = mod(200 + (f / LOOP) * (W + 60), W + 60) - 30;
    for (let i = -20; i <= 14; i++) for (let j = 0; j < 4; j++) if ((i + 3) ** 2 / 290 + (j - 1.5) ** 2 / 4 < 1) c.set(cx + i, ground(cx + i) + 1 + j, SHADE);
    animal(c, "carabao", cx, Math.round(ground(cx)) + 2, (f % 24) / 24);

    const g = f % RUN; // frame within the snake's current run
    for (const p of plots) {
      const grown = p.plant && (g < p.gone || g >= p.back);
      if (!grown) {
        c.rect(p.x - 1, p.y, 3, 1, "#123f3c");
        continue;
      }
      const age = g - p.back;
      const art = age >= 0 && age < 5 ? SPROUT : age >= 0 && age < 9 ? p.young : p.plant;
      const spring = age >= 5 && age < 13 ? Math.round(Math.sin(((age - 5) / 8) * Math.PI) * 3) : 0;
      const long = Math.min(5, 1 + (art.length >> 1));
      c.rect(p.x - long - 1, p.y + 1, long + 3, 2, SHADE);
      const leaf = new Canvas(art[0].length, art.length);
      leaf.sprite(art, p.key, 0, 0);
      c.stamp(leaf, p.x - (art[0].length >> 1), p.y - art.length + 1 - spring, "#0d2f33");
      if (age >= 4 && age < 12) for (const [i, j] of [[-1, 0], [1, 0], [0, -1]]) c.set(p.x + i * (age - 1), p.y - 4 + j * (age - 1), "#ffffff");
    }

    // snake
    // every bite throws a few chunks that fly out, bounce once and settle behind the snake
    if (g < REGROW + 26) for (const [n, [lit]] of eatenBy) {
      const age = g - n / SPEED;
      if (age < 0 || age > 26) continue;
      const [px, py] = along(n);
      for (let i = 0; i < 4; i++) {
        if (age > 14 + noise(n, i + 30) * 12) continue; // they vanish one by one
        const side = i % 2 ? 1 : -1, push = side * (0.5 + noise(n, i) * 0.7), lift = 1.3 + noise(i, n) * 0.9, land = (lift * 2) / 0.3;
        const t = Math.min(age, land), bounce = Math.max(0, Math.min(age - land, 5));
        const x = px + push * (t + bounce * 0.5), y = py - 2 - (lift * t - 0.15 * t * t) - Math.sin((bounce / 5) * Math.PI) * 2;
        const size = i < 2 && age < 16 ? 2 : 1;
        c.rect(x, y + size, size, 1, SHADE);
        c.rect(x, y, size, size, i === 3 ? "#ffe58a" : i === 1 ? "#fffbe0" : lit);
      }
    }

    const head = g * SPEED;
    if (g < REGROW + BODY / SPEED) {
      // discs along a smooth curve, thin at the tail
      const disc = (x, y, r, hex) => {
        for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if ((i - x) ** 2 + (j - y) ** 2 <= r * r) c.set(i, j, hex);
      };
      const tip = Math.min(head, path.length - 1), body = [];
      for (let n = Math.max(0, head - BODY); n <= tip; n += 0.12) {
        const [x, y] = along(n), back = (n - (head - BODY)) / BODY;
        body.push([x, y - 2, Math.min(2.3, 0.7 + back * 4), n]);
      }
      for (const [x, y, r] of body) disc(x - 2.5, y + 3, r + 0.6, SHADE);
      for (const [x, y, r] of body) disc(x, y, r + 1.1, INK);
      for (const [x, y, r, n] of body) disc(x, y, r, skin[Math.floor(n)][n % 3 < 0.8 ? 1 : 0]);
      for (const [x, y, r, n] of body) if (r > 1.8 && n % 3 >= 0.8) c.set(x - 0.6, y - 0.9, "#fffbe0");
      if (head < path.length - 1) {
        const [x, y0] = along(head), [bx, by] = along(Math.max(0, head - 0.7)), y = y0 - 2;
        const len = Math.hypot(x - bx, y0 - by) || 1, ux = (x - bx) / len, uy = (y0 - by) / len;
        const [face, edge] = skin[Math.floor(head)];
        if (f % 32 < 9) for (let i = 5; i < 9; i++) for (const side of i === 8 ? [-1, 1] : [0]) c.set(x + ux * i - uy * side, y + uy * i + ux * side, "#ef5b4c");
        // a round face that always looks at the viewer, so it stays readable at any angle
        const hx = Math.round(x), hy = Math.round(y);
        disc(hx, hy, 5.4, INK);
        disc(hx, hy, 4.4, edge);
        disc(hx, hy - 1, 3.6, face);
        const look = Math.round(ux), down = Math.round(uy);
        for (const ex of [-3, 1]) {
          c.rect(hx + ex + look, hy - 2, 3, 3, "#ffffff");
          c.rect(hx + ex + look + (ux < -0.5 ? 0 : 1), hy - 1 + Math.min(0, down), 2, 2, INK);
        }
        // the jaw opens when food is close and snaps shut on it
        const near = [0, 1, 2, 3].some((k) => eatenBy.has(Math.floor(head) + k));
        if (near && g % 6 < 3) {
          c.rect(hx - 2 + look, hy + 1, 5, 4, INK);
          c.rect(hx - 1 + look, hy + 2, 3, 2, "#ef5b4c");
          c.set(hx - 1 + look, hy + 2, "#ffffff"); c.set(hx + 1 + look, hy + 2, "#ffffff");
        } else c.rect(hx - 1 + look, hy + 2, 3, 1, INK);
      }
    }
    // glints on the water
    for (let i = 0; i < 34; i++) {
      const gx = Math.floor(noise(i, 1) * W), gy = 199 + Math.floor(noise(i, 2) * 17);
      if ((f + Math.floor(noise(i, 3) * 48)) % 48 < 16) c.rect(gx, gy, 2 + (i % 3), 1, i % 3 ? "#4fb0a8" : CREAM);
    }
    // fish leap out of the sea
    for (const [start, fx, dir] of [[40, 346, 1], [190, 104, 1], [250, 372, -1], [330, 322, 1]]) {
      const t = (f - start) / 26;
      if (t < 0 || t > 1.4) continue;
      if (t <= 1) {
        const x = Math.round(fx + dir * t * 26), y = Math.round(206 - Math.sin(t * Math.PI) * 13), tilt = Math.round(Math.cos(t * Math.PI) * 2);
        const fish = new Canvas(12, 12);
        for (let i = 0; i < 7; i++) fish.rect(dir > 0 ? 3 + i : 8 - i, 5 + Math.round(((3 - i) * tilt) / 3), 1, i === 0 || i === 6 ? 2 : 3, i === 5 ? INK : i % 2 ? "#ff9d52" : "#ffd45e");
        fish.rect(dir > 0 ? 1 : 9, 4 + tilt, 2, 4, "#ef5b4c");
        c.stamp(fish, x - 6, y - 6, INK);
      }
      for (const [at, sx] of [[0, fx], [1, fx + dir * 26]]) {
        const age = (t - at) * 26;
        if (age >= 0 && age < 10) for (let i = -2; i <= 2; i++) c.rect(sx + i * (1 + age * 0.5), 207 - Math.sin((age / 10) * Math.PI) * (7 - Math.abs(i) * 2), 1, 2, i % 2 ? "#4fb0a8" : CREAM);
      }
    }
    c.sprite(BOAT, { s: "#ffd45e", m: "#6b4630", w: CREAM, d: "#ef5b4c" }, 44 + Math.round(Math.sin(turn(f)) * 14), 196 + Math.round(Math.sin(turn(f, 6))));
    c.text(label, labelX, 203, CREAM, INK);
    c.roundCorners();
    return c;
  });
}

// ---- apps: one panorama from dawn to night, animals walking through it -------

const PANEL = 85;
const APPS = [
  { name: "rotcut", about: "screen time", sky: ["#3b7f9c", "#8cc7b0", "#f6e7a0", "#ffc073"], animal: "fox" },
  { name: "kin", about: "diabetes", sky: ["#1b69a0", "#3f9cc4", "#8fd0d6", "#d9f0dc"], animal: "dog" },
  { name: "wisp", about: "ai agent", sky: ["#3b4a63", "#5f7385", "#93a8a5", "#cfd8bd"], animal: "deer" },
  { name: "rasumi", about: "resumes", sky: ["#5b2f5e", "#b04a62", "#f07a55", "#ffc862"], animal: "turtle" },
  { name: "typa", about: "key sounds", sky: ["#0b1d3a", "#12305a", "#1d5570", "#2c8a80"], animal: "cat" },
];

const RING = 240; // width of the repeating row of trees

function apps() {
  const W = PANEL * APPS.length, H = 112;
  const ground = (x) => 62 + ((x - W / 2) / W) ** 2 * 30;
  const base = new Canvas(W, H);
  base.fill((x, y) => {
    // Neighbouring skies dissolve into each other across 40px.
    const p = Math.max(0, Math.min(APPS.length - 1.001, x / PANEL - 0.5));
    const i = Math.floor(p), t = (p - i - 0.5) * (PANEL / 40) + 0.5;
    const sky = APPS[t > (noise(x, y) + ((x + y) & 1)) / 2 ? i + 1 : i].sky;
    return ramp(sky, y / 72, x, y);
  });
  const disc = (cx, cy, r, colors) => base.fill((x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    return d < r ? ramp(colors, d / r, x, y) : null;
  });
  disc(24, 56, 17, ["#fffbe0", "#ffe58a"]);
  const BOW = ["#ef5b4c", "#f7a94a", "#ffd45e", "#5cc46a", "#3f9cc4", "#8a6fc0"];
  base.fill((x, y) => {
    const d = Math.hypot(x - 212, y - 66);
    return d >= 32 && d < 44 ? BOW[Math.floor((44 - d) / 2)] : null;
  });
  disc(298, 54, 24, ["#fff1b0", "#ffc862", "#ff9d52"]);
  disc(402, 18, 8, ["#fffbe0", "#e7dcc3"]);
  base.fill((x, y) => (Math.hypot(x - 406, y - 15) < 7 ? "#0e2547" : null));

  base.fill((x, y) => {
    const d = y - ground(x);
    if (d < 0) return null;
    if (d < 1) return x > 350 ? "#3c9a84" : "#9fdc74";
    return ramp(["#23704f", "#17534a", "#0f3a3e", "#0b2530"], d / 40, x, y);
  });
  // The row of trees repeats every RING pixels and moves one repeat per loop.
  const trees = [];
  for (let x = 0; x < RING - 4; x += 7 + Math.floor(noise(x) * 12)) trees.push(x);

  const frames = Array.from({ length: LOOP }, (_, f) => {
    const c = new Canvas(W, H);
    c.px.set(base.px);
    const sway = Math.round(Math.sin(turn(f)) * 8);
    cloud(c, 98 + sway, 24, 34);
    cloud(c, 140 - sway, 38, 26);
    cloud(c, 178 + sway, 14, 40, "#b9c6c4", "#5f7385");
    cloud(c, 214 - sway, 21, 34, "#b9c6c4", "#5f7385");
    c.sprite(KITE, { r: "#ef5b4c", y: "#ffd45e" }, 112 + Math.round(Math.sin(turn(f, 3)) * 5), 30 + Math.round(Math.sin(turn(f, 5)) * 3));
    for (let i = 0; i < 26; i++) {
      const x = 344 + Math.floor(noise(i, 21) * 78), y = 3 + Math.floor(noise(i, 22) * 40);
      if (Math.hypot(x - 402, y - 18) > 11 && (f + Math.floor(noise(i, 23) * 48)) % 48 > 12) c.set(x, y, i % 4 ? "#8fd0d6" : CREAM);
    }
    if (f >= 300 && f < 324) for (let t = 0; t < 7; t++) c.set(392 - (f - 300) * 2 + t, 6 + (f - 300) - t / 2, t < 3 ? CREAM : "#8fd0d6");
    for (let i = 0; i < 16; i++) {
      const x = 176 + Math.floor(noise(i, 31) * 74), y = 22 + ((Math.floor(noise(i, 32) * 48) + f * 2) % 48);
      c.rect(x, y, 1, 2, "#cfe6e4");
    }
    for (let ring = 0; ring <= W + RING; ring += RING)
      for (const t of trees) {
        const x = ring + t - Math.floor((f / LOOP) * RING);
        if (x < -6 || x > W + 6) continue;
        const art = plant(KINDS[Math.floor(noise(t, 5) * KINDS.length)], Math.floor(noise(t, 7) * 3) + 1);
        const [a, b] = x > 345 ? ["#5cc4a4", "#2f8f7c"] : CROPS[Math.floor(noise(t, 9) * 4)];
        const tree = new Canvas(art[0].length, art.length);
        tree.sprite(art, { a, b, h: "#fffbe0", f: "#ffcf4d", t: "#6b4630" }, 0, 0);
        c.stamp(tree, x - 3, Math.round(ground(x)) + 3 - art.length, "#0d2f33");
      }
    APPS.forEach((p, i) => {
      const mid = i * PANEL + PANEL / 2;
      animal(c, p.animal, mid, Math.round(ground(mid)) + 2, ((f + i * 5) % 24) / 24);
      c.text(p.name, Math.round(mid - textWidth(p.name)), 74, CREAM, "#081a22", 2);
      c.text(p.about, Math.round(mid - textWidth(p.about) / 2), 96, "#9fd8c4", "#081a22");
    });
    c.roundCorners();
    return c;
  });
  // One GIF per app so each can link to its own page.
  APPS.forEach((app, i) => {
    const panel = frames.map((c) => c.slice(i * PANEL, PANEL));
    saveLoop(`app-${app.name}`, panel);
    save(`app-${app.name}-still.gif`, [panel[0]]);
  });
}

// ---- link buttons ------------------------------------------------------------

const ICONS = {
  x: ["##.....##", "###...##.", ".###.##..", "..####...", "...###...", "...####..", "..##.###.", ".##...###", "##.....##"],
  linkedin: ["##.......", "##.......", ".........", "##.#####.", "##.######", "##.##..##", "##.##..##", "##.##..##", "##.##..##"],
  site: ["...###...", ".##.#.##.", ".#..#..#.", "#########", "#..#.#..#", "#########", ".#..#..#.", ".##.#.##.", "...###..."],
  chat: [".#######.", "#########", "#.##.##.#", "#########", "#########", ".#######.", "..##.....", "..#......", "........."],
};
function button(file, icon, label, [face, light, dark]) {
  const w = label ? 9 + 18 + textWidth(label) : 19;
  const c = new Canvas(w, 19);
  c.rect(0, 0, w, 19, face);
  c.rect(0, 0, w, 1, light);
  c.rect(0, 17, w, 2, dark);
  for (const [x, y] of [[0, 0], [w - 1, 0], [0, 18], [w - 1, 18]]) c.set(x, y, null);
  c.sprite(ICONS[icon], { "#": CREAM }, 5, 4);
  if (label) c.text(label, 19, 5, CREAM, dark);
  save(`button-${file}.gif`, [c]);
}

const only = process.argv[2];
if (only === "count") {
  console.log((await contributions()).totalContributions);
  process.exit();
}
if (!only || only === "hero") {
  const frames = hero(await contributions());
  saveLoop("hero", frames);
  save("hero-still.gif", [frames[0]]); // for visitors who prefer reduced motion
}
if (!only || only === "rest") {
  apps();
  const navy = ["#14596f", "#1c7f8c", "#0b2530"];
  button("x", "x", "", navy);
  button("linkedin", "linkedin", "", navy);
  button("site", "site", "kopontech.com", navy);
  button("book", "chat", "work with me", ["#c2512f", "#f08a55", "#7a2c22"]);
}

// Draws the profile art into assets/.
//   GITHUB_TOKEN=... node scripts/draw.mjs         everything
//   GITHUB_TOKEN=... node scripts/draw.mjs hero    only the contribution island
import { mkdirSync, writeFileSync } from "node:fs";
import { Canvas, gif, ramp, textWidth } from "./pixel.mjs";

const LOGIN = "kopon1";
const OUT = new URL("../assets/", import.meta.url);
const FRAMES = 12;
const INK = "#0b2530";
const CREAM = "#fff6d6";

mkdirSync(OUT, { recursive: true });
const save = (name, frames, opts) => writeFileSync(new URL(name, OUT), gif(frames, opts));
const wave = (f, phase = 0) => Math.sin(((f + phase) / FRAMES) * Math.PI * 2);
/** Repeatable pseudo-random number for a position. */
const noise = (x, y = 0) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

async function contributions() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("Set GITHUB_TOKEN to read the contribution calendar");
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { authorization: `bearer ${token}`, "user-agent": "profile-art" },
    body: JSON.stringify({
      query: `query($login: String!) { user(login: $login) { contributionsCollection { contributionCalendar {
        totalContributions weeks { contributionDays { weekday contributionLevel } } } } } }`,
      variables: { login: LOGIN },
    }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(`GitHub API: ${JSON.stringify(body.errors ?? body)}`);
  return body.data.user.contributionsCollection.contributionCalendar;
}

// ---- shared scenery -------------------------------------------------------

function cloud(c, x, y, w, light = "#fff6d6", shade = "#a9d8cf") {
  const bumps = [[0.22, 0.17], [0.48, 0.25], [0.75, 0.16]];
  for (let i = 0; i < w; i++) {
    let top = 2;
    for (const [cx, r] of bumps) {
      const d = (i / w - cx) / r;
      if (Math.abs(d) < 1) top = Math.max(top, Math.sqrt(1 - d * d) * r * w * 0.75);
    }
    if (i < 2 || i > w - 3) top = 1;
    for (let j = 0; j < top; j++) c.set(x + i, y - j, ramp([shade, light], j / 5, x + i, y - j));
  }
}

const CARABAO = [
  "...................hh....hh...",
  "...................h......h...",
  "...................hh....hh...",
  "......bbbbbbb.......hhbbhh....",
  "...bbbbbbbbbbbbbbb.ebbbbbbe...",
  "..bbbbbbbbbbbbbbbbbbbbbbbb....",
  ".tbbbbbbbbbbbbbbbbbbbbwbbwb...",
  ".tbbbbbbbbbbbbbbbbbbbbbbbbb...",
  ".tbbbbbbbbbbbbbbbbbbb.bbbbb...",
  ".tbbbbbbbbbbbbbbbbbb..bnnnn...",
  ".tdbbbbbbbbbbbbbbbbd...nnn....",
  "..ddddddddddddddddd...........",
  "..dbb.dd.....bb.ddd...........",
  "..bb..dd.....bb..dd...........",
  "..bb..dd.....bb..dd...........",
  "..kk..kk.....kk..kk...........",
];
const CARABAO_KEY = { b: "#5d5560", d: "#403a47", h: "#2b2735", e: "#7a6a70", w: "#fff6d6", n: "#8d7b7c", t: "#403a47", k: "#221f2b" };

// ---- hero: every day of the year is a plot on the island --------------------

const PLANTS = {
  FIRST_QUARTILE: ["..a..", ".aab.", "aaabb", ".abb.", "..t.."],
  SECOND_QUARTILE: ["..a..", ".aaa.", "aaaab", "aaabb", ".abb.", "..t.."],
  THIRD_QUARTILE: [".aa.ab.", "aaaaabb", "a.ata.b", "..at...", "...t...", "...t...", "...t..."],
  FOURTH_QUARTILE: [".aa.ab.", "aaaaabb", "a.fft.b", "..fft..", "...t...", "...t...", "...t...", "...t..."],
};
const CROPS = [
  ["#8fd66b", "#2f9a5b"], ["#5cc46a", "#1f7f58"], ["#3fb57a", "#16695a"], ["#a6d957", "#4f9b45"],
  ["#f2d24b", "#c08a2c"], ["#f7a94a", "#c2602f"], ["#f5796a", "#b03a55"], ["#f7b7c5", "#c96a93"],
];

function bigWord(c, x, y) {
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
  const inside = (a, b) => hit.some((t) => t(a, b));
  x -= Math.round(width / 2);
  const each = (fn) => { for (let b = -16; b < X + 16; b++) for (let a = -2; a < width + 2; a++) if (inside(a, b)) fn(a, b); };
  each((a, b) => { c.set(x + a + 1, y + b + 1, "#0d3a52"); c.set(x + a + 2, y + b + 2, "#0d3a52"); });
  each((a, b) => c.set(x + a, y + b, ramp(["#ffffff", CREAM, "#ffd98a"], (b + 12) / 52, x + a, y + b)));
}

const KITE = ["....r....", "...rry...", "..rrryy..", ".rrrryyy.", "rrrrryyyy", ".yyyyrrr.", "..yyyrr..", "...yyr...", "....y...."];
const BOAT = [
  ".......s........", ".......ss.......", ".......sss......", ".......ssss.....", ".......sssss....",
  ".......ssssss...", ".......m........", "w......m.......w", ".wwwwwwwwwwwwww.", "..dddddddddddd..",
];

function hero(calendar) {
  const W = 424, H = 218, CREST = 108, R = 700, CX = W / 2;
  const ground = (x) => CREST + R - Math.sqrt(R * R - (x - CX) ** 2);
  const shore = (x) => 193 + Math.round(Math.sin(x / 19) * 2 + Math.sin(x / 7) * 1);
  const SKY = ["#123a5c", "#17557a", "#22809a", "#4fb0a8", "#a5d8a8", "#f6e7a0", "#ffc073"];

  const base = new Canvas(W, H);
  base.fill((x, y) => {
    const sun = Math.hypot(x - 330, (y - 122) * 1.05);
    if (sun < 27) return ramp(["#fffbe0", "#ffe58a"], sun / 27, x, y);
    return ramp(SKY, y / 142 + Math.max(0, 0.2 - sun / 420), x, y);
  });
  cloud(base, 20, 72, 56);
  cloud(base, 128, 97, 40, "#fff6d6", "#e9e1a8");
  cloud(base, 362, 60, 48);
  cloud(base, 292, 24, 34, "#7cc4c0", "#3b93a5");
  cloud(base, 78, 22, 30, "#7cc4c0", "#3b93a5");
  bigWord(base, CX, 40);

  base.fill((x, y) => {
    const depth = y - ground(x);
    if (y >= shore(x)) return ramp(["#1c7f8c", "#14596f", "#0f3d56"], (y - shore(x)) / 22, x, y);
    if (depth < 0) return null;
    if (y >= shore(x) - 3) return "#f0d592";
    if (depth < 1) return "#9fdc74";
    return ramp(["#2f8f58", "#1f6e52", "#17534a"], depth / 62, x, y);
  });

  // Weeks run along the curve, weekdays run down the slope.
  const weeks = calendar.weeks, span = 0.525;
  for (let day = 0; day < 7; day++)
    weeks.forEach((week, i) => {
      const cell = week.contributionDays.find((d) => d.weekday === day);
      if (!cell) return;
      const angle = (i / (weeks.length - 1) - 0.5) * span;
      const r = R - 10 - day * 8.1;
      const x = Math.round(CX + Math.sin(angle) * r);
      const y = Math.round(CREST + R - Math.cos(angle) * r);
      const plant = PLANTS[cell.contributionLevel];
      if (!plant) {
        base.rect(x - 1, y, 3, 1, "#123f3c");
        return;
      }
      const [a, b] = CROPS[Math.min(CROPS.length - 1, Math.floor((i / weeks.length) * CROPS.length))];
      const left = x - (plant[0].length >> 1), top = y - plant.length + 1;
      base.rect(left, y + 1, plant[0].length, 1, "#0f3a38");
      base.sprite(plant, { a, b, t: "#6b4630", f: "#ffcf4d" }, left, top);
    });

  const label = `${calendar.totalContributions.toLocaleString("en-US")} contributions in the last year`;
  const labelX = Math.round(CX - textWidth(label) / 2);

  return Array.from({ length: FRAMES }, (_, f) => {
    const c = new Canvas(W, H);
    c.px.set(base.px);
    // kites
    for (const [kx, ky, phase, r, y] of [[52, 26, 0, "#ef5b4c", "#ffd45e"], [382, 78, 5, "#2f6fb0", "#fff6d6"]]) {
      const dy = Math.round(wave(f, phase) * 2);
      for (let t = 0; t < 16; t++) c.set(kx + 4 - t * 0.5 + Math.sin(t / 2 + (f / FRAMES) * Math.PI * 2) * 1.5, ky + dy + 9 + t, t % 4 === 3 ? r : CREAM);
      c.sprite(KITE, { r, y }, kx, ky + dy);
    }
    // birds
    for (const [bx, by, p] of [[246, 14, 0], [257, 10, 3], [268, 16, 6]])
      c.sprite((f + p) % 6 < 3 ? ["#...#", ".#.#.", "..#.."] : [".....", "##.##", "..#.."], { "#": INK }, bx, by);
    // carabao, tail swishing
    const cx = 196, cy = Math.round(ground(cx + 14)) - 15;
    c.sprite(CARABAO, CARABAO_KEY, cx, cy);
    if (f % 6 < 3) c.rect(cx, cy + 10, 1, 3, "#403a47");
    else c.rect(cx + 1, cy + 11, 1, 3, "#403a47");
    // glints on the water
    for (let i = 0; i < 34; i++) {
      const gx = Math.floor(noise(i, 1) * W), gy = 196 + Math.floor(noise(i, 2) * 20);
      if ((f + Math.floor(noise(i, 3) * FRAMES)) % FRAMES < 4) c.rect(gx, gy, 2 + (i % 3), 1, i % 3 ? "#4fb0a8" : CREAM);
    }
    c.sprite(BOAT, { s: "#ffd45e", m: "#6b4630", w: CREAM, d: "#ef5b4c" }, 44, 194 + Math.round(wave(f, 2)));
    c.text(label, labelX, 202, CREAM, INK);
    c.roundCorners();
    return c;
  });
}

// ---- projects: one panorama from dawn to night, cut into linked panels -------

const PANEL = 85;
const PROJECTS = [
  { file: "clear-thinking", name: ["clear-", "thinking"], sky: ["#3b7f9c", "#8cc7b0", "#f6e7a0", "#ffc073"],
    key: { a: "#8a5a3c", b: "#c99a63", w: "#fff6d6", k: "#1d1a26", y: "#ffb02e" },
    art: ["a.........a", "aa.aaaaa.aa", "aaaaaaaaaaa", "awwwaaawwwa", "awkwaaawkwa", "awwwayawwwa", "aaaayyyaaaa", "aabbbybbbaa", "aabwbbbwbaa", "aabbbwbbbaa", "aabwbbbwbaa", ".aabbbbbaa.", "..aabbbaa..", "...y...y...", "..yyy.yyy.."] },
  { file: "gen-z", name: ["gen-z"], sky: ["#1b69a0", "#3f9cc4", "#8fd0d6", "#d9f0dc"],
    key: { a: "#f09a3e", b: "#c96a2b", w: "#fff6d6", k: "#14161f", p: "#f7a0a0" },
    art: ["..............a...a.", "a.............aa.aa.", "aa............aaaaa.", ".aa..........aaaaaaa", "..a..........kkkkkkk", "..a...........kkakk.", "..aaabaaabaaaaaaapa.", "...aabaaabaaaaawww..", "...aabaaabaaaaaww...", "...aaaaaaaaaaaaa....", "...aawwwwwwwaaa.....", "...ab.ab...ab.ab....", "...ab.ab...ab.ab....", "...ww.ww...ww.ww...."] },
  { file: "agent-personalities", name: ["agent-", "personalities"], sky: ["#3b4a63", "#5f7385", "#93a8a5", "#cfd8bd"],
    key: { a: "#e8493f", b: "#2f7fd0", g: "#48b86a", y: "#ffd45e", w: "#fff6d6", k: "#1d1a26", t: "#6b4630" },
    art: ["......aaaa....", ".....aaaaaa...", ".....awwwaak..", ".....awkwakkk.", ".....awwwakkk.", "....aaaaaa.k..", "...yaaaaaa....", "..gyyaaaaa....", ".bggyyaaaa....", ".bbggyaaaa....", ".bbbggaaa.....", "bbbb.aaa......", "bbb..k.k......", "bb.ttttttttt..", "b.............", "b............."] },
  { file: "app-best-practices", name: ["app-best-", "practices"], sky: ["#5b2f5e", "#b04a62", "#f07a55", "#ffc862"],
    key: { a: "#3f8f5a", b: "#24613f", g: "#a8cf6a", w: "#fff6d6", k: "#1d1a26" },
    art: [".....bbbbbbb..........", "...bbaabaabbb...gggg..", "..baaabaaabaab.gggggg.", ".baaaabaaabaaabgggwkg.", ".bbbbbbbbbbbbbbgggggg.", "baaabaaabaaabaabggggg.", "baaabaaabaaabaabggg...", "bbbbbbbbbbbbbbbbgg....", ".gggggggggggggggg.....", "..ggg.......ggg.......", "..ggg.......ggg......."] },
  { file: "kin", name: ["kin"], sky: ["#0b1d3a", "#12305a", "#1d5570", "#2c8a80"],
    key: { a: "#e7dcc3", b: "#b79f7c", k: "#1d1a26", r: "#ef5b4c" },
    art: ["...............aaa..", "a.............baaaa.", "aa...........bbakaaa", ".aa..........bbaaaak", "..aa.........bbaaaa.", "...aaaaaaaaaaarrr...", "...aaaaaaaaaaaar....", "...aaaaaaaaaaaaa....", "...aaaaaaaaaaaaa....", "...baaaaaaaaabaa....", "...ba.ba...ba.ba....", "...ba.ba...ba.ba....", "...bb.bb...bb.bb...."] },
];

function projects() {
  const W = PANEL * PROJECTS.length, H = 112;
  const ground = (x) => 62 + ((x - W / 2) / W) ** 2 * 30;
  const base = new Canvas(W, H);
  base.fill((x, y) => {
    // Neighbouring skies dissolve into each other across 40px.
    const p = Math.max(0, Math.min(PROJECTS.length - 1.001, x / PANEL - 0.5));
    const i = Math.floor(p), t = (p - i - 0.5) * (PANEL / 40) + 0.5;
    const sky = PROJECTS[t > (noise(x, y) + ((x + y) & 1)) / 2 ? i + 1 : i].sky;
    return ramp(sky, y / 72, x, y);
  });
  const disc = (cx, cy, r, colors) => base.fill((x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    return d < r ? ramp(colors, d / r, x, y) : null;
  });
  disc(24, 56, 17, ["#fffbe0", "#ffe58a"]);
  cloud(base, 92, 24, 34);
  cloud(base, 134, 38, 26);
  cloud(base, 176, 14, 40, "#b9c6c4", "#5f7385");
  cloud(base, 218, 20, 34, "#b9c6c4", "#5f7385");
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
  for (let x = 4; x < W; x += 6 + Math.floor(noise(x) * 7)) {
    const centre = (x % PANEL) - PANEL / 2;
    if (Math.abs(centre) < 16) continue;
    const plant = PLANTS[noise(x, 5) > 0.55 ? "THIRD_QUARTILE" : "SECOND_QUARTILE"];
    const [a, b] = x > 345 ? ["#2c8a80", "#1d5570"] : CROPS[Math.floor(noise(x, 9) * 4)];
    base.sprite(plant, { a, b, t: "#6b4630" }, x - 3, Math.round(ground(x)) + 2 - plant.length);
  }
  PROJECTS.forEach((p, i) => {
    const mid = i * PANEL + PANEL / 2;
    base.sprite(p.art, p.key, Math.round(mid - p.art[0].length / 2), Math.round(ground(mid)) + 1 - p.art.length);
    p.name.forEach((line, n) => base.text(line, Math.round(mid - textWidth(line) / 2), 78 + n * 12 + (p.name.length === 1 ? 6 : 0), CREAM, "#081a22"));
  });

  const frames = Array.from({ length: FRAMES }, (_, f) => {
    const c = new Canvas(W, H);
    c.px.set(base.px);
    for (let i = 0; i < 26; i++) {
      const x = 344 + Math.floor(noise(i, 21) * 78), y = 3 + Math.floor(noise(i, 22) * 40);
      if (Math.hypot(x - 402, y - 18) > 11 && (f + Math.floor(noise(i, 23) * FRAMES)) % FRAMES > 3) c.set(x, y, i % 4 ? "#8fd0d6" : CREAM);
    }
    for (let i = 0; i < 16; i++) {
      const x = 176 + Math.floor(noise(i, 31) * 74), y = 22 + ((Math.floor(noise(i, 32) * 36) + f * 3) % 36);
      c.rect(x, y, 1, 2, "#cfe6e4");
    }
    c.roundCorners();
    return c;
  });
  PROJECTS.forEach((p, i) => save(`project-${p.file}.gif`, frames.map((c) => c.slice(i * PANEL, PANEL))));
}

// ---- link buttons ------------------------------------------------------------

const ICONS = {
  x: ["##.....##", "###...##.", ".###.##..", "..####...", "...###...", "...####..", "..##.###.", ".##...###", "##.....##"],
  linkedin: ["##.......", "##.......", ".........", "##.#####.", "##.######", "##.##..##", "##.##..##", "##.##..##", "##.##..##"],
  site: ["...###...", ".##.#.##.", ".#..#..#.", "#########", "#..#.#..#", "#########", ".#..#..#.", ".##.#.##.", "...###..."],
  coffee: ["..#..#...", ".#..#....", ".........", "#######..", "########.", "#######.#", "########.", "#######..", ".#####..."],
  heart: [".........", ".##...##.", "####.####", "#########", "#########", ".#######.", "..#####..", "...###...", "....#...."],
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
if (!only || only === "hero") save("hero.gif", hero(await contributions()));
if (!only) {
  projects();
  const navy = ["#14596f", "#1c7f8c", "#0b2530"];
  button("x", "x", "", navy);
  button("linkedin", "linkedin", "", navy);
  button("site", "site", "kopontech.com", ["#c2512f", "#f08a55", "#7a2c22"]);
  button("coffee", "coffee", "buy me a coffee", navy);
  button("kofi", "heart", "ko-fi", navy);
}

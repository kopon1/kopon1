// Walking animals built from simple shapes, so legs, tails and heads can move smoothly.
import { Canvas } from "./pixel.mjs";

const INK = "#0b1a24";
const FOOT = 34, MID = 26;

const SPECS = {
  carabao: { coat: ["#7d7482", "#5d5560", "#403a47"], body: [13, 7], leg: 7, width: 3, stride: 3, neck: [13, -1], head: [17, -2, 5, 4], muzzle: "#a08c8b", tail: "thin", horns: true },
  fox: { coat: ["#ffa64d", "#e8742e", "#b04a24"], body: [9, 4], leg: 7, width: 2, stride: 4, neck: [9, -4], head: [13, -6, 4, 3.4], muzzle: "#fff6d6", tail: "bushy", ears: "point", feet: "#4a2a2a" },
  dog: { coat: ["#fff6d6", "#e7cfa0", "#b5925f"], body: [10, 5], leg: 7, width: 2, stride: 4, neck: [10, -5], head: [13, -8, 4.4, 4], muzzle: "#fff6d6", tail: "up", ears: "flop", collar: "#ef5b4c" },
  deer: { coat: ["#d08a52", "#a8623a", "#6f3f2c"], body: [9, 4.6], leg: 10, width: 2, stride: 4, neck: [11, -9], head: [14, -12, 3.6, 3], muzzle: "#f0d3a8", tail: "stub", ears: "point", antlers: true, spots: "#fff6d6", feet: "#3a2420" },
  turtle: { coat: ["#c4e07a", "#8fbf5a", "#5b8f46"], body: [10, 4], leg: 4, width: 3, stride: 2, neck: [11, 0], head: [15, -2, 3.6, 3], muzzle: "#c4e07a", tail: "stub", shell: ["#6fc07a", "#3f8f5a", "#24613f"] },
  cat: { coat: ["#ffbf5e", "#f09a3e", "#b9602b"], body: [10, 4.4], leg: 7, width: 2, stride: 4, neck: [9, -4], head: [12, -6, 4.4, 4], muzzle: "#fff6d6", tail: "curl", ears: "point", stripes: "#b9602b", shades: true, feet: "#fff6d6" },
};

/** Draw `kind` with its feet on `y`, centred on `x`. `t` runs 0..1 through one full stride. */
export function animal(target, kind, x, y, t) {
  const s = SPECS[kind];
  const c = new Canvas(60, 40);
  const [light, base, dark] = s.coat;
  const wave = (offset, amount) => Math.sin((t + offset) * Math.PI * 2) * amount;
  const bob = Math.round(wave(0, 0.6) * Math.cos(t * Math.PI * 2));
  const [rx, ry] = s.body;
  const cy = FOOT - s.leg - ry + 2 + bob;

  const oval = (ox, oy, ax, ay, colors) => {
    for (let j = -Math.ceil(ay); j <= ay; j++)
      for (let i = -Math.ceil(ax); i <= ax; i++)
        if ((i / ax) ** 2 + (j / ay) ** 2 <= 1.05) c.set(ox + i, oy + j, j < -ay * 0.35 ? colors[0] : j > ay * 0.45 ? colors[2] : colors[1]);
  };
  const line = (x0, y0, x1, y1, w, hex) => {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)) * 2;
    for (let i = 0; i <= n; i++) c.rect(Math.round(x0 + ((x1 - x0) * i) / n - w / 2), Math.round(y0 + ((y1 - y0) * i) / n), w, 1, hex);
  };
  const leg = (hip, offset, hex) => {
    const swing = Math.cos((t + offset) * Math.PI * 2) * s.stride;
    const lift = Math.max(0, -Math.sin((t + offset) * Math.PI * 2)) * 2;
    const hx = MID + hip, fx = hx + swing, fy = FOOT - 1 - Math.round(lift);
    const kx = (hx + fx) / 2 + (lift ? 1 : 0), ky = (cy + ry + fy) / 2 - 1;
    line(hx, cy + 1, kx, ky, s.width, hex);
    line(kx, ky, fx, fy, s.width, hex);
    c.rect(Math.round(fx - s.width / 2), fy, s.width + 1, 1, s.feet ?? dark);
  };

  leg(rx - 4, 0.5, dark);
  leg(-rx + 5, 0.75, dark);

  const back = MID - rx + 1, sway = wave(0.1, 1.6);
  if (s.tail === "thin") { line(back, cy - 3, back - 3 + sway, cy + 5, 1, dark); c.rect(back - 4 + Math.round(sway), cy + 5, 2, 2, INK); }
  if (s.tail === "bushy") { oval(back - 5, cy - 1 + sway, 6, 2.6, s.coat); oval(back - 10, cy - 1 + sway, 2, 1.8, ["#fff6d6", "#fff6d6", "#e7cfa0"]); }
  if (s.tail === "up") line(back, cy - 2, back - 4, cy - 8 + sway, 2, base);
  if (s.tail === "stub") line(back, cy - 1, back - 3, cy + (kind === "deer" ? -2 : 2), 2, kind === "deer" ? "#fff6d6" : base);
  if (s.tail === "curl") { line(back, cy - 2, back - 5, cy - 5, 2, base); line(back - 5, cy - 5, back - 5 + sway, cy - 11, 2, base); }

  // neck, then body
  const [nx, ny] = s.neck, [hx, hy, hrx, hry] = s.head;
  const headX = MID + hx, headY = cy + hy + Math.round(wave(0.25, 0.7));
  line(MID + rx - 4, cy - 1, MID + nx, cy + ny, Math.max(4, Math.round(ry)), base);
  oval(MID, cy, rx, ry, s.coat);
  if (s.shell) {
    for (let j = 0; j <= 8; j++)
      for (let i = -11; i <= 11; i++)
        if ((i / 11) ** 2 + ((8 - j) / 8) ** 2 <= 1.02) c.set(MID + i, cy - 7 + j, (i + 40) % 6 === 0 || j === 5 ? s.shell[2] : j < 3 ? s.shell[0] : s.shell[1]);
    c.rect(MID - 11, cy + 2, 23, 1, s.shell[2]);
  }
  if (s.stripes) for (const i of [-6, -3, 0, 3]) c.rect(MID + i, cy - Math.round(ry) + 1, 1, 4, s.stripes);
  if (s.spots) for (const [i, j] of [[-6, -2], [-3, -3], [-1, -1], [2, -3], [-5, 0], [4, -1]]) c.set(MID + i, cy + j, s.spots);
  if (s.collar) line(MID + nx - 3, cy + ny + 3, MID + nx + 2, cy + ny + 3, 2, s.collar);

  leg(rx - 2, 0, base);
  leg(-rx + 3, 0.25, base);

  // head
  if (s.antlers) for (const d of [-2, 2]) { line(headX + d, headY - 3, headX + d - 1, headY - 9, 1, "#f0d3a8"); line(headX + d - 1, headY - 6, headX + d + 2, headY - 8, 1, "#f0d3a8"); }
  if (s.ears === "point") for (const d of [-3, 1]) { c.rect(headX + d, headY - Math.ceil(hry) - 1, 2, 3, base); c.set(headX + d, headY - Math.ceil(hry) - 2, base); }
  oval(headX, headY, hrx, hry, s.coat);
  if (s.ears === "flop") { c.rect(headX - 4, headY - 3, 3, 6, dark); c.rect(headX - 3, headY - 4, 3, 1, dark); }
  if (s.horns) {
    const H = "#f3e6bd";
    line(headX - 2, headY - 4, headX - 7, headY - 5, 2, H); line(headX - 7, headY - 5, headX - 8, headY - 8, 1, H);
    line(headX + 1, headY - 4, headX + 4, headY - 6, 2, H); line(headX + 4, headY - 6, headX + 3, headY - 9, 1, H);
    c.rect(headX - 5, headY - 1, 2, 2, dark);
  }
  c.rect(headX + Math.round(hrx) - 2, headY, 4, Math.max(2, Math.round(hry) - 1), s.muzzle);
  c.rect(headX + Math.round(hrx) + 1, headY, 1, 1, INK);
  if (s.shades) { c.rect(headX - 3, headY - 2, 8, 1, INK); c.rect(headX - 1, headY - 1, 2, 2, INK); c.rect(headX + 2, headY - 1, 2, 2, INK); }
  else c.rect(headX + 1, headY - 1, 1, kind === "deer" ? 1 : 2, INK);

  target.stamp(c, Math.round(x) - MID, y - FOOT, INK);
}

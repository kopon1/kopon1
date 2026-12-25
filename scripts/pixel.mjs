// Tiny indexed-colour canvas and animated GIF encoder. No dependencies.
const palette = ["#000000"]; // index 0 is transparent
const lookup = new Map();
export function color(hex) {
  if (!lookup.has(hex)) {
    if (palette.length === 256) throw new Error("More than 255 colours in use");
    lookup.set(hex, palette.length);
    palette.push(hex);
  }
  return lookup.get(hex);
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/** Pick a colour from an ordered ramp, t in 0..1, dithering between neighbours. */
export function ramp(colors, t, x, y) {
  const p = Math.max(0, Math.min(0.9999, t)) * (colors.length - 1);
  const i = Math.floor(p);
  return colors[p - i > bayer(x, y) ? i + 1 : i];
}

export class Canvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = new Uint8Array(w * h);
  }
  set(x, y, hex) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = hex ? color(hex) : 0;
  }
  rect(x, y, w, h, hex) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, hex);
  }
  fill(fn) {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const c = fn(x, y);
        if (c) this.set(x, y, c);
      }
  }
  /** Rows of characters; each character is looked up in `key`, anything else is clear. */
  sprite(rows, key, x, y) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => key[ch] && this.set(x + i, y + j, key[ch])));
  }
  /** Copy another canvas on top, with an optional one-pixel outline around its shape. */
  stamp(src, x, y, outline) {
    const solid = (i, j) => i >= 0 && j >= 0 && i < src.w && j < src.h && src.px[j * src.w + i];
    const ink = outline && color(outline);
    for (let j = -1; j <= src.h; j++)
      for (let i = -1; i <= src.w; i++) {
        const tx = x + i, ty = y + j;
        if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) continue;
        const own = solid(i, j);
        if (own) this.px[ty * this.w + tx] = own;
        else if (ink && (solid(i - 1, j) || solid(i + 1, j) || solid(i, j - 1) || solid(i, j + 1))) this.px[ty * this.w + tx] = ink;
      }
  }
  text(str, x, y, hex, shadow, size = 1) {
    if (shadow) this.text(str, x + size, y + size, shadow, null, size);
    for (const ch of str) {
      const g = glyph(ch);
      g.forEach((row, j) => [...row].forEach((c, i) => c === "#" && this.rect(x + i * size, y + j * size, size, size, hex)));
      x += (g[0].length + 1) * size;
    }
  }
  roundCorners() {
    const cut = [4, 2, 1, 1];
    cut.forEach((n, y) => {
      for (let i = 0; i < n; i++)
        for (const [cx, cy] of [[i, y], [this.w - 1 - i, y], [i, this.h - 1 - y], [this.w - 1 - i, this.h - 1 - y]])
          this.set(cx, cy, null);
    });
  }
  slice(x0, w) {
    const out = new Canvas(w, this.h);
    for (let y = 0; y < this.h; y++) out.px.set(this.px.subarray(y * this.w + x0, y * this.w + x0 + w), y * w);
    return out;
  }
}

// 7 rows above the baseline, 2 below.
const FONT = {
  a: "..../..../.##./...#/.###/#..#/.###", b: "#.../#.../###./#..#/#..#/#..#/###.",
  c: "..../..../.###/#.../#.../#.../.###", d: "...#/...#/.###/#..#/#..#/#..#/.###",
  e: "..../..../.##./#..#/####/#.../.###", f: ".##/#../###/#../#../#../#..",
  g: "..../..../.###/#..#/#..#/#..#/.###/...#/.##.", h: "#.../#.../###./#..#/#..#/#..#/#..#",
  i: "#/./#/#/#/#/#", j: ".#/../.#/.#/.#/.#/.#/.#/#.", k: "#.../#.../#..#/#.#./##../#.#./#..#",
  l: "#./#./#./#./#./#./.#", m: "...../...../####./#.#.#/#.#.#/#.#.#/#.#.#",
  n: "..../..../###./#..#/#..#/#..#/#..#", o: "..../..../.##./#..#/#..#/#..#/.##.",
  p: "..../..../###./#..#/#..#/#..#/###./#.../#...", q: "..../..../.###/#..#/#..#/#..#/.###/...#/...#",
  r: ".../.../#.#/##./#../#../#..", s: "..../..../.###/#.../.##./...#/###.",
  t: ".#./.#./###/.#./.#./.#./..#", u: "..../..../#..#/#..#/#..#/#..#/.###",
  v: "...../...../#...#/#...#/.#.#./.#.#./..#..", w: "...../...../#.#.#/#.#.#/#.#.#/#.#.#/.#.#.",
  x: "..../..../#..#/#..#/.##./#..#/#..#", y: "..../..../#..#/#..#/#..#/#..#/.###/...#/.##.",
  z: "..../..../####/...#/.##./#.../####",
  0: ".##./#..#/#..#/#..#/#..#/#..#/.##.", 1: ".#/##/.#/.#/.#/.#/.#", 2: ".##./#..#/...#/..#./.#../#.../####",
  3: "###./...#/...#/.##./...#/...#/###.", 4: "#..#/#..#/#..#/####/...#/...#/...#",
  5: "####/#.../###./...#/...#/#..#/.##.", 6: ".##./#.../###./#..#/#..#/#..#/.##.",
  7: "####/...#/..#./..#./.#../.#../.#..", 8: ".##./#..#/#..#/.##./#..#/#..#/.##.",
  9: ".##./#..#/#..#/.###/...#/...#/.##.",
  ",": "../../../../../.#/.#/#.", ".": "./././././#/#", "-": ".../.../.../###/.../.../...", " ": "...",
};
const glyph = (ch) => {
  if (!FONT[ch]) throw new Error(`No glyph for "${ch}"`);
  return FONT[ch].split("/");
};
export const textWidth = (s) => [...s].reduce((n, ch) => n + glyph(ch)[0].length + 1, -1);

const table = new Int32Array(4096 * 256); // (generation << 12) | code
let generation = 0;
function lzw(pixels) {
  let out = new Uint8Array(1 << 16), len = 0;
  let bits = 0, acc = 0, size = 9, next = 258;
  const emit = (code) => {
    acc |= code << bits;
    bits += size;
    while (bits >= 8) {
      if (len === out.length) {
        const bigger = new Uint8Array(len * 2);
        bigger.set(out);
        out = bigger;
      }
      out[len++] = acc & 255;
      acc >>>= 8;
      bits -= 8;
    }
  };
  const reset = () => {
    if (++generation > 500000) {
      table.fill(0);
      generation = 1;
    }
    next = 258;
  };
  emit(256);
  reset();
  let cur = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const key = (cur << 8) | pixels[i];
    const hit = table[key];
    if (hit >> 12 === generation) {
      cur = hit & 4095;
      continue;
    }
    emit(cur);
    if (next < 4096) {
      table[key] = (generation << 12) | next;
      if (next++ === 1 << size) size++;
    } else {
      emit(256);
      reset();
      size = 9;
    }
    cur = pixels[i];
  }
  emit(cur);
  emit(257);
  if (bits) emit(0);
  return out.subarray(0, len);
}

/** Encode frames as a looping GIF, storing only what changed between frames. */
export function gif(frames, { scale = 4, delay = 16 } = {}) {
  const { w, h } = frames[0];
  const u16 = (n) => [n & 255, n >> 8];
  const chunks = [Buffer.from("GIF89a"), Buffer.from([...u16(w * scale), ...u16(h * scale), 0xf7, 0, 0])];
  const colors = Buffer.alloc(768);
  palette.forEach((hex, i) => colors.writeUIntBE(parseInt(hex.slice(1), 16), i * 3, 3));
  chunks.push(colors);
  if (frames.length > 1) chunks.push(Buffer.from([0x21, 0xff, 11, ...Buffer.from("NETSCAPE2.0"), 3, 1, 0, 0, 0]));
  frames.forEach((f, n) => {
    const prev = frames[n - 1];
    let x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1;
    if (prev) {
      [x0, y0, x1, y1] = [w, h, 0, 0];
      f.px.forEach((p, i) => {
        if (p === prev.px[i]) return;
        const x = i % w, y = (i / w) | 0;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      });
      if (x0 > x1) x0 = y0 = x1 = y1 = 0;
    }
    const fw = (x1 - x0 + 1) * scale, fh = (y1 - y0 + 1) * scale;
    const px = new Uint8Array(fw * fh);
    for (let y = 0; y < fh; y++)
      for (let x = 0; x < fw; x++) {
        const i = (y0 + ((y / scale) | 0)) * w + x0 + ((x / scale) | 0);
        px[y * fw + x] = prev && prev.px[i] === f.px[i] ? 0 : f.px[i];
      }
    chunks.push(Buffer.from([0x21, 0xf9, 4, 0b101, ...u16(delay), 0, 0]));
    chunks.push(Buffer.from([0x2c, ...u16(x0 * scale), ...u16(y0 * scale), ...u16(fw), ...u16(fh), 0, 8]));
    const data = lzw(px);
    for (let i = 0; i < data.length; i += 255) {
      const part = data.subarray(i, i + 255);
      chunks.push(Buffer.from([part.length]), part);
    }
    chunks.push(Buffer.from([0]));
  });
  chunks.push(Buffer.from([0x3b]));
  return Buffer.concat(chunks);
}

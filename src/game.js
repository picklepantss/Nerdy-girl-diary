'use strict';
// Mavis's Diary, chapter 1. Drawn with the chalk tools in chalk.js.
// CHALK (thick, bright) for Mavis and things she touches. PENCIL (thin, quiet) for the street.

const cvs = document.getElementById('game'),
  ctx = cvs.getContext('2d');
Pen.c = ctx;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- the street, in drawing units. ground level is y = 0, up is negative ----------
const YH = -52, // where houses meet the lawn
  YS = -10, // top edge of the sidewalk
  YC = 16; // curb
const X13 = 1720,
  STOP = X13 - 118,
  CAM13 = X13 - 15;
const HOUSES = [
  { x: 250, w: 256, st: 2, roof: 'gable', lit: [0, 3] },
  { x: 600, w: 220, st: 1, roof: 'side', lit: [1], garage: true },
  { x: 970, w: 250, st: 2, roof: 'side', lit: [0, 2], porch: true, flowers: true },
  { x: 1330, w: 200, st: 2, roof: 'gable', lit: [1, 2], fence: true, attic: true },
  { x: X13, w: 256, st: 2, roof: 'gable', lit: [], n13: true },
  { x: 2090, w: 236, st: 1, roof: 'side', lit: [0, 1], porch: true }
];
const TREES = [430, 1150, 1530, 1900]; // the one by number 13 is dead
const POLES = [70, 790, 1510, 2230];
const HOT = {
  mailbox: [X13 - 85, -66, 26],
  window: [X13 - 64, YH - 126, 32],
  door: [X13 + 14, YH - 36, 36],
  gnome: [X13 + 60, -30, 24]
};
const TUFTS = [];
{
  const r = mulberry(31);
  for (let x = -200; x < 2500; x += 9 + r() * 22) TUFTS.push([x, YH + 8 + r() * (YS - YH - 12), r() < 0.5 ? 2 : 3, Math.floor(r() * 1e5)]);
}

const LEAVES = [];
{
  const r = mulberry(88);
  for (let i = 0; i < 11; i++) LEAVES.push({ x: r() * 2000, y: -210 + r() * 205, sp: 16 + r() * 26, w: 0.9 + r() * 1.4, rot: 1.5 + r() * 3, ph: r() * 9, seed: 950 + i, col: [COL.toby, COL.gold, COL.toby, COL.dad][i % 4] });
}

const G = {
  mode: 'title', // title | story | investigate | end
  t: 0,
  mx: 60,
  target: 60,
  walking: false,
  phase: 0,
  cam: 200,
  camTo: null,
  text: null, // { rows, n, total, done }
  notes: [], // scribbled circles, arrows, words
  flick: false,
  weird: 0,
  weirdTo: 0,
  wave: 0,
  flagUp: 0,
  gnomeFlip: false,
  surprised: false,
  blink: 0,
  shake: 0,
  found: {},
  busy: false,
  hint: ''
};

let W, H, DPR, K, GY, paper, tall, TSZ;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth;
  H = innerHeight;
  cvs.width = Math.round(W * DPR);
  cvs.height = Math.round(H * DPR);
  tall = H > W * 1.15;
  // fill the page: on a phone the street gets big and sits a little high so the roofs reach the top,
  // leaving room underneath for the writing. on a wide screen, the whole house and its chimney fit
  K = tall ? clamp(Math.min(W / 240, H / 470), 0.7, 2.8) : clamp(Math.min(W / 300, (H * 0.68) / 330), 0.7, 2.8);
  GY = Math.round(H * (tall ? 0.65 : 0.75));
  TSZ = clamp(Math.round(Math.min(W * 0.075, H * 0.06)), 22, 40);
  paper = makePaper(W, H, DPR);
  Hand.wc.clear();
}
addEventListener('resize', resize);

// ---------- small drawing helpers ----------
const rect = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
const pencil = (pts, seed, o) => Pen.line(pts, Object.assign({ kind: 'pencil', w: 1.3, seed }, o));
const chalk = (pts, seed, o) => Pen.line(pts, Object.assign({ w: 2.6, seed }, o));

// a scalloped puff: the edge of a bush or a tree's leaves
function puff(cx, cy, r, bumps, seed) {
  const pts = [], rr = mulberry(seed), off = rr() * 3;
  for (let i = 0; i < bumps * 5; i++) {
    const t = (i / (bumps * 5)) * TAU;
    const k = 0.86 + 0.18 * Math.abs(Math.sin((t * bumps) / 2 + off)) + (rr() - 0.5) * 0.03;
    pts.push(cx + Math.cos(t) * r * k, cy + Math.sin(t) * r * k * 0.92);
  }
  return pts;
}
// several puffs drawn as one leafy mass: outlines first, then fills over the inside lines,
// so only the outside edge is left, like one confident silhouette
function foliage(list, seed, o) {
  o = o || {};
  const ps = list.map(([x, y, r], k) => puff(x, y, r, r > 24 ? 7 : 5, seed + k));
  ps.forEach((p, k) => pencil(p, seed + 20 + k, { close: true, w: o.w || 3.4, col: o.col }));
  ps.forEach(p => Pen.fill(p, o.fill || COL.shade2));
  // shade the underside with a few loose strokes
  ps.forEach((p, k) => {
    if (list[k][1] < o.under) return;
    Pen.hatch(p, { gap: 10, slant: -0.25, w: 0.9, kind: 'pencil', seed: seed + 40 + k, al: 0.16 });
  });
  // little leaf scallops inside
  list.forEach(([x, y, r], k) => {
    if (r < 18) return;
    pencil(Pen.arc(x - r * 0.25, y - r * 0.1, r * 0.32, r * 0.22, Math.PI * 0.1, Math.PI * 0.9, 6), seed + 60 + k, { w: 1, al: 0.5 });
  });
}

function drawWindow(wx, wy, ww, wh, on, s, o) {
  o = o || {};
  const r = rect(wx, wy, ww, wh);
  if (on) {
    Pen.glow(wx + ww / 2, wy + wh / 2, ww * 1.6, wh * 1.3, 0.19 + 0.04 * Math.sin(G.t * 1.1 + s), COL.warm);
    Pen.fill(r, 'rgb(226,184,118)', 0.9);
    Pen.hatch(r, { gap: 6, slant: 0.5, w: 1.1, col: COL.gold, seed: s + 70, al: 0.5 });
  } else Pen.fill(r, COL.dark, 0.62);
  if (o.inside) o.inside();
  pencil(r, s + 10, { close: true, w: 1.6 });
  if (!o.broken) {
    pencil([wx + ww / 2, wy, wx + ww / 2, wy + wh], s + 20, { w: 1 });
    pencil([wx, wy + wh / 2, wx + ww, wy + wh / 2], s + 30, { w: 1 });
  } else {
    // a star of cracks where something went through the glass
    const cx = wx + ww * 0.62, cy = wy + wh * 0.38;
    [[-18, -14], [14, -16], [16, 12], [-10, 20], [-20, 4]].forEach(([dx, dy], q) => pencil([cx, cy, cx + dx * 0.5 + 2, cy + dy * 0.5 - 1, cx + dx, cy + dy], s + 31 + q, { w: 0.9 }));
  }
  pencil([wx - 4, wy + wh + 3, wx + ww + 4, wy + wh + 3], s + 35, { w: 1.4 });
  if (o.shutters) {
    [wx - 13, wx + ww + 3].forEach((sx, q) => {
      Pen.shape(rect(sx, wy, 10, wh), { fill: COL.shade2, kind: 'pencil', w: 1.2, seed: s + 37 + q });
      for (let l = 1; l < 5; l++) pencil([sx + 2, wy + (wh * l) / 5, sx + 8, wy + (wh * l) / 5], s + 40 + l + q * 5, { w: 0.8, al: 0.6 });
    });
  }
}

function drawHouse(h, i) {
  const x = h.x,
    s = 1000 * (i + 1),
    hw = h.w / 2,
    ht = h.st === 2 ? 172 : 104,
    top = YH - ht,
    dark = h.n13;
  const c = ctx;
  c.save();
  if (dark) {
    // number 13 has settled crooked into the ground
    c.translate(x, YH);
    c.rotate(-0.022);
    c.translate(-x, -YH);
  }
  // chimney
  if (h.roof === 'gable') {
    c.save();
    c.translate(x + hw * 0.55, top - 30);
    if (dark) c.rotate(0.12);
    Pen.shape(rect(-11, -48, 22, 50), { fill: COL.shade, kind: 'pencil', w: 1.5, seed: s + 1 });
    pencil([-14, -48, 14, -49], s + 4, { w: 2 });
    if (dark) pencil([-4, -26, 3, -20, 0, -12], s + 3, { w: 0.9, al: 0.8 });
    c.restore();
  }
  // walls
  const wall = rect(x - hw, top, h.w, ht);
  Pen.shape(wall, { fill: dark ? '#5a3b22' : COL.shade, kind: 'pencil', w: 1.7, seed: s + 2 });
  // siding: a few short clapboard lines near the corners, not right across
  const siding = dark ? 0 : 3;
  for (let r = 0; r < siding; r++) {
    const yy = top + 16 + r * 13;
    pencil([x - hw + 4, yy, x - hw + 26 - r * 5, yy + 0.5], s + 110 + r, { w: 0.9, al: 0.45 });
    pencil([x + hw - 30 + r * 6, YH - 14 - r * 13, x + hw - 4, YH - 14 - r * 13], s + 115 + r, { w: 0.9, al: 0.45 });
  }
  // roof
  let roof;
  if (h.roof === 'gable') {
    const peak = 86 * (h.w / 256);
    if (dark) {
      // a sagging ridge: both slopes bow in
      roof = [x - hw - 18, top + 4];
      for (let q = 1; q <= 8; q++) roof.push(lerp(x - hw - 18, x + 6, q / 8), lerp(top + 4, top - peak + 4, q / 8) + Math.sin((q / 8) * Math.PI) * 9);
      for (let q = 1; q <= 8; q++) roof.push(lerp(x + 6, x + hw + 18, q / 8), lerp(top - peak + 4, top + 10, q / 8) + Math.sin((q / 8) * Math.PI) * 11);
    } else roof = [x - hw - 18, top + 2, x, top - peak, x + hw + 18, top + 2];
    Pen.shape(roof, { fill: COL.shade2, kind: 'pencil', w: 1.8, seed: s + 3 });
    Pen.hatch(roof, { gap: dark ? 9 : 7, slant: 0.7, w: 1, kind: 'pencil', seed: s + 40, al: 0.4 });
    if (h.attic) {
      Pen.fill(Pen.oval(x, top - peak * 0.42, 11, 11, 14, 1), COL.dark, 0.6);
      pencil(Pen.oval(x, top - peak * 0.42, 11, 11, 14, 1), s + 45, { close: true, w: 1.4 });
      pencil([x - 11, top - peak * 0.42, x + 11, top - peak * 0.42], s + 46, { w: 0.9 });
    }
  } else {
    // seen side-on: a long roof with shingle rows
    const rh = h.st === 2 ? 58 : 46;
    roof = [x - hw - 16, top + 2, x - hw + 26, top - rh, x + hw - 26, top - rh, x + hw + 16, top + 2];
    Pen.shape(roof, { fill: COL.shade2, kind: 'pencil', w: 1.8, seed: s + 3 });
    for (let r = 1; r < 4; r++) {
      const yy = top + 2 - (rh * r) / 4;
      pencil([x - hw - 16 + (42 * r) / 4 + 4, yy, x + hw + 16 - (42 * r) / 4 - 4, yy + 0.5], s + 60 + r, { w: 1, al: 0.5 });
    }
  }
  if (dark) {
    // holes where shingles blew off, and a gutter hanging loose
    [[-50, -22], [34, -34]].forEach(([dx, dy], q) => Pen.fill(Pen.oval(x + dx, top + dy, 9, 5, 8, 70 + q, 0.5), COL.dark, 0.85));
  }
  // windows
  const cols = h.w > 230 ? [-hw + 42, hw - 84] : [-hw + 30, hw - 72],
    rows = h.st === 2 ? [top + 22, top + 96] : [top + 26];
  let k = 0;
  for (const wy of rows)
    for (const cx of cols) {
      const on = h.lit.includes(k) && !G.flick,
        wx = x + cx;
      const weird = dark && k === 0 && G.weird > 0.01;
      drawWindow(wx, wy, 42, 48, on, s + k * 5, {
        shutters: !dark && h.st === 1,
        broken: dark && k === 1,
        inside: weird
          ? () => {
              Pen.glow(wx + 21, wy + 24, 95, 85, 0.45 * G.weird, '190,255,150');
              Pen.fill(rect(wx, wy, 42, 48), 'rgb(196,246,160)', G.weird);
              // somebody in there
              Pen.fill(Pen.oval(wx + 21, wy + 22, 7, 8, 10, 5), COL.dark, G.weird);
              Pen.fill([wx + 8, wy + 48, wx + 12, wy + 33, wx + 30, wy + 33, wx + 34, wy + 48], COL.dark, G.weird);
              const a = -1.2 + Math.sin(G.wave) * 0.5;
              Pen.line([wx + 30, wy + 36, wx + 30 + Math.cos(a) * 13, wy + 36 + Math.sin(a) * 13], { w: 3, col: COL.dark, kind: 'pencil', seed: 9, al: G.weird, still: true });
            }
          : null
      });
      if (dark && k === 3) {
        // boarded up
        [[-4, 8, 46, 22], [-4, 30, 46, 16]].forEach(([a1, b1, a2, b2], q) => {
          const bd = limb([[wx + a1, wy + b1], [wx + a2, wy + b2]], [7, 7]);
          Pen.shape(bd, { fill: COL.shade, kind: 'pencil', w: 1.3, seed: s + 80 + q });
          Pen.dot(wx + a1 + 4, wy + b1 + (b2 - b1) * 0.08, 1.1, COL.pencil, 0.8);
        });
      }
      if (dark && k < 2) pencil([wx + 10 + k * 18, wy + 52, wx + 9 + k * 18, wy + 70 + k * 6], s + 84 + k, { w: 0.9, al: 0.35 }); // rust drips
      k++;
    }
  // door, step
  const dx = h.st === 1 ? -8 : -4,
    door = [x + dx, YH, x + dx, YH - 58, x + dx + 8, YH - 68, x + dx + 28, YH - 68, x + dx + 36, YH - 58, x + dx + 36, YH];
  Pen.shape(door, { fill: COL.dark, fal: dark ? 0.85 : 0.55, kind: 'pencil', w: 1.6, seed: s + 7 });
  Pen.dot(x + dx + 30, YH - 30, 1.6, COL.pencil, 0.9);
  pencil(rect(x + dx - 8, YH - 4, 52, 6), s + 8, { close: true, w: 1.3 });
  if (dark) {
    pencil([x + dx + 4, YH - 4, x + dx + 14, YH + 1, x + dx + 12, YH + 2], s + 13, { w: 0.9 }); // cracked step
    Pen.fill(rect(x - 34, YH - 96, 22, 14), COL.shade);
    pencil(rect(x - 34, YH - 96, 22, 14), s + 9, { close: true, w: 1.1 });
    Pen.k = Pen.k0;
    Hand.write(ctx, '13', x - 23, YH - 85, 13, null, { kind: 'pencil', align: 'center', seed: 4 });
    // a shutter hanging off by one hinge
    pencil([x + 90, top + 94, x + 100, top + 96, x + 90, top + 148, x + 80, top + 146], s + 50, { close: true, w: 1.2 });
  }
  if (h.porch) {
    // a little porch roof on two posts
    const p0 = x + dx - 22,
      p1 = x + dx + 58;
    pencil([p0, YH, p0, YH - 76], s + 120, { w: 1.6 });
    pencil([p1, YH, p1, YH - 76], s + 121, { w: 1.6 });
    Pen.shape([p0 - 10, YH - 74, p0 + 4, YH - 90, p1 - 4, YH - 90, p1 + 10, YH - 74], { fill: COL.shade2, kind: 'pencil', w: 1.6, seed: s + 122 });
    for (let r = 0; r < 4; r++) pencil([p0 + 4 + r * 6, YH - 22, p0 + 4 + r * 6, YH - 4], s + 125 + r, { w: 0.9, al: 0.7 });
    pencil([p0, YH - 24, p0 + 26, YH - 24], s + 130, { w: 1 });
  }
  if (h.garage) {
    const gx = x + hw,
      gw = 92,
      gt = YH - 80;
    Pen.shape(rect(gx, gt, gw, 80), { fill: COL.shade, kind: 'pencil', w: 1.6, seed: s + 140 });
    Pen.shape([gx - 4, gt + 2, gx + 8, gt - 26, gx + gw - 8, gt - 26, gx + gw + 6, gt + 2], { fill: COL.shade2, kind: 'pencil', w: 1.6, seed: s + 141 });
    const d = rect(gx + 12, gt + 18, gw - 24, 62);
    Pen.fill(d, COL.dark, 0.35);
    pencil(d, s + 142, { close: true, w: 1.3 });
    for (let r = 1; r < 4; r++) pencil([gx + 13, gt + 18 + r * 15.5, gx + gw - 13, gt + 18 + r * 15.5], s + 143 + r, { w: 0.9, al: 0.7 });
  }
  c.restore();
  // bushes (dead twigs at number 13)
  [x - hw + 24, x + hw - 24].forEach((bx, q) => {
    if (h.garage && q) return;
    if (dark) {
      for (let t = 0; t < 5; t++) pencil([bx + (t - 2) * 5, YH + 2, bx + (t - 2) * 10, YH - 18 - (t % 2) * 8, bx + (t - 2) * 13 + 4, YH - 24 - (t % 2) * 6], s + 90 + q * 9 + t, { w: 1 });
      return;
    }
    foliage([[bx - 12, YH - 8, 15], [bx + 10, YH - 10, 17], [bx, YH - 20, 15]], s + 200 + q * 100, { w: 2.6, under: YH - 12 });
  });
  if (h.flowers) for (let f = 0; f < 6; f++) {
    const fx = x - 60 + f * 14;
    pencil([fx, YH + 10, fx + 1, YH + 1], s + 100 + f, { w: 1 });
    Pen.dot(fx + 1, YH - 1, 2.6, [COL.dad, COL.gold, COL.toby][f % 3], 0.95);
  }
}

// a picket fence along the front of the lawn; number 13's is missing teeth
function drawFence(x0, x1, seed, broken) {
  const y = YH + 26;
  pencil([x0, y - 10, x1, y - 10.5], seed, { w: 1.2 });
  pencil([x0, y - 22, x1, y - 22.5], seed + 1, { w: 1.2 });
  const r = mulberry(seed);
  for (let px = x0, n = 0; px <= x1; px += 11, n++) {
    const gone = broken && r() < 0.3;
    if (gone) continue;
    const lean = broken && r() < 0.3 ? (r() - 0.5) * 10 : 0;
    const pk = [px - 3, y, px - 3 + lean, y - 28, px + lean, y - 33, px + 3 + lean, y - 28, px + 3, y];
    Pen.shape(pk, { fill: COL.shade, kind: 'pencil', w: 1.1, seed: seed + 10 + n });
  }
}

function drawTree(x, i) {
  const s = 20000 + i * 100,
    dead = Math.abs(x - X13) < 200 && x > X13;
  const sw = dead ? Math.sin(G.windT * 0.5 + i) * 0.6 : Math.sin(G.windT * 0.8 + i * 1.7) * 2.4;
  // trunk that flares at the root and forks
  const trunk = [x - 10, YH + 14, x - 6, YH - 50, x - 16 + sw * 0.4, YH - 96, x - 9 + sw * 0.4, YH - 98, x, YH - 66, x + 8 + sw * 0.4, YH - 104, x + 15 + sw * 0.4, YH - 100, x + 7, YH - 50, x + 12, YH + 14];
  Pen.shape(trunk, { fill: COL.shade2, kind: 'pencil', w: 1.8, seed: s + 1 });
  pencil([x - 3, YH - 20, x - 2, YH - 40], s + 2, { w: 0.9, al: 0.6 });
  pencil([x + 3, YH - 4, x + 4, YH - 14], s + 3, { w: 0.9, al: 0.6 });
  if (dead) {
    // bare, black branches
    const br = (x0, y0, a, L, d, sd) => {
      const x1 = x0 + Math.cos(a) * L + sw * (3 - d),
        y1 = y0 + Math.sin(a) * L;
      pencil([x0, y0, lerp(x0, x1, 0.5) + Math.sin(sd) * 3, lerp(y0, y1, 0.5), x1, y1], sd, { w: Math.max(0.9, 2.6 - d * 0.6) });
      if (d < 3) {
        br(x1, y1, a - 0.45 - (sd % 3) * 0.05, L * 0.66, d + 1, sd * 3 + 1);
        br(x1, y1, a + 0.4 + (sd % 2) * 0.08, L * 0.6, d + 1, sd * 3 + 2);
      }
    };
    br(x - 12, YH - 96, -2.1, 36, 0, s + 7);
    br(x + 12, YH - 102, -1.15, 40, 0, s + 8);
    return;
  }
  foliage(
    [
      [x - 34 + sw, YH - 122, 30],
      [x + 30 + sw, YH - 126, 32],
      [x - 6 + sw * 1.2, YH - 158, 36],
      [x - 8 + sw, YH - 112, 28],
      [x + 18 + sw * 1.2, YH - 98, 22]
    ],
    s + 10,
    { under: YH - 125 }
  );
  // a branch or two showing through the leaves
  pencil([x - 4 + sw * 0.4, YH - 98, x - 14 + sw, YH - 122, x - 22 + sw, YH - 128], s + 80, { w: 1.4, al: 0.8 });
  pencil([x + 10 + sw * 0.4, YH - 102, x + 20 + sw, YH - 118], s + 81, { w: 1.3, al: 0.8 });
}

function drawMailbox(x, seed, flag) {
  pencil([x, -18, x, -58], seed, { w: 2 });
  const box = [x - 14, -58, x - 14, -70, x - 8, -78, x + 8, -78, x + 14, -70, x + 14, -58];
  Pen.shape(box, { fill: COL.shade2, kind: 'pencil', w: 1.8, seed: seed + 1 });
  const a = -Math.PI / 2 - flag * (Math.PI / 2);
  // flag: lying back along the box, or stood up
  const fx = x + 14,
    fy = -62;
  Pen.line([fx, fy, fx + Math.cos(a + Math.PI / 2) * 14, fy + Math.sin(a + Math.PI / 2) * 14], { w: 3, col: COL.dad, seed: seed + 2 });
}

function drawGnome(x) {
  const y = -22,
    f = G.gnomeFlip ? -1 : 1;
  const coat = [x - 9, y, x - 8, y - 16, x + 8, y - 16, x + 9, y];
  Pen.shape(coat, { fill: COL.paper, w: 1.4, seed: 501 });
  // a pale face with two beady eyes, a nose, and a beard
  Pen.shape(Pen.oval(x, y - 22, 6.5, 6, 12, 3), { fill: COL.paper, w: 1.5, seed: 503 });
  Pen.shape([x - 6, y - 20, x + 6, y - 20, x + 1 * f, y - 8], { fill: COL.chalk, w: 1.2, seed: 507 });
  const hat = [x - 8, y - 25, x + 1 - f * 2, y - 46, x + 8, y - 25];
  Pen.shape(hat, { fill: COL.dark, w: 1.4, seed: 504 });
  const ex = G.gnomeFlip ? -2.2 : 2.2;
  ctx.fillStyle = COL.chalk;
  [-2.2, 2.2].forEach(d => {
    ctx.beginPath();
    ctx.arc(x + d + ex * 0.6, y - 23, 1.1, 0, TAU);
    ctx.fill();
  });
  Pen.dot(x + ex * 1.2, y - 21, 1.4, COL.chalk, 0.9);
}

// ---------- Mavis ----------
// Drawn big (about 330 units tall) from smooth curves, then scaled down, so her
// lines stay long and confident like inked cartoon linework.
const PCACHE = new Map();
function P(d) {
  let r = PCACHE.get(d);
  if (r) return r;
  r = [];
  const tk = d.match(/[MLCQZ]|-?\d+(\.\d+)?/g);
  let i = 0,
    x = 0,
    y = 0;
  const n = () => +tk[i++];
  while (i < tk.length) {
    const c = tk[i++];
    if (c === 'M' || c === 'L') r.push((x = n()), (y = n()));
    else if (c === 'C') {
      const a = n(), b = n(), e = n(), g = n(), X = n(), Y = n();
      for (let s = 1; s <= 10; s++) {
        const t = s / 10, u = 1 - t;
        r.push(u * u * u * x + 3 * u * u * t * a + 3 * u * t * t * e + t * t * t * X, u * u * u * y + 3 * u * u * t * b + 3 * u * t * t * g + t * t * t * Y);
      }
      x = X; y = Y;
    } else if (c === 'Q') {
      const a = n(), b = n(), X = n(), Y = n();
      for (let s = 1; s <= 8; s++) {
        const t = s / 8, u = 1 - t;
        r.push(u * u * x + 2 * u * t * a + t * t * X, u * u * y + 2 * u * t * b + t * t * Y);
      }
      x = X; y = Y;
    }
  }
  PCACHE.set(d, r);
  return r;
}
// a tapered limb through joints [[x,y],...] with a width at each joint
function limb(js, ws) {
  const Lf = [], Rt = [];
  for (let i = 0; i < js.length; i++) {
    const a = js[Math.max(0, i - 1)], b = js[Math.min(js.length - 1, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const l = Math.hypot(nx, ny) || 1;
    nx /= l; ny /= l;
    Lf.push(js[i][0] + (nx * ws[i]) / 2, js[i][1] + (ny * ws[i]) / 2);
    Rt.unshift(js[i][0] - (nx * ws[i]) / 2, js[i][1] - (ny * ws[i]) / 2);
  }
  return Lf.concat(Rt);
}
const MS = 0.43; // her scale on the street
// ---------- Mavis, as a diary doodle ----------
// simple cream pen lines on the brown page, filled with the page colour so lines behind her are hidden.
// one solid thing: her big dark bob. every line wobbles and re-draws a few times a second, like a sketch.
const ML = COL.chalk;
function drawMavis(x) {
  const c = ctx,
    walk = G.gait,
    ph = G.phase,
    bob = 122 * (1 - Math.cos(0.3 * Math.sin(ph))) * 0.7 * walk + Math.sin(G.t * 1.5) * 1.2 * (1 - walk);
  const pts = d => (typeof d === 'string' ? P(d) : d);
  // a pen line: one firm stroke, and a faint quick second stroke beside it
  const L = (d, seed, o) => {
    o = Object.assign({ w: 2.7, j: 1, seed, ink: 1, col: ML }, o);
    Pen.line(pts(d), o);
    if (!o.once) Pen.line(pts(d), Object.assign({}, o, { w: o.w * 0.4, j: 2.4, seed: seed + 57, al: 0.4 * (o.al == null ? 1 : o.al) }));
  };
  // a shape: filled with the page, outlined in pen
  const S = (d, seed, o) => {
    const q = pts(d);
    Pen.fill(q, (o && o.fill) || COL.paper);
    L(q, seed, Object.assign({ close: true }, o));
  };
  const dot = (px, py, r, col) => {
    c.fillStyle = col || ML;
    c.beginPath();
    c.arc(px, py, r, 0, TAU);
    c.fill();
  };
  c.save();
  c.translate(x, 4);
  c.scale(MS, MS);
  const k0 = Pen.k;
  Pen.k = k0 * MS;
  c.globalAlpha = 0.2;
  c.fillStyle = COL.dark;
  c.beginPath();
  c.ellipse(-30, 6, 80, 8, 0, 0, TAU);
  c.fill();
  c.globalAlpha = 1;

  // stick legs and oval shoes
  for (let i = 0; i < 2; i++) {
    const s = 300 + i * 20,
      p = ph + i * Math.PI,
      a1 = Math.sin(p) * 0.3 * walk,
      bend = (Math.pow(Math.max(0, Math.cos(p - 0.35)), 1.6) * 0.45 + 0.03) * walk,
      hx = (i ? 1 : -1) * (3 + 5 * (1 - walk)) + 10,
      hy = -128 + bob,
      kx = hx + Math.sin(a1) * 61,
      ky = hy + Math.cos(a1) * 61,
      a2 = a1 - bend,
      fx = kx + Math.sin(a2) * 58,
      fy = ky + Math.cos(a2) * 58;
    S(limb([[hx, hy], [kx, ky], [fx, fy]], [10, 9, 9]), s);
    L([fx - 5, fy - 10, fx + 5, fy - 10], s + 1, { w: 2.2, once: true }); // sock top
    c.save();
    c.translate(fx, fy);
    c.rotate(-a2 * 0.6);
    S(Pen.oval(8, -2, 15, 7.5, 16, s + 3, 0.05), s + 2);
    c.restore();
  }

  c.translate(0, bob);
  c.translate(10, -128);
  c.rotate(Math.sin(ph) * 0.012 * walk + Math.sin(G.t * 0.9) * 0.006);
  c.translate(-10, 128);
  // back arm, hanging behind her
  const swing = Math.sin(ph + Math.PI) * 0.18 * walk;
  c.save();
  c.translate(-2, -244);
  c.rotate(swing);
  S(limb([[0, 0], [-3, 30], [-2, 52]], [9, 8, 8]), 330);
  S(Pen.oval(-2, 58, 7, 8, 12, 5, 0.1), 331);
  c.restore();
  // pleated skirt
  c.save();
  c.translate(12, -186);
  c.rotate(Math.sin(ph + 0.7) * 0.025 * walk + Math.sin(G.windT * 1.3) * 0.012);
  c.translate(-12, 186);
  S('M-8 -186 L32 -186 L42 -128 L-18 -128 Z', 340);
  [-3, 7, 17, 27].forEach((px, q) => L([px + 1, -184, px - 3 + q * 2.5, -130], 341 + q, { w: 2, al: 0.8, once: true }));
  c.restore();
  // a plain knit jumper
  S('M-6 -250 C4 -253 22 -253 32 -250 C34 -230 34 -205 33 -186 L-7 -186 C-8 -205 -8 -230 -6 -250 Z', 350);
  L('M-7 -194 L33 -194', 351, { w: 2, once: true });
  for (let q = 0; q < 7; q++) L([-3 + q * 6, -193, -3.5 + q * 6, -187.5], 352 + q, { w: 1.6, al: 0.75, once: true });
  L('M5 -251 C8 -246 14 -246 18 -251', 360, { w: 2.2 }); // round neck
  // her books, held against her chest
  c.save();
  c.translate(24, -214);
  c.rotate(-0.1);
  S(rect(-16, 2, 40, 13), 361);
  S(rect(-13, -12, 36, 14), 362);
  L([-10, -5, 20, -5], 363, { w: 1.6, al: 0.7, once: true });
  c.restore();
  // front arm round the books and one big hand
  S(limb([[28, -245], [36, -216], [48, -222]], [10, 9, 9]), 370);
  S('M42 -230 C49 -236 60 -233 61 -224 C62 -216 55 -211 47 -213 C43 -215 41 -223 42 -230 Z', 371);
  L('M51 -232 C55 -230 57 -227 57 -223', 372, { w: 1.8, once: true });
  L('M47 -233 C52 -229 54 -225 53 -220', 373, { w: 1.8, once: true });
  // neck
  S('M8 -264 L8 -250 L18 -250 L18 -264 Z', 375);

  // the head: a big round doodle head, turned to the right
  c.translate(14, -262);
  c.rotate(Math.sin(ph - 0.6) * 0.03 * walk + Math.sin(G.t * 0.55) * 0.02 * (1 - walk) + G.look * 0.006);
  c.translate(-14, 262 + Math.sin(ph * 2 - 0.9) * 1.5 * walk);
  const hb = -Math.cos(ph * 2 - 1.3) * 2 * walk + Math.sin(G.windT * 1.7) * 0.8;
  const head = Pen.oval(14, -306, 44, 45, 28, 11, 0.02);
  S(head, 380);
  // the nose: a loop sticking out of the front of her face
  S('M53 -298 C64 -301 69 -293 66 -286 C63 -280 56 -280 52 -284 C50 -288 50 -294 53 -298 Z', 381);
  Pen.fill(P('M48 -297 C52 -298 54 -296 54 -292 C54 -288 52 -285 48 -285 Z'), COL.paper); // join it to the face
  // big dark bob, parted in the middle, flaring out at her jaw; one short lock on the far side
  c.save();
  c.translate(-hb * 0.4, hb * 0.5);
  const hair = 'M57 -322 C52 -350 28 -362 2 -358 C-24 -354 -42 -336 -46 -312 C-49 -292 -53 -275 -58 -262 C-50 -255 -37 -255 -27 -259 C-19 -268 -13 -282 -11 -298 C-8 -312 -1 -321 9 -325 C18 -328 28 -325 34 -320 C40 -326 49 -326 57 -322 Z';
  S(hair, 382, { fill: COL.dark });
  S('M52 -338 C61 -331 65 -318 64 -306 C62 -302 58 -303 57 -306 C57 -313 56 -320 53 -326 Z', 383, { fill: COL.dark });
  L('M26 -358 C29 -348 32 -336 34 -322', 384, { w: 2, al: 0.9, once: true }); // the parting
  L('M8 -350 C-6 -344 -18 -330 -26 -310', 385, { w: 1.5, al: 0.55, once: true });
  L('M-4 -340 C-16 -330 -24 -310 -30 -288', 386, { w: 1.5, al: 0.55, once: true });
  // a little frizz
  [[-30, -346, -35, -351], [-44, -322, -50, -324], [-50, -292, -56, -292], [-58, -266, -64, -264], [-12, -358, -14, -364], [58, -336, 63, -339], [-40, -336, -46, -340], [-47, -306, -53, -307], [-54, -278, -60, -277], [12, -360, 12, -366], [36, -356, 39, -361], [64, -318, 69, -319]].forEach(([a, b, c2, d], q) => L([a, b, (a + c2) / 2 + 1.5, (b + d) / 2 - 1, c2, d], 387 + q, { w: 1.6, al: 0.8, once: true }));
  c.restore();
  // round glasses with dot eyes behind them; heavy, unimpressed lids
  const blink = G.blink > 0 && !G.surprised;
  [[30, -302], [47, -302]].forEach(([ex, ey], q) => {
    const lx = ex + G.look * 0.6;
    if (blink) L([ex - 5, ey, ex + 5, ey], 395 + q, { w: 2.4, once: true });
    else if (G.surprised) dot(lx, ey - 1, 3.4);
    else {
      // half a dot under a lid line
      c.fillStyle = ML;
      c.beginPath();
      c.arc(lx, ey - 1, 3.2, 0, Math.PI);
      c.fill();
      L([ex - 6, ey - 1.5, ex + 6, ey - 1.8], 397 + q, { w: 2.4, once: true });
    }
    L(Pen.oval(ex, ey, 9.5, 9.5, 20, 21 + q, 0.04), 400 + q, { w: 2.2, close: true });
  });
  L('M39.5 -304 C40.5 -306 42 -306 37.5 -304', 403, { w: 1.8, once: true });
  L('M39.5 -305 L37.5 -305', 404, { w: 1.8, once: true }); // bridge
  L('M20.5 -304 L-8 -300', 405, { w: 1.8, once: true }); // arm back into her hair
  // a short, flat mouth (a small o when she's startled)
  if (G.surprised) L(Pen.oval(37, -276, 3.2, 4, 12, 9, 0.05), 406, { w: 2.2, close: true });
  else L('M29 -276 C33 -278 39 -278.3 44 -277', 406, { w: 2.8, once: true });
  Pen.k = k0;
  c.restore();
}

// ---------- scribbled notes: circles, arrows, words ----------
function drawNotes() {
  for (const n of G.notes) {
    const p = clamp((G.t - n.t0) / 0.45, 0, 1),
      col = n.col || COL.gold;
    if (n.kind === 'circle') {
      const pts = Pen.arc(n.x, n.y, n.rx, n.ry, -0.4, TAU + 0.35, 26);
      Pen.line(pts, { w: 2.4, col, seed: n.seed, p, j: 1.4 });
    } else if (n.kind === 'arrow') {
      const mx = (n.x1 + n.x2) / 2,
        my = Math.min(n.y1, n.y2) - 18,
        pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10,
          u = 1 - t;
        pts.push(u * u * n.x1 + 2 * u * t * mx + t * t * n.x2, u * u * n.y1 + 2 * u * t * my + t * t * n.y2);
      }
      Pen.line(pts, { w: 2.2, col, seed: n.seed, p });
      if (p >= 1) {
        const a = Math.atan2(n.y2 - my, n.x2 - mx);
        Pen.line([n.x2 - Math.cos(a - 0.5) * 8, n.y2 - Math.sin(a - 0.5) * 8, n.x2, n.y2, n.x2 - Math.cos(a + 0.5) * 8, n.y2 - Math.sin(a + 0.5) * 8], { w: 2.2, col, seed: n.seed + 1 });
      }
    } else if (n.kind === 'text') {
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.rotate(n.rot || -0.06);
      Hand.write(ctx, n.str, 0, 0, n.sz || 15, Math.floor((G.t - n.t0) * 30), { col, seed: n.seed });
      ctx.restore();
    }
  }
}
const note = n => (G.notes.push(Object.assign({ t0: G.t, seed: 800 + G.notes.length * 7 }, n)), sleep(480));

// ---------- one frame ----------
function draw() {
  const c = ctx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(paper, 0, 0);
  Pen.boil = Math.floor(G.t * 5);
  Pen.inkAll = true; // the street is drawn with the same pen as Mavis
  const sx = G.shake > 0 ? Math.sin(G.t * 90) * G.shake * 5 : 0;
  const left = G.cam - W / K / 2;
  const world = par => {
    c.setTransform(DPR * K, 0, 0, DPR * K, (-left * par * K + sx) * DPR, GY * DPR);
    Pen.k = Pen.k0 = DPR * K;
  };
  const vis = (x, half, par = 1) => x + half > left * par && x - half < left * par + W / K;

  // low sun, far off
  world(0.12);
  const sunX = W / K * 0.72 + left * 0.12 + 40;
  Pen.glow(sunX, -265, 150, 150, 0.15 + 0.025 * Math.sin(G.t * 0.6), COL.warm);
  // two birds, a long way off
  for (let b = 0; b < 2; b++) {
    const bx = sunX - 190 + ((G.t * (7 + b * 3) + b * 150) % 420),
      by = -215 + b * 26 + Math.sin(G.t * 0.7 + b) * 5,
      fl = Math.sin(G.t * 7 + b * 2) * 4;
    pencil([bx - 7, by - fl, bx, by, bx + 7, by - fl], 45 + b, { w: 1.2, al: 0.8 });
  }
  pencil(Pen.oval(sunX, -265, 34, 34, 18, 4, 0.04), 41, { close: true, w: 1.6 });
  Pen.hatch(Pen.oval(sunX, -265, 34, 34, 18, 4, 0.04), { gap: 6, slant: 0.5, w: 1, col: COL.gold, seed: 42, al: 0.45 });
  // far rooftops and trees, faint
  world(0.45);
  Pen.fade = 0.3;
  for (let i = 0; i < 12; i++) {
    const x = i * 150 - 40,
      r = mulberry(77 + i),
      w = 60 + r() * 30,
      h = 30 + r() * 18;
    if (!vis(x, 100, 0.45)) continue;
    if (i % 3 === 2) pencil(Pen.oval(x, YH - 26, 26, 24, 12, 60 + i, 0.2), 4000 + i, { close: true });
    else pencil([x - w / 2, YH, x - w / 2, YH - h, x, YH - h - 22, x + w / 2, YH - h, x + w / 2, YH], 4000 + i);
  }
  Pen.fade = 1;

  world(1);
  // poles and wires
  POLES.forEach((x, i) => {
    if (i < POLES.length - 1 && vis((x + POLES[i + 1]) / 2, 380)) {
      const b = POLES[i + 1];
      for (let k = 0; k < 2; k++) {
        const pts = [];
        for (let q = 0; q <= 12; q++) {
          const t = q / 12;
          pts.push(lerp(x, b, t) + (k ? 16 : -16), -252 + Math.sin(t * Math.PI) * (20 + k * 4 + Math.sin(G.windT * 0.9 + i + k) * 2.2));
        }
        pencil(pts, 5100 + i * 3 + k, { w: 0.9, al: 0.7 });
      }
    }
    if (!vis(x, 30)) return;
    pencil([x - 3, YH + 12, x - 2, -262], 5000 + i * 3, { w: 1.6 });
    pencil([x + 3, YH + 12, x + 2, -262], 5001 + i * 3, { w: 1.6 });
    pencil([x - 20, -252, x + 20, -253], 5002 + i * 3, { w: 2 });
  });
  HOUSES.forEach((h, i) => vis(h.x, 160) && drawHouse(h, i));
  TREES.forEach((x, i) => vis(x, 80) && drawTree(x, i));
  HOUSES.forEach((h, i) => {
    if (!(h.fence || h.n13) || !vis(h.x, 160)) return;
    if (h.n13) (drawFence(h.x - 140, h.x - 24, 8100, true), drawFence(h.x + 48, h.x + 140, 8200, true));
    else (drawFence(h.x - h.w / 2 - 10, h.x - 22, 8300 + i, false), drawFence(h.x + 46, h.x + h.w / 2 + 10, 8400 + i, false));
  });
  // lawn line, grass
  pencil([left - 20, YH, left + W / K + 20, YH + 0.5], 6000, { w: 1.2, al: 0.8, still: true });
  for (const [tx, ty, n, sd] of TUFTS) {
    if (!vis(tx, 6)) continue;
    const dead = Math.abs(tx - X13) < 150;
    if (dead && sd % 3) continue;
    for (let k = 0; k < n; k++) Pen.line([tx + k * 2.4, ty, tx + k * 2.4 + (k - 1) * 0.8 + Math.sin(G.windT * 1.9 + tx * 0.06) * 1.4, ty - 5 - (k % 2) * 2], { w: 1.1, col: COL.pencil, seed: sd + k, al: dead ? 0.3 : 0.55, still: true });
  }
  HOUSES.forEach((h, i) => !h.n13 && vis(h.x - 150, 20) && drawMailbox(h.x - 150, 7000 + i * 5, 0));
  if (vis(X13, 200)) {
    drawMailbox(HOT.mailbox[0], 7100, G.flagUp);
    drawGnome(HOT.gnome[0]);
  }
  // sidewalk, curb, road
  const L = left - 20,
    R = left + W / K + 20;
  Pen.fill([L, YS, R, YS, R, YC, L, YC], COL.shade, 0.55);
  pencil([L, YS, R, YS + 0.4], 6100, { w: 1.4, al: 0.8, still: true });
  for (let x = Math.floor(L / 130) * 130; x < R; x += 130) pencil([x + 8, YS + 2, x, YC - 1], 6200 + Math.round(x / 130), { w: 1.2, al: 0.8 });
  Pen.fill([L, YC, R, YC, R, YC + 600, L, YC + 600], COL.road);
  chalk([L, YC, R, YC + 0.5], 6101, { w: 3.2, still: true });
  pencil([L, YC + 7, R, YC + 7.4], 6102, { w: 1, al: 0.6, still: true });

  drawMavis(G.mx);
  const span = W / K + 60;
  for (const l of LEAVES) {
    const lx = left - 30 + ((((l.x - G.windT * l.sp - left) % span) + span) % span),
      ly = l.y + Math.sin(G.windT * l.w + l.ph) * 16 + Math.sin(G.windT * 0.31 + l.ph) * 22,
      a = G.windT * l.rot + l.ph;
    Pen.line([lx - Math.cos(a) * 3.2, ly - Math.sin(a) * 2.2, lx + Math.cos(a) * 3.2, ly + Math.sin(a) * 2.2], { w: 2.2, col: l.col, seed: l.seed, al: 0.9 });
  }
  drawNotes();
  // things you can look at
  if (G.mode === 'investigate' && !G.busy)
    for (const id in HOT) {
      if (G.found[id]) continue;
      const [x, y, r] = HOT[id],
        pulse = 0.55 + 0.35 * Math.sin(G.t * 4);
      const pts = Pen.arc(x, y, r, r, 0, TAU, 20);
      for (let i = 0; i < 20; i += 2) Pen.line([pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3]], { w: 3, col: COL.gold, seed: 900 + i, al: pulse + 0.1 });
    }

  Pen.inkAll = false;
  // ---------- writing, straight on the page ----------
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  Pen.k = DPR;
  const m = Math.max(24, W * 0.09);
  if (G.text) {
    const top = tall ? GY + YC * K + TSZ * 1.5 : GY + YC * K + TSZ * 1.15;
    let n = G.text.n;
    G.text.rows.forEach((row, i) => {
      if (n <= 0) return;
      Hand.write(c, row, m, top + i * TSZ * 1.05, TSZ, n, { seed: 50 + i });
      n -= Hand.len(row) + 1;
    });
    if (G.text.done) Hand.write(c, '>', W - m, H - TSZ * 0.6, TSZ * 0.8, null, { col: COL.gold, align: 'right', al: 0.5 + 0.4 * Math.sin(G.t * 5) });
  }
  if (G.hint) Hand.write(c, G.hint, W / 2, H - TSZ * 0.7, TSZ * 0.8, null, { col: COL.gold, align: 'center', seed: 3 });
  if (G.mode === 'title' || G.mode === 'end') {
    // written in the space under the street, where the diary text goes, so the picture stays clear
    const band = H - (GY + YC * K),
      big = clamp(Math.min(W * 0.15, band * 0.42), 30, 110),
      ty = GY + YC * K + band * 0.38;
    Hand.write(c, G.mode === 'title' ? "mavis's diary" : 'to be continued…', W / 2, ty, big, null, { align: 'center', seed: 1 });
    Hand.write(c, G.mode === 'title' ? 'chapter 1: the lawn that never grows' : 'clues found: 4 of 4', W / 2, ty + big * 0.5, big * 0.34, null, { align: 'center', kind: 'pencil', seed: 2 });
    Hand.write(c, G.mode === 'title' ? 'tap to open' : 'tap to read it again', W / 2, ty + big * 1.0, big * 0.38, null, { align: 'center', col: COL.gold, seed: 3, al: 0.6 + 0.4 * Math.sin(G.t * 3) });
  }
}

let last = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0);
  last = ts;
  G.t += dt;
  if (G.walking) {
    // an unhurried walk: eases up to speed, slows into her last few steps
    G.v = approach(G.v, G.target - G.mx < 45 ? 22 : 50, dt * 50);
    G.mx = Math.min(G.target, G.mx + G.v * dt);
    const p0 = G.phase;
    G.phase += G.v * dt * 0.095; // matched to her stride so her feet don't slide
    if (Math.floor(p0 / Math.PI) !== Math.floor(G.phase / Math.PI)) footstep();
    if (G.mx >= G.target) {
      G.walking = false;
      G.v = 0;
      G.onArrive && G.onArrive();
    }
  }
  G.gait = approach(G.gait, G.walking ? 1 : 0, dt * 2.4);
  G.wind = approach(G.wind, G.windTo, dt * 0.9);
  G.windT += dt * G.wind;
  G.lookT -= dt;
  if (G.lookT < 0) {
    G.lookT = 1.4 + Math.random() * 3;
    G.lookTo = G.camTo != null ? [2.6, 2.6, 0.5][Math.floor(Math.random() * 3)] : [-2.4, 0, 0, 2.4][Math.floor(Math.random() * 4)];
  }
  G.look = approach(G.look, G.lookTo, dt * 18);
  if (ambGain) ambGain.gain.value = voiceOn && G.mode !== 'title' ? 0.008 + 0.03 * G.wind * (0.6 + 0.4 * Math.sin(G.t * 0.5)) : 0;
  const want = G.camTo != null ? G.camTo : G.mx + (W / K) * 0.16;
  G.cam += (want - G.cam) * Math.min(1, dt * (G.camTo != null ? 1.6 : 3.2));
  G.weird = approach(G.weird, G.weirdTo, dt * (G.weirdTo ? 1.2 : 12));
  G.wave += dt * 14;
  G.shake = Math.max(0, G.shake - dt * 2.4);
  G.blink -= dt;
  if (G.blink < -3.4) G.blink = 0.13;
  draw();
  requestAnimationFrame(frame);
}

// ---------- sound and voice ----------
let voiceOn = true,
  actx = null;
function audio() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  return actx;
}
function tone(freq, dur, type = 'sine', vol = 0.2, slide = 0) {
  if (!voiceOn) return;
  try {
    const a = audio(),
      o = a.createOscillator(),
      g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, a.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, a.currentTime + dur);
    g.gain.setValueAtTime(vol, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
    o.connect(g).connect(a.destination);
    o.start();
    o.stop(a.currentTime + dur);
  } catch (e) {}
}
const footstep = () => tone(84 + Math.random() * 24, 0.07, 'triangle', 0.06, 0.55);
// a low breeze under everything, and the odd cricket
let ambGain = null;
function startAmbience() {
  if (ambGain) return;
  try {
    const a = audio(),
      buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate),
      d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource(),
      lp = a.createBiquadFilter();
    src.buffer = buf;
    src.loop = true;
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    ambGain = a.createGain();
    ambGain.gain.value = 0;
    src.connect(lp).connect(ambGain).connect(a.destination);
    src.start();
    setInterval(() => {
      if (G.mode === 'title' || G.wind < 0.5 || Math.random() < 0.4) return;
      for (let i = 0; i < 3; i++) setTimeout(() => tone(4100 + Math.random() * 200, 0.035, 'sine', 0.012), i * 70);
    }, 2300);
  } catch (e) {}
}
const knock = () => tone(110, 0.18, 'triangle', 0.5, 0.5);
const thunk = () => tone(220, 0.25, 'square', 0.12, 0.4);
const hum = () => (tone(58, 2, 'sawtooth', 0.05, 1.03), tone(87, 2, 'sine', 0.06, 0.97));
const ding = () => (tone(880, 0.3, 'sine', 0.08), setTimeout(() => tone(1320, 0.4, 'sine', 0.06), 90));
let voice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
  voice = vs.find(v => /female|samantha|zira|jenny|aria|serena|karen|moira|tessa/i.test(v.name)) || vs[0] || null;
}
if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}
function speak(text) {
  if (!voiceOn || !('speechSynthesis' in window)) return Promise.resolve();
  return new Promise(res => {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/…/g, '...'));
    if (voice) u.voice = voice;
    u.rate = 1.02;
    u.pitch = 0.85;
    let done = false;
    const fin = () => done || ((done = true), res());
    u.onend = u.onerror = fin;
    setTimeout(fin, text.length * 75 + 1800);
    speechSynthesis.speak(u);
  });
}
const vb = document.getElementById('voice');
vb.onclick = e => {
  e.stopPropagation();
  voiceOn = !voiceOn;
  if (!voiceOn && 'speechSynthesis' in window) speechSynthesis.cancel();
  vb.textContent = voiceOn ? 'sound: on' : 'sound: off';
};

// ---------- her diary, written across the bottom of the page ----------
let skip = null;
async function say(str) {
  str = str.toLowerCase();
  const rows = Hand.wrap(ctx, str, TSZ, W - Math.max(24, W * 0.09) * 2);
  const total = rows.reduce((a, r) => a + Hand.len(r) + 1, 0);
  const T = (G.text = { rows, n: 0, total, done: false });
  const spoken = speak(str);
  let fast = false,
    next = false;
  skip = () => (T.done ? (next = true) : (fast = true));
  while (T.n < total && !fast) {
    T.n += 1;
    await sleep(26);
  }
  T.n = total;
  T.done = true;
  await Promise.race([
    Promise.all([spoken, sleep(voiceOn ? 300 : 800 + str.length * 18)]),
    new Promise(r => {
      const iv = setInterval(() => next && (clearInterval(iv), r()), 40);
    })
  ]);
  if (next && 'speechSynthesis' in window) speechSynthesis.cancel();
  skip = null;
}

const CLUES = {
  mailbox: async () => {
    thunk();
    await note({ kind: 'circle', x: HOT.mailbox[0], y: -66, rx: 24, ry: 22 });
    await say("The flag's up. There's a letter inside. Addressed to me. In my handwriting.");
    note({ kind: 'text', str: 'postmarked TOMORROW', x: HOT.mailbox[0] - 40, y: -104 });
    await say("Postmarked tomorrow. I don't even own stamps.");
  },
  window: async () => {
    await note({ kind: 'circle', x: HOT.window[0], y: HOT.window[1], rx: 32, ry: 34 });
    await say("The curtains are shut now. There's a handprint on the glass.");
    note({ kind: 'text', str: 'from the INSIDE', x: HOT.window[0] - 20, y: HOT.window[1] - 44, rot: 0.05 });
    await say('On the inside. About my size.');
  },
  door: async () => {
    await note({ kind: 'circle', x: HOT.door[0], y: HOT.door[1], rx: 28, ry: 42 });
    await say('I knocked. Twice. Very politely, for the record.');
    knock();
    await sleep(240);
    knock();
    await sleep(700);
    for (let i = 0; i < 3; i++) (knock(), (G.shake = 0.3), await sleep(260));
    note({ kind: 'text', str: 'knock knock knock', x: HOT.door[0] + 26, y: HOT.door[1] - 30, col: COL.chalk, rot: 0.08 });
    await say('Something knocked back. Then my library card slid out under the door. I lost it in sixth grade.');
  },
  gnome: async () => {
    await note({ kind: 'circle', x: HOT.gnome[0], y: -40, rx: 20, ry: 30 });
    await say('This gnome was facing the street when I got here.');
    note({ kind: 'arrow', x1: HOT.gnome[0] + 44, y1: -90, x2: HOT.gnome[0] + 10, y2: -66 });
    note({ kind: 'text', str: 'moved!!', x: HOT.gnome[0] + 24, y: -96, rot: 0.08 });
    await say("Now it's facing me. Cool. Cool cool cool.");
  }
};
async function look(id) {
  G.busy = true;
  G.found[id] = true;
  G.hint = '';
  G.notes = [];
  await CLUES[id]();
  ding();
  G.busy = false;
  G.text = null;
  const n = Object.keys(G.found).length;
  if (n === 4) return finale();
  G.hint = `tap the circles (${n}/4)`;
}
async function finale() {
  G.mode = 'story';
  G.notes = [];
  G.surprised = false;
  await say('A letter from tomorrow. A gnome with opinions. A handprint my size.');
  await say('I should go home. I should definitely go home.');
  G.windTo = 0;
  G.weirdTo = 1;
  hum();
  G.surprised = true;
  await say("…I'm coming back tomorrow.");
  G.text = null;
  await sleep(600);
  G.mode = 'end';
}
async function story() {
  G.mode = 'story';
  await sleep(300);
  const arrive = new Promise(r => (G.onArrive = r));
  G.target = STOP;
  G.walking = true;
  await say('Dear Diary. Day 41 of being the only person on Maple Court who reads for fun.');
  await say("I walk home the long way. Trees never ask what I'm reading.");
  await say('Mrs. Dobbs is watering her plastic flowers again. Commitment. I respect it.');
  await arrive;
  G.camTo = tall ? X13 - 32 : CAM13; // on a narrow phone, keep both Mavis and the gnome in view
  await say("And then there's number 13.");
  await note({ kind: 'circle', x: X13, y: YH + 22, rx: 140, ry: 16 });
  await say("Nobody has lived here since before I was born. The grass isn't dead. It just… never grows.");
  G.notes = [];
  // the strange thing: the breeze drops first
  G.windTo = 0;
  await sleep(900);
  hum();
  for (let i = 0; i < 6; i++) ((G.flick = i % 2 === 0), await sleep(90 + Math.random() * 90));
  G.flick = true;
  await sleep(350);
  G.weirdTo = 1;
  await sleep(1100);
  G.surprised = true;
  note({ kind: 'text', str: '?!', x: HOT.window[0] + 34, y: HOT.window[1] - 30, sz: 30, rot: 0.15 });
  await say('The window just waved at me.');
  await say('Correction. Something IN the window just waved at me.');
  G.weirdTo = 0;
  G.flick = false;
  G.shake = 1;
  G.windTo = 1;
  await sleep(400);
  thunk();
  for (let i = 0; i <= 8; i++) ((G.flagUp = i / 8), await sleep(16));
  G.gnomeFlip = true;
  G.notes = [];
  G.surprised = false;
  await say("A normal person would keep walking. Good thing nobody's ever accused me of that.");
  G.text = null;
  G.mode = 'investigate';
  G.hint = 'tap the circles (0/4)';
}
function reset() {
  Object.assign(G, { mx: 420, target: 420, v: 0, gait: 0, wind: 1, windTo: 1, windT: G.windT || 0, look: 0, lookTo: 0, lookT: 1, walking: false, phase: 0, camTo: null, text: null, notes: [], flick: false, weird: 0, weirdTo: 0, flagUp: 0, gnomeFlip: false, surprised: false, shake: 0, found: {}, busy: false, hint: '' });
  G.cam = G.mx + (W / K) * 0.16;
}

cvs.addEventListener('pointerdown', e => {
  if (G.mode === 'title' || G.mode === 'end') {
    if (voiceOn) audio().resume();
    startAmbience();
    reset();
    return story();
  }
  if (G.mode === 'investigate' && !G.busy) {
    const wx = e.clientX / K + G.cam - W / K / 2,
      wy = (e.clientY - GY) / K;
    let best = null,
      bd = 1e9;
    for (const id in HOT) {
      if (G.found[id]) continue;
      const d = Math.hypot(wx - HOT[id][0], wy - HOT[id][1]) - HOT[id][2];
      if (d < bd) ((bd = d), (best = id));
    }
    if (best && bd < 14) return look(best);
  }
  skip && skip();
});

resize();
reset();
(document.fonts && document.fonts.load ? document.fonts.load('20px "Nanum Pen Script"').catch(() => {}) : Promise.resolve()).then(() => {
  Hand.wc.clear();
  requestAnimationFrame(frame);
});

'use strict';
// Mavis's Diary, chapter 1. Drawn with the chalk tools in chalk.js.
// CHALK (thick, bright) for Mavis and things she touches. PENCIL (thin, quiet) for the street.

const cvs = document.getElementById('game'),
  ctx = cvs.getContext('2d');
Pen.c = ctx;
Pen.pen = true; // every line a clean pen stroke
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- the street, in drawing units. ground level is y = 0, up is negative ----------
const YH = -52, // where trees stand on the lawn
  HB = -96, // the houses sit further back, behind a deeper lawn...
  HS = 1.3, // ...and are drawn bigger
  YS = -10, // top edge of the sidewalk
  YC = 16; // curb
const X13 = 1720,
  STOP = X13 - 125,
  CAM13 = X13 - 15;
const HOUSES = [
  { x: X13 - 1840, lit: [0, 3], roof: 0 },
  { x: X13 - 1380, lit: [1, 2, 3], roof: 1 },
  { x: X13 - 920, lit: [0], roof: 0, flowers: true },
  { x: X13 - 460, lit: [1, 2], roof: 1 },
  { x: X13, lit: [], roof: 0, n13: true },
  { x: X13 + 460, lit: [0, 2], roof: 1 }
];
const TREES = [X13 - 1610, X13 - 690, X13 - 230, X13 + 230];
// a point drawn on a house (house units) to where it lands on the street
const onHouse = (hx, lx, ly) => [hx + (lx - hx) * HS, HB + (ly - YH) * HS];
const POLES = [70, 790, 1510, 2230];
const HOT = {
  mailbox: [X13 - 85, -66, 26],
  window: [...onHouse(X13, X13 - 64, YH - 126), 40],
  door: [...onHouse(X13, X13 + 14, YH - 36), 44],
  gnome: [X13 + 96, -30, 24]
};
const TUFTS = [];
{
  const r = mulberry(31);
  for (let x = -200; x < 2500; x += 9 + r() * 22) TUFTS.push([x, HB + 8 + r() * (YS - HB - 12), r() < 0.5 ? 2 : 3, Math.floor(r() * 1e5)]);
}

const LEAVES = [];
{
  const r = mulberry(88);
  for (let i = 0; i < 11; i++) LEAVES.push({ x: r() * 2000, y: -210 + r() * 205, sp: 16 + r() * 26, w: 0.9 + r() * 1.4, rot: 1.5 + r() * 3, ph: r() * 9, seed: 950 + i, col: [COL.toby, COL.gold, COL.toby, COL.green][i % 4] });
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
  GY = Math.round(H * (tall ? 0.71 : 0.79));
  K = clamp(Math.min(W / 300, GY / 455), 0.7, 2.8); // room for the whole house above the ground
  TSZ = clamp(Math.round(Math.min(W * 0.075, H * 0.06)), 22, 40);
  paper = makePaper(W, H, DPR);
  Hand.wc.clear();
}
addEventListener('resize', resize);

// ---------- small drawing helpers ----------
const rect = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
const pencil = (pts, seed, o) => Pen.line(pts, Object.assign({ kind: 'pencil', w: 1.3, seed }, o));
const chalk = (pts, seed, o) => Pen.line(pts, Object.assign({ w: 2.6, seed }, o));

function drawHouse(h, i) {
  const c = ctx, k0 = Pen.k, kk0 = Pen.k0;
  c.save();
  c.translate(h.x, HB);
  c.scale(HS, HS);
  c.translate(-h.x, -YH);
  Pen.k = k0 * HS;
  Pen.k0 = kk0 * HS;
  houseBody(h, i);
  Pen.k = k0;
  Pen.k0 = kk0;
  c.restore();
}
function houseBody(h, i) {
  const x = h.x,
    s = 1000 * (i + 1),
    top = YH - 172,
    dark = h.n13;
  // chimney, wall, roof
  Pen.shape(rect(x + 62, top - 78, 22, 50), { fill: COL.shade, kind: 'pencil', w: 1.3, seed: s + 1 });
  Pen.shape(rect(x - 128, top, 256, 172), { fill: dark ? COL.shade2 : COL.shade, kind: 'pencil', w: 1.5, seed: s + 2 });
  const roof = [x - 146, top + 2, x, top - 86, x + 146, top + 2];
  Pen.shape(roof, { fill: COL.shade2, kind: 'pencil', w: 1.6, seed: s + 3 });
  if (h.roof || dark) Pen.hatch(roof, { gap: 7, slant: 0.7, w: 1, kind: 'pencil', seed: s + 40, al: 0.45 });
  else for (let r = 0; r < 3; r++) pencil([x - 100 + r * 30, top - 14 - r * 22, x + 100 - r * 30, top - 15 - r * 22], s + 60 + r, { al: 0.5, w: 1 });
  // a few boards
  pencil([x - 122, top + 60, x - 70, top + 61], s + 5, { al: 0.45, w: 1 });
  pencil([x + 60, top + 118, x + 122, top + 117], s + 6, { al: 0.45, w: 1 });
  // windows
  [
    [x - 86, top + 22],
    [x + 44, top + 22],
    [x - 86, top + 96],
    [x + 44, top + 96]
  ].forEach(([wx, wy], k) => {
    const on = h.lit.includes(k) && !G.flick,
      r = rect(wx, wy, 42, 48);
    const weird = dark && k === 0 && G.weird > 0.01;
    if (on) {
      Pen.glow(wx + 21, wy + 24, 70, 62, 0.19 + 0.04 * Math.sin(G.t * 1.1 + s + k * 2), COL.warm);
      Pen.hatch(r, { gap: 6, slant: 0.5, w: 1.1, col: COL.gold, seed: s + 70 + k * 5, al: 0.5 });
    } else Pen.fill(r, COL.dark, 0.55);
    if (weird) {
      Pen.glow(wx + 21, wy + 24, 95, 85, 0.45 * G.weird, '190,255,150');
      // somebody in there
      // somebody in there, drawn in the same white line
      Pen.line(Pen.oval(wx + 21, wy + 22, 7, 8, 10, 5), { close: true, w: 1.6, col: COL.chalk, kind: 'pencil', seed: 7, al: G.weird });
      Pen.line([wx + 8, wy + 48, wx + 12, wy + 33, wx + 30, wy + 33, wx + 34, wy + 48], { w: 1.6, col: COL.chalk, kind: 'pencil', seed: 8, al: G.weird });
      const a = -1.2 + Math.sin(G.wave) * 0.5;
      Pen.line([wx + 30, wy + 36, wx + 30 + Math.cos(a) * 13, wy + 36 + Math.sin(a) * 13], { w: 1.8, col: COL.chalk, kind: 'pencil', seed: 9, al: G.weird, still: true });
    }
    pencil(r, s + 10 + k, { close: true, w: 1.4 });
    pencil([wx + 21, wy, wx + 21, wy + 48], s + 20 + k, { w: 1 });
    pencil([wx, wy + 24, wx + 42, wy + 24], s + 30 + k, { w: 1 });
    pencil([wx - 4, wy + 51, wx + 46, wy + 51], s + 35 + k, { w: 1.2 });
  });
  // door, step
  const door = [x - 4, YH, x - 4, YH - 58, x + 4, YH - 68, x + 24, YH - 68, x + 32, YH - 58, x + 32, YH];
  Pen.shape(door, { fill: COL.dark, fal: dark ? 0.8 : 0.5, kind: 'pencil', w: 1.4, seed: s + 7 });
  Pen.dot(x + 26, YH - 30, 1.6, COL.pencil, 0.9);
  pencil(rect(x - 12, YH - 4, 52, 6), s + 8, { close: true, w: 1.2 });
  if (dark) {
    Pen.fill(rect(x - 34, YH - 96, 22, 14), COL.shade);
    pencil(rect(x - 34, YH - 96, 22, 14), s + 9, { close: true, w: 1.1 });
    Pen.k = Pen.k0;
    Hand.write(ctx, '13', x - 23, YH - 85, 13, null, { kind: 'pencil', align: 'center', seed: 4 });
    // a shutter hanging off
    pencil([x + 90, top + 94, x + 100, top + 96, x + 90, top + 148, x + 80, top + 146], s + 50, { close: true, w: 1.2 });
  }
  // bushes
  [x - 104, x + 104].forEach((bx, k) => {
    const b = Pen.oval(bx, YH - 10, 26, 14, 12, s + 90 + k, 0.25);
    Pen.shape(b, { fill: COL.shade2, kind: 'pencil', w: 1.4, seed: s + 92 + k });
    pencil(Pen.arc(bx - 6, YH - 10, 7, 5, Math.PI, TAU, 6), s + 94 + k, { w: 1, al: 0.6 });
  });
  if (h.flowers) for (let f = 0; f < 6; f++) {
    const fx = x - 60 + f * 14;
    pencil([fx, YH + 10, fx + 1, YH + 1], s + 100 + f, { w: 1 });
    Pen.dot(fx + 1, YH - 1, 2.6, [COL.dad, COL.gold, COL.blue][f % 3], 0.95);
  }
}

function drawTree(x, i) {
  const s = 20000 + i * 100;
  const trunk = [x - 9, YH + 14, x - 5, YH - 112, x + 6, YH - 112, x + 10, YH + 14];
  Pen.fill(trunk, COL.shade2);
  pencil([x - 9, YH + 14, x - 5, YH - 112], s + 1, { w: 1.5 });
  pencil([x + 10, YH + 14, x + 6, YH - 112], s + 2, { w: 1.5 });
  Pen.hatch(trunk, { gap: 5, slant: 0.4, w: 0.9, kind: 'pencil', seed: s + 3, al: 0.5 });
  const sw = Math.sin(G.windT * 0.8 + i * 1.7) * 2.4;
  const top = Pen.oval(x + sw, YH - 176, 74, 70, 18, s + 4, 0.16);
  Pen.shape(top, { fill: COL.shade2, w: 2.2, col: COL.pencil, seed: s + 5 });
  [[-26, -8, 21], [16, -18, 23], [-5, 18, 19], [31, 13, 16]].forEach(([dx, dy, r], k) =>
    pencil(Pen.arc(x + sw * 1.3 + dx, YH - 176 + dy, r, r * 0.6, Math.PI * 1.05, Math.PI * 1.95, 7), s + 10 + k, { w: 1.1, al: 0.6 })
  );
}

function drawMailbox(x, seed, flag) {
  pencil([x, -18, x, -58], seed, { w: 2 });
  const box = [x - 14, -58, x - 14, -70, x - 8, -78, x + 8, -78, x + 14, -70, x + 14, -58];
  Pen.shape(box, { fill: COL.shade2, w: 2, seed: seed + 1 });
  const a = -Math.PI / 2 - flag * (Math.PI / 2);
  // flag: lying back along the box, or stood up
  const fx = x + 14,
    fy = -62;
  Pen.line([fx, fy, fx + Math.cos(a + Math.PI / 2) * 14, fy + Math.sin(a + Math.PI / 2) * 14], { w: 3, col: COL.dad, seed: seed + 2 });
}

function drawGnome(x) {
  const y = -22,
    f = G.gnomeFlip ? -1 : 1;
  Pen.shape([x - 9, y, x - 8, y - 16, x + 8, y - 16, x + 9, y], { fill: COL.dark, w: 2, seed: 501 });
  Pen.hatch([x - 9, y, x - 8, y - 16, x + 8, y - 16, x + 9, y], { gap: 3, w: 1.1, col: COL.blue, seed: 502 });
  Pen.shape(Pen.oval(x, y - 22, 7, 7, 10, 3), { fill: COL.dark, w: 1.8, seed: 503 });
  const hat = [x - 8, y - 26, x + 1, y - 46, x + 8, y - 26];
  Pen.shape(hat, { fill: COL.dark, w: 1.8, seed: 504 });
  Pen.hatch(hat, { gap: 2.6, w: 1.1, col: COL.dad, seed: 505 });
  Pen.dot(x - 3 * f, y - 23, 1.4, COL.chalk);
  chalk([x - 5, y - 18, x, y - 12, x + 5, y - 18], 506, { w: 1.4 });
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
const MS = 0.39; // her scale on the street
function drawMavis(x) {
  // Drawn like a pen doodle in a diary: open strokes of even width, hair as loose lines,
  // a big looping nose, a C for an ear. Shapes are filled with the page so lines behind
  // her don't show through, but only the strokes are drawn.
  const c = ctx,
    walk = G.gait,
    ph = G.phase,
    bob = 122 * (1 - Math.cos(0.26 * Math.sin(ph))) * 0.85 * walk + Math.sin(G.t * 1.5) * 1.2 * (1 - walk);
  const pts = d => (typeof d === 'string' ? P(d) : d);
  const pen = (d, seed, w, o) => Pen.line(pts(d), Object.assign({ ink: 1, w: w || 3.2, j: 0.45, seed }, o));
  const fill = d => Pen.fill(pts(d), COL.paper);
  const shape = (d, seed, w) => (fill(d), pen(d, seed, w, { close: true }));
  c.save();
  c.translate(x - 16, 4);
  c.scale(MS, MS);
  const k0 = Pen.k;
  Pen.k = k0 * MS;

  // legs: thin tubes, a stiff little scissor walk
  for (let i = 0; i < 2; i++) {
    const s = 300 + i * 20,
      p = ph + i * Math.PI,
      a1 = Math.sin(p) * 0.26 * walk,
      bend = (Math.pow(Math.max(0, Math.cos(p - 0.35)), 1.6) * 0.4 + 0.03) * walk,
      hx = i ? 22 : 10,
      hy = -130 + bob,
      kx = hx + Math.sin(a1) * 62,
      ky = hy + Math.cos(a1) * 62,
      a2 = a1 - bend,
      fx = kx + Math.sin(a2) * 60,
      fy = ky + Math.cos(a2) * 60;
    shape(limb([[hx, hy], [kx, ky], [fx, fy]], [9, 8, 8]), s, 2.6);
    c.save();
    c.translate(fx, fy);
    c.rotate(-a2 * 0.6);
    shape('M-7 -5 C-11 2 -9 8 -1 8 L24 8 C31 8 31 1 23 -3 C16 -5 9 -7 5 -8 C0 -9 -5 -8 -7 -5 Z', s + 5, 2.6);
    c.restore();
  }

  c.translate(0, bob + 20);
  // a little hunched over her books
  c.translate(16, -150);
  c.rotate(0.05 + Math.sin(ph) * 0.01 * walk + Math.sin(G.t * 0.9) * 0.005);
  c.translate(-16, 150);
  // skirt
  c.save();
  c.translate(16, -180);
  c.rotate(Math.sin(ph + 0.7) * 0.03 * walk + Math.sin(G.windT * 1.3) * 0.012);
  c.translate(-16, 180);
  shape('M-1 -181 L-13 -145 C3 -142 30 -142 46 -145 L33 -181', 340, 2.6);
  pen('M10 -178 L7 -146', 341, 2.2);
  pen('M22 -178 L25 -145', 342, 2.2);
  c.restore();
  // back arm, mostly hidden behind her
  fill(limb([[2, -226], [-1, -201], [24, -197]], [8, 7.5, 7]));
  pen('M-2 -224 C-5 -212 -6 -204 -3 -199', 345, 2.6);
  // cardigan: shoulders and sides as open strokes, open down the front
  fill('M8 -233 C0 -232 -2 -225 -2 -215 L-1 -179 L33 -179 L34 -215 C34 -225 31 -232 24 -233 Z');
  pen('M-1 -180 L-2 -215 C-2 -225 0 -232 8 -233 L11 -233', 350, 2.6);
  pen('M21 -233 L24 -233 C31 -232 34 -225 34 -215 L33 -181', 351, 2.6);
  pen('M11 -233 L16 -222 L21 -233', 352, 2.2);
  pen('M16 -222 L16 -181', 353, 2.2);
  // a stack of three books held upright against her chest
  c.save();
  c.translate(42, -210);
  c.rotate(0.06);
  shape('M-13 -21 L13 -20 L13 20 L-13 19 Z', 360, 2.6);
  pen('M-4 -20 L-4 19', 361, 2.2);
  pen('M5 -20 L5 20', 362, 2.2);
  pen('M-12 -12 L-6 -12', 363, 1.8);
  c.restore();
  // front arm wraps across the front of the books, fingers curled round the far edge
  shape(limb([[29, -228], [31, -203], [52, -203]], [8, 7.5, 7]), 370, 2.6);
  shape('M47 -209 C50 -215 58 -215 61 -210 C63 -206 63 -200 60 -197 C56 -194 50 -195 47 -198 C45 -201 45 -206 47 -209 Z', 372, 2.6);
  pen('M52 -207 C55 -208 58 -208 61 -206', 373, 1.8);
  pen('M51 -202 C54 -203 58 -203 62 -201', 374, 1.8);
  pen('M49 -212 C51 -217 56 -218 58 -215', 375, 1.8); // thumb over the top

  // neck: two lines
  fill('M10 -256 L22 -256 L22 -230 L10 -230 Z');
  pen('M11 -258 L11 -233', 375, 2.4);
  pen('M22 -254 L22 -233', 376, 2.4);

  // head, tipping as she walks and looks about
  c.translate(16, -250);
  c.rotate(0.04 + Math.sin(ph - 0.6) * 0.03 * walk + Math.sin(G.t * 0.55) * 0.02 * (1 - walk) + G.look * 0.01);
  c.translate(-16, 262 + Math.sin(ph * 2 - 0.9) * 1.5 * walk);
  const hb = -Math.cos(ph * 2 - 1.3) * 2 * walk + Math.sin(G.windT * 1.7) * 0.8;
  fill('M42 -352 C40 -372 14 -380 -8 -374 C-30 -366 -40 -340 -38 -300 C-37 -290 -36 -284 -34 -280 C-20 -276 -8 -276 2 -276 C6 -270 14 -264 24 -262 C34 -260 46 -262 52 -270 C56 -276 56 -282 53 -288 C55 -292 54 -296 52 -300 C57 -297 66 -298 67 -307 C68 -316 58 -322 47 -320 C48 -330 46 -340 42 -352 Z');
  // face: forehead, a big round nose, lips, chin, jaw
  pen('M41 -354 C46 -342 48 -331 47 -320', 380);
  pen('M47 -320 C58 -323 68 -316 67 -307 C66 -298 57 -297 52 -300', 381);
  pen('M52 -300 C55 -296 55 -292 53 -288 C56 -282 56 -276 52 -270 C46 -262 34 -259 24 -262 C14 -264 6 -270 1 -277', 382);
  // ear
  pen('M-3 -301 C-16 -308 -19 -285 -5 -283', 383, 3);
  pen('M-7 -297 C-11 -295 -11 -290 -7 -289', 384, 2.2);
  // hair: loose strands to the jaw, bangs to the brows
  c.save();
  c.translate(-hb * 0.4, hb * 0.5);
  pen('M42 -352 C40 -372 14 -381 -8 -375 C-30 -367 -40 -340 -38 -300 C-37 -292 -36 -286 -33 -280', 390);
  pen('M4 -377 C-12 -362 -20 -334 -21 -306', 391, 2.6);
  pen('M-10 -372 C-26 -354 -30 -322 -28 -284', 392, 2.6);
  pen('M-20 -364 C-33 -344 -34 -314 -33 -290', 393, 2.4);
  pen('M14 -378 C2 -362 -4 -340 -6 -314', 394, 2.4);
  pen('M10 -376 C11 -370 12 -366 12 -363', 395, 2.6);
  pen('M20 -377 C21 -371 22 -367 22 -364', 396, 2.6);
  pen('M29 -373 C30 -368 31 -365 31 -362', 397, 2.6);
  pen('M37 -366 C38 -363 38 -361 39 -359', 398, 2.6);
  c.restore();
  // eyes: circles with dots, behind square glasses (the far lens narrower, turned away)
  const blink = G.blink > 0 && !G.surprised;
  [
    [24, -331, 8.5],
    [42, -331, 6.5]
  ].forEach(([ex, ey, r], q) => {
    if (blink) return pen([ex - r, ey + 1, ex + r, ey + 1], 400 + q, 2.6);
    pen(Pen.oval(ex, ey, r, r * 1.1, 14, 0, 0), 400 + q, 2.4, { close: true });
    Pen.dot(ex + 2 + G.look * 1.4, ey + (G.surprised ? 0 : 2), G.surprised ? 2.2 : 2.8, COL.chalk);
    if (!G.surprised) pen([ex - r, ey - r * 0.35, ex + r, ey - r * 0.35], 402 + q, 2.4); // flat lids: not impressed
  });
  pen('M12 -345 L35 -345 L35 -316 L12 -316 Z', 405, 2.4, { close: true });
  pen('M35 -344 L50 -343 L50 -317 L35 -317', 406, 2.4);
  pen('M12 -334 L-1 -331', 408, 2.2);
  if (G.surprised) {
    pen('M14 -357 Q23 -363 32 -357', 410, 2.6);
    pen('M38 -357 Q44 -362 50 -357', 411, 2.6);
    pen('M40 -284 C40 -289 46 -289 46 -284 C46 -279 40 -279 40 -284 Z', 412, 2.6);
  } else {
    pen('M15 -352 L31 -352.5', 410, 2.6);
    pen('M38 -353 Q44 -359 50 -354', 411, 2.6);
    pen('M36 -285 C40 -282 45 -282 50 -285', 412, 2.8); // a small sideways smile
    pen('M36 -285 Q33 -286 34 -289', 413, 2.2);
  }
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
  Pen.glow(sunX, -330, 150, 150, 0.15 + 0.025 * Math.sin(G.t * 0.6), COL.warm);
  // two birds, a long way off
  for (let b = 0; b < 2; b++) {
    const bx = sunX - 190 + ((G.t * (7 + b * 3) + b * 150) % 420),
      by = -395 + b * 26 + Math.sin(G.t * 0.7 + b) * 5,
      fl = Math.sin(G.t * 7 + b * 2) * 4;
    pencil([bx - 7, by - fl, bx, by, bx + 7, by - fl], 45 + b, { w: 1.2, al: 0.8 });
  }
  pencil(Pen.oval(sunX, -330, 34, 34, 18, 4, 0.04), 41, { close: true, w: 1.6 });
  Pen.hatch(Pen.oval(sunX, -330, 34, 34, 18, 4, 0.04), { gap: 6, slant: 0.5, w: 1, col: COL.gold, seed: 42, al: 0.45 });
  // far rooftops and trees, faint
  world(0.45);
  Pen.fade = 0.4;
  for (let i = 0; i < 12; i++) {
    const x = i * 150 - 40,
      r = mulberry(77 + i),
      w = 60 + r() * 30,
      h = 30 + r() * 18;
    if (!vis(x, 100, 0.45)) continue;
    if (i % 3 === 2) pencil(Pen.oval(x, HB - 26, 26, 24, 12, 60 + i, 0.2), 4000 + i, { close: true });
    else pencil([x - w / 2, HB, x - w / 2, HB - h, x, HB - h - 22, x + w / 2, HB - h, x + w / 2, HB], 4000 + i);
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
    pencil([x - 3, HB + 2, x - 2, -262], 5000 + i * 3, { w: 1.6 });
    pencil([x + 3, HB + 2, x + 2, -262], 5001 + i * 3, { w: 1.6 });
    pencil([x - 20, -252, x + 20, -253], 5002 + i * 3, { w: 2 });
  });
  HOUSES.forEach((h, i) => vis(h.x, 220) && drawHouse(h, i));
  pencil([left - 20, HB, left + W / K + 20, HB + 0.5], 6000, { w: 1.2, al: 0.8, still: true });
  TREES.forEach((x, i) => vis(x, 70) && drawTree(x, i));
  // lawn line, grass
  for (const [tx, ty, n, sd] of TUFTS) {
    if (!vis(tx, 6)) continue;
    const dead = Math.abs(tx - X13) < 150;
    if (dead && sd % 3) continue;
    for (let k = 0; k < n; k++) Pen.line([tx + k * 2.4, ty, tx + k * 2.4 + (k - 1) * 0.8 + Math.sin(G.windT * 1.9 + tx * 0.06) * 1.4, ty - 5 - (k % 2) * 2], { w: 1.1, col: dead ? COL.pencil : COL.green, seed: sd + k, al: dead ? 0.5 : 0.85, still: true });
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
  chalk([L, YS, R, YS + 0.4], 6100, { w: 1.6, col: COL.green, al: 0.7, still: true });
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
    c.fillStyle = 'rgba(60,36,18,.45)';
    c.fillRect(0, 0, W, H);
    const big = clamp(Math.min(W * 0.15, H * 0.14), 40, 110),
      ty = H * (tall ? 0.24 : 0.3);
    Hand.write(c, G.mode === 'title' ? "mavis's diary" : 'to be continued…', W / 2, ty, big, null, { align: 'center', seed: 1 });
    Hand.write(c, G.mode === 'title' ? 'chapter 1: the lawn that never grows' : 'clues found: 4 of 4', W / 2, ty + big * 0.55, big * 0.36, null, { align: 'center', kind: 'pencil', seed: 2 });
    Hand.write(c, G.mode === 'title' ? 'tap to open' : 'tap to read it again', W / 2, ty + big * 1.25, big * 0.42, null, { align: 'center', col: COL.gold, seed: 3, al: 0.6 + 0.4 * Math.sin(G.t * 3) });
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
  G.camTo = CAM13;
  await say("And then there's number 13.");
  await note({ kind: 'circle', x: X13, y: (HB + YS) / 2, rx: 150, ry: 30 });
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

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
  STOP = X13 - 125,
  CAM13 = X13 - 15;
const HOUSES = [
  { x: 250, lit: [0, 3], roof: 0 },
  { x: 610, lit: [1, 2, 3], roof: 1 },
  { x: 970, lit: [0], roof: 0, flowers: true },
  { x: 1330, lit: [1, 2], roof: 1 },
  { x: X13, lit: [], roof: 0, n13: true },
  { x: 2090, lit: [0, 2], roof: 1 }
];
const TREES = [430, 1150, 1530, 1905];
const POLES = [70, 790, 1510, 2230];
const HOT = {
  mailbox: [X13 - 85, -66, 26],
  window: [X13 - 64, YH - 126, 32],
  door: [X13 + 14, YH - 36, 36],
  gnome: [X13 + 96, -30, 24]
};
const TUFTS = [];
{
  const r = mulberry(31);
  for (let x = -200; x < 2500; x += 9 + r() * 22) TUFTS.push([x, YH + 8 + r() * (YS - YH - 12), r() < 0.5 ? 2 : 3, Math.floor(r() * 1e5)]);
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
  K = clamp(Math.min(W / 300, H / 390), 0.7, 2.8);
  GY = Math.round(H * (tall ? 0.71 : 0.76));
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
      Pen.glow(wx + 21, wy + 24, 70, 62, 0.2, COL.warm);
      Pen.fill(r, 'rgb(226,184,118)', 0.9);
      Pen.hatch(r, { gap: 6, slant: 0.5, w: 1.1, col: COL.gold, seed: s + 70 + k * 5, al: 0.5 });
    } else Pen.fill(r, COL.dark, 0.55);
    if (weird) {
      Pen.glow(wx + 21, wy + 24, 95, 85, 0.45 * G.weird, '190,255,150');
      Pen.fill(r, 'rgb(196,246,160)', G.weird);
      // somebody in there
      Pen.fill(Pen.oval(wx + 21, wy + 22, 7, 8, 10, 5), COL.dark, G.weird);
      Pen.fill([wx + 8, wy + 48, wx + 12, wy + 33, wx + 30, wy + 33, wx + 34, wy + 48], COL.dark, G.weird);
      const a = -1.2 + Math.sin(G.wave) * 0.5;
      Pen.line([wx + 30, wy + 36, wx + 30 + Math.cos(a) * 13, wy + 36 + Math.sin(a) * 13], { w: 3, col: COL.dark, kind: 'pencil', seed: 9, al: G.weird, still: true });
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
  const trunk = [x - 7, YH + 14, x - 4, YH - 80, x + 5, YH - 80, x + 8, YH + 14];
  Pen.fill(trunk, COL.shade2);
  pencil([x - 7, YH + 14, x - 4, YH - 80], s + 1, { w: 1.5 });
  pencil([x + 8, YH + 14, x + 5, YH - 80], s + 2, { w: 1.5 });
  Pen.hatch(trunk, { gap: 5, slant: 0.4, w: 0.9, kind: 'pencil', seed: s + 3, al: 0.5 });
  const top = Pen.oval(x, YH - 128, 56, 54, 18, s + 4, 0.16);
  Pen.shape(top, { fill: COL.shade2, w: 2.2, col: COL.pencil, seed: s + 5 });
  [[-20, -6, 16], [12, -14, 18], [-4, 14, 15], [24, 10, 12]].forEach(([dx, dy, r], k) =>
    pencil(Pen.arc(x + dx, YH - 128 + dy, r, r * 0.6, Math.PI * 1.05, Math.PI * 1.95, 7), s + 10 + k, { w: 1.1, al: 0.6 })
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
function drawMavis(x) {
  const walk = G.walking ? 1 : 0,
    ph = G.phase,
    bob = walk ? -Math.abs(Math.sin(ph)) * 2.2 : Math.sin(G.t * 1.6) * 0.5,
    hip = -42 + bob;
  // soft shadow on the pavement
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = COL.dark;
  ctx.beginPath();
  ctx.ellipse(x + 2, 6, 22, 4, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  // legs: back one first
  for (let i = 0; i < 2; i++) {
    const a = Math.sin(ph + i * Math.PI) * 0.48 * walk,
      lift = walk ? Math.max(0, Math.sin(ph + i * Math.PI + 1.3)) * 5 : 0,
      hx = x + (i ? 3 : -3),
      fx = hx + Math.sin(a) * 38,
      fy = 4 - lift,
      s = 300 + i * 20;
    const leg = [hx - 4.2, hip, hx + 4.2, hip, fx + 3.6, fy - 6, fx - 3.6, fy - 6];
    Pen.shape(leg, { fill: COL.dark, w: 2.2, seed: s });
    chalk([fx - 4, fy - 15, fx + 4, fy - 15], s + 1, { w: 1.6 }); // sock top
    chalk([fx - 4, fy - 11, fx + 4, fy - 11], s + 2, { w: 1.2, al: 0.8 });
    const shoe = [fx - 6, fy, fx - 6, fy - 6, fx + 4, fy - 7, fx + 11, fy - 3, fx + 11, fy];
    Pen.shape(shoe, { fill: COL.dark, w: 2.2, seed: s + 3 });
    Pen.hatch(shoe, { gap: 2.6, w: 1.2, col: COL.dad, seed: s + 4 });
  }
  // skirt
  const skirt = [x - 12, hip - 16, x + 12, hip - 16, x + 18, hip + 6, x - 18, hip + 6];
  Pen.shape(skirt, { fill: COL.dark, w: 2.6, seed: 340 });
  Pen.hatch(skirt, { gap: 3.4, slant: 0.25, w: 1.3, col: COL.blue, seed: 341 });
  // cardigan
  const top = -90 + bob,
    body = [x - 11, top + 2, x - 6, top, x + 6, top, x + 11, top + 2, x + 13, hip - 14, x - 13, hip - 14];
  Pen.shape(body, { fill: COL.dark, w: 2.6, seed: 350 });
  Pen.hatch(body, { gap: 3.2, w: 1.5, col: COL.gold, seed: 351 });
  // books hugged to the chest
  const by = top + 12;
  [
    [COL.green, 0, 9],
    [COL.dad, 9, 8],
    [COL.chalk, 17, 8]
  ].forEach(([col, dy, hgt], k) => {
    const b = [x + 1 - k, by + dy, x + 25 + k * 0.5, by + dy - 3, x + 25 + k * 0.5, by + dy - 3 + hgt, x + 1 - k, by + dy + hgt];
    Pen.shape(b, { fill: COL.dark, w: 1.8, seed: 360 + k * 3 });
    Pen.hatch(b, { gap: 2.8, slant: 0.6, w: 1.1, col, seed: 361 + k * 3, al: 0.9 });
  });
  // arm round the books, hand
  Pen.line([x + 7, top + 6, x + 10, by + 22, x + 22, by + 16], { w: 5.5, col: COL.dark, kind: 'pencil', seed: 370, still: true });
  chalk([x + 7, top + 6, x + 10, by + 22, x + 22, by + 16], 371, { w: 1.6, col: COL.gold });
  Pen.shape(Pen.oval(x + 24, by + 14, 4, 3.6, 8, 7), { fill: COL.dark, w: 1.6, seed: 372 });
  // head
  const hx = x + 2,
    hy = -110 + bob;
  const head = Pen.oval(hx, hy, 17, 18.5, 16, 11, 0.05);
  Pen.shape(head, { fill: COL.dark, w: 3, seed: 380 });
  // bob of hair: over the top and down the back, blunt fringe
  const hair = Pen.arc(hx - 1, hy - 2, 19.5, 20, -0.5, -Math.PI - 0.7, 14).concat([hx - 9, hy + 14, hx - 8, hy - 7, hx + 16, hy - 8]);
  Pen.shape(hair, { fill: COL.dark, w: 2.6, seed: 381 });
  Pen.hatch(hair, { gap: 3, slant: -0.5, w: 1.3, col: COL.toby, seed: 382, al: 0.85 });
  // eyes: bright rounds in a dark face, half shut
  const blink = G.blink > 0 && !G.surprised,
    er = G.surprised ? 5 : 4.3;
  [
    [hx + 1, hy + 2],
    [hx + 11, hy + 2]
  ].forEach(([ex, ey], k) => {
    if (blink) return chalk([ex - 4, ey, ex + 4, ey], 390 + k, { w: 1.5 });
    Pen.dot(ex, ey, er, COL.chalk);
    ctx.fillStyle = COL.dark;
    ctx.beginPath();
    ctx.arc(ex + 1.3, ey + (G.surprised ? 0 : 0.8), 1.8, 0, TAU);
    ctx.fill();
    if (!G.surprised) {
      ctx.fillRect(ex - 5.5, ey - 5.5, 11, 4.4); // heavy lids
      chalk([ex - 4.6, ey - 1.2, ex + 4.6, ey - 1.2], 392 + k, { w: 1.3 });
    }
  });
  // square glasses
  chalk(rect(hx - 5, hy - 4.5, 11.5, 11.5), 395, { close: true, w: 1.5 });
  chalk(rect(hx + 6.8, hy - 4.5, 10, 11.5), 396, { close: true, w: 1.5 });
  // mouth
  if (G.surprised) chalk(Pen.oval(hx + 8, hy + 11.5, 2, 2.4, 8, 2), 398, { close: true, w: 1.3 });
  else chalk([hx + 4, hy + 11.5, hx + 11, hy + 11], 398, { w: 1.5 });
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
  Pen.glow(sunX, -150, 150, 150, 0.16, COL.warm);
  pencil(Pen.oval(sunX, -150, 34, 34, 18, 4, 0.04), 41, { close: true, w: 1.6 });
  Pen.hatch(Pen.oval(sunX, -150, 34, 34, 18, 4, 0.04), { gap: 6, slant: 0.5, w: 1, col: COL.gold, seed: 42, al: 0.45 });
  // far rooftops and trees, faint
  world(0.45);
  Pen.fade = 0.4;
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
          pts.push(lerp(x, b, t) + (k ? 16 : -16), -252 + Math.sin(t * Math.PI) * (20 + k * 4));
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
  TREES.forEach((x, i) => vis(x, 70) && drawTree(x, i));
  // lawn line, grass
  pencil([left - 20, YH, left + W / K + 20, YH + 0.5], 6000, { w: 1.2, al: 0.8, still: true });
  for (const [tx, ty, n, sd] of TUFTS) {
    if (!vis(tx, 6)) continue;
    const dead = Math.abs(tx - X13) < 150;
    if (dead && sd % 3) continue;
    for (let k = 0; k < n; k++) Pen.line([tx + k * 2.4, ty, tx + k * 2.4 + (k - 1) * 0.8, ty - 5 - (k % 2) * 2], { w: 1.1, col: dead ? COL.pencil : COL.green, seed: sd + k, al: dead ? 0.5 : 0.85, still: true });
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
    G.mx = Math.min(G.target, G.mx + 118 * dt);
    G.phase += dt * 8.2;
    if (G.mx >= G.target) {
      G.walking = false;
      G.phase = 0;
      G.onArrive && G.onArrive();
    }
  }
  const want = G.camTo != null ? G.camTo : G.mx + (W / K) * 0.16;
  G.cam += (want - G.cam) * Math.min(1, dt * (G.camTo != null ? 2.2 : 8));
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
  await note({ kind: 'circle', x: X13, y: YH + 22, rx: 140, ry: 16 });
  await say("Nobody has lived here since before I was born. The grass isn't dead. It just… never grows.");
  G.notes = [];
  // the strange thing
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
  Object.assign(G, { mx: 60, target: 60, walking: false, phase: 0, camTo: null, text: null, notes: [], flick: false, weird: 0, weirdTo: 0, flagUp: 0, gnomeFlip: false, surprised: false, shake: 0, found: {}, busy: false, hint: '' });
  G.cam = G.mx + (W / K) * 0.16;
}

cvs.addEventListener('pointerdown', e => {
  if (G.mode === 'title' || G.mode === 'end') {
    if (voiceOn) audio().resume();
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

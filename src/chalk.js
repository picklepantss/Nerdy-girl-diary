'use strict';
// The drawing tools, brought over from Dear Nobody and recoloured for a brown notebook.
// three materials only:
//   CHALK  thick, dry, bright. people and anything you can touch.
//   PENCIL thin, gray, quiet. the world, and cleo's asides.
//   LIGHT  soft smudges. depth and mood come from where the light is, not from more lines.
// every line is rebuilt a few times a second with a slightly different wobble, so nothing ever sits dead still.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const approach = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));
function mulberry(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashN(n) {
  n = n ^ 61 ^ (n >>> 16);
  n = (n + (n << 3)) | 0;
  n ^= n >>> 4;
  n = Math.imul(n, 0x27d4eb2d);
  n ^= n >>> 15;
  return n >>> 0;
}
function strHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const COL = {
  paper: '#8b6342', // brown notebook paper
  dark: '#24160d', // the inside of a person: near black
  skin: '#24160d',
  jean: '#24160d',
  shade: '#775235', // houses and trees: quiet shapes a little darker than the page
  shade2: '#674529', // roofs, doors
  road: '#5d3f28',
  chalk: '#f6efe2',
  pencil: '#ead9bf',
  green: '#b9d98c',
  blue: '#a9d3e6',
  gold: '#f2d77c',
  dad: '#e8837a',
  toby: '#eaa05a',
  warm: '255,214,150' // evening light in windows
};
// one colour per person: cleo sage green, jess blue, her dad red flannel. gold is only ever you
const HAND = '"Nanum Pen Script","Bradley Hand","Segoe Print","Comic Sans MS",cursive';

// ---------- textures ----------
function grainTile(base, holes, size, seed, soft) {
  const g = document.createElement('canvas');
  g.width = g.height = size;
  const x = g.getContext('2d'),
    r = mulberry(seed);
  x.fillStyle = base;
  x.fillRect(0, 0, size, size);
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < holes; i++) {
    x.globalAlpha = soft + r() * (1 - soft);
    const s = 0.5 + r() * r() * 2.6;
    x.fillRect(r() * size, r() * size, s, s * (0.5 + r()));
  }
  for (let i = 0; i < holes / 60; i++) {
    x.globalAlpha = 0.5;
    x.lineWidth = 0.6;
    x.beginPath();
    const a = r() * size,
      b = r() * size;
    x.moveTo(a, b);
    x.lineTo(a + (r() - 0.5) * 26, b + (r() - 0.5) * 26);
    x.stroke();
  }
  return g;
}
const TILES = {};
function tile(col, kind) {
  const k = col + kind;
  if (TILES[k]) return TILES[k];
  return (TILES[k] = kind === 'pencil' ? grainTile(col, 1900, 96, 11, 0.3) : grainTile(col, 1050, 96, 7, 0.25));
}

// ---------- the pen ----------
const Pen = {
  c: null,
  boil: 0,
  k: 1,
  fade: 1,
  inkAll: false, // k: device pixels per drawing unit, so the grain stays the size of real chalk dust whatever the zoom. fade: further back is fainter
  pats: new Map(),
  pat(col, kind) {
    const key = col + kind;
    let p = this.pats.get(key);
    if (!p) {
      p = this.c.createPattern(tile(col, kind), 'repeat');
      this.pats.set(key, p);
    }
    const s = 1.15 / this.k;
    p.setTransform(new DOMMatrix([s, 0, 0, s, (this.boil % 5) * 13.7, (this.boil % 3) * 9.1]));
    return p;
  },
  // one hand-drawn line through the points [x,y,x,y...]
  // o: w width, col, kind 'chalk'|'pencil', seed, j wobble, p how much of it is drawn yet (0..1), al alpha, still: no boil, close
  line(pts, o) {
    o = o || {};
    if (this.inkAll && o.ink == null) o = Object.assign({ ink: 1 }, o); // one pen for the whole picture
    const c = this.c,
      p = o.p == null ? 1 : o.p;
    if (p <= 0 || pts.length < 4) return;
    const kind = o.kind || 'chalk',
      w = o.w || (kind === 'pencil' ? 1.1 : 3),
      j = o.j == null ? (kind === 'pencil' ? 0.5 : 0.7) : o.j;
    const r = mulberry(hashN((o.seed || 1) * 131 + (o.still ? 0 : this.boil * 7919)));
    // walk the line in small steps
    const P = [];
    let total = 0;
    const n0 = pts.length / 2,
      segs = o.close ? n0 : n0 - 1;
    for (let i = 0; i < segs; i++) {
      const x1 = pts[i * 2],
        y1 = pts[i * 2 + 1],
        k2 = ((i + 1) % n0) * 2,
        x2 = pts[k2],
        y2 = pts[k2 + 1],
        L = Math.hypot(x2 - x1, y2 - y1),
        n = Math.max(1, Math.ceil(L / 4));
      for (let s = i ? 1 : 0; s <= n; s++) {
        const t = s / n;
        P.push(lerp(x1, x2, t), lerp(y1, y2, t));
      }
      total += L;
    }
    // round the corners a little (a hand doesn't make perfect corners)
    let Q = P;
    for (let pass = 0; pass < 2; pass++) {
      const m = Q.length / 2,
        R = [Q[0], Q[1]];
      for (let i = 1; i < m - 1; i++) R.push((Q[i * 2 - 2] + Q[i * 2] * 2 + Q[i * 2 + 2]) / 4, (Q[i * 2 - 1] + Q[i * 2 + 1] * 2 + Q[i * 2 + 3]) / 4);
      R.push(Q[m * 2 - 2], Q[m * 2 - 1]);
      Q = R;
    }
    const m = Math.max(2, Math.floor((Q.length / 2) * Math.min(1, p)));
    const ph1 = r() * 9,
      ph2 = r() * 9,
      ph3 = r() * 9,
      press = 0.88 + r() * 0.24,
      over = o.close ? 0 : 1;
    const lx = [],
      ly = [],
      rx = [],
      ry = [];
    let d = 0;
    for (let i = 0; i < m; i++) {
      const x = Q[i * 2],
        y = Q[i * 2 + 1];
      if (i) d += Math.hypot(x - Q[i * 2 - 2], y - Q[i * 2 - 1]);
      const a = Math.max(0, i - 1),
        b = Math.min(Q.length / 2 - 1, i + 1);
      let nx = -(Q[b * 2 + 1] - Q[a * 2 + 1]),
        ny = Q[b * 2] - Q[a * 2];
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl;
      ny /= nl;
      // ink: a confident pen line. it drifts in slow waves, with none of the chalk's shiver
      const wander = o.ink
        ? (Math.sin(d * 0.045 + ph1) * 0.75 + Math.sin(d * 0.12 + ph2) * 0.25) * j
        : (Math.sin(d * 0.11 + ph1) * 0.6 + Math.sin(d * 0.31 + ph2) * 0.3 + (r() - 0.5) * 0.5) * j;
      const endIn = over ? Math.min(1, d / 5) : 1,
        endOut = over ? Math.min(1, (total * Math.min(1, p) - d) / 6) : 1;
      let tp, h;
      if (o.ink) {
        // strokes start and end in a point, press harder through the middle,
        // and run thicker along the flat than up the sides, like a nib held at an angle
        const tin = over ? Math.min(1, d / 16) : 1,
          tout = over ? Math.min(1, (total * Math.min(1, p) - d) / 20) : 1;
        tp = 0.22 + 0.78 * Math.sqrt(Math.max(0, Math.min(tin, tout)));
        h = w * press * tp * (0.74 + 0.42 * Math.abs(nx * 0.35 + ny * 0.94) + 0.12 * Math.sin(d * 0.035 + ph3)) * 0.5;
      } else {
        tp = 0.5 + 0.5 * Math.sqrt(Math.max(0, Math.min(endIn, endOut)));
        h = w * press * tp * (0.82 + 0.2 * Math.sin(d * 0.07 + ph3) + 0.1 * Math.sin(d * 0.9 + ph1)) * 0.5;
      }
      const cx = x + nx * wander,
        cy = y + ny * wander;
      lx.push(cx + nx * h);
      ly.push(cy + ny * h);
      rx.push(cx - nx * h);
      ry.push(cy - ny * h);
    }
    c.globalAlpha = (o.al == null ? 1 : o.al) * this.fade;
    c.fillStyle = this.pat(o.col || (kind === 'pencil' ? COL.pencil : COL.chalk), kind);
    c.beginPath();
    c.moveTo(lx[0], ly[0]);
    for (let i = 1; i < m; i++) c.lineTo(lx[i], ly[i]);
    for (let i = m - 1; i >= 0; i--) c.lineTo(rx[i], ry[i]);
    c.closePath();
    if (o.ink) {
      // a solid pass under the grain, so the line reads clean instead of speckled
      const pat = c.fillStyle, al = c.globalAlpha;
      c.fillStyle = o.col || COL.chalk;
      c.globalAlpha = al * 0.62;
      c.fill();
      c.fillStyle = pat;
      c.globalAlpha = al;
    }
    c.fill();
    if (kind === 'chalk' && w > 1.6 && !o.ink) {
      // went over it twice: a thin second pass, a little off
      c.globalAlpha *= 0.5;
      c.lineWidth = w * 0.28;
      c.strokeStyle = c.fillStyle;
      c.lineJoin = c.lineCap = 'round';
      c.beginPath();
      const ox = (r() - 0.5) * w * 0.9,
        oy = (r() - 0.5) * w * 0.9;
      c.moveTo(Q[0] + ox, Q[1] + oy);
      for (let i = 2; i < m; i += 2) c.lineTo(Q[i * 2] + ox + (r() - 0.5) * 0.8, Q[i * 2 + 1] + oy + (r() - 0.5) * 0.8);
      c.stroke();
    }
    c.globalAlpha = 1;
  },
  path(c, pts) {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
  },
  // a flat shape with no outline. al fades it (depth doesn't: solid things stay solid however far back)
  fill(pts, col, al) {
    const c = this.c;
    c.globalAlpha = al == null ? 1 : al;
    c.fillStyle = col || COL.dark;
    this.path(c, pts);
    c.fill();
    c.globalAlpha = 1;
  },
  // a filled shape with a hand-drawn edge
  shape(pts, o) {
    o = o || {};
    if (o.fill !== null)
      this.fill(pts, o.fill || COL.dark, o.fal == null ? Math.min(1, (o.p == null ? 1 : o.p) * 1.6) * (o.al == null ? 1 : o.al) : o.fal);
    this.line(pts, Object.assign({ close: true }, o));
  },
  // scribbled shading inside a shape: slanted strokes, like filling in with the side of the chalk
  hatch(pts, o) {
    o = o || {};
    const c = this.c,
      gap = o.gap || 3.2,
      slant = o.slant == null ? 0.9 : o.slant;
    let x0 = 1e9,
      x1 = -1e9,
      y0 = 1e9,
      y1 = -1e9;
    for (let i = 0; i < pts.length; i += 2) {
      x0 = Math.min(x0, pts[i]);
      x1 = Math.max(x1, pts[i]);
      y0 = Math.min(y0, pts[i + 1]);
      y1 = Math.max(y1, pts[i + 1]);
    }
    c.save();
    this.path(c, pts);
    c.clip();
    const h = y1 - y0;
    let n = 0;
    for (let x = x0 - h * slant; x < x1 + 2; x += gap)
      this.line([x, y1 + 1, x + h * slant, y0 - 1], {
        w: o.w || 1.5,
        col: o.col,
        kind: o.kind,
        seed: (o.seed || 5) + n++ * 3,
        j: 0.8,
        al: o.al,
        p: o.p,
        still: o.still,
        ink: o.ink
      });
    c.restore();
  },
  // points around a wobbly oval (for heads, blobs, bushes)
  oval(cx, cy, rx, ry, n, seed, lump) {
    const r = mulberry(seed || 3),
      a = [];
    n = n || 14;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU,
        k = 1 + (r() - 0.5) * (lump || 0.06);
      a.push(cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k);
    }
    return a;
  },
  arc(cx, cy, rx, ry, a0, a1, n) {
    const a = [];
    n = n || 10;
    for (let i = 0; i <= n; i++) {
      const t = lerp(a0, a1, i / n);
      a.push(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry);
    }
    return a;
  },
  dot(x, y, r, col, al) {
    const c = this.c;
    c.globalAlpha = (al == null ? 1 : al) * this.fade;
    c.fillStyle = this.pat(col || COL.chalk, 'chalk');
    c.beginPath();
    c.ellipse(x, y, r, r * 0.92, 0, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
  },
  heart(cx, cy, s) {
    const a = [];
    for (let i = 0; i < 18; i++) {
      const t = (i / 18) * TAU,
        x = 16 * Math.pow(Math.sin(t), 3),
        y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      a.push(cx + (x * s) / 16, cy - (y * s) / 16);
    }
    return a;
  },
  // a soft smudge of light, as if rubbed in with a finger
  glow(x, y, rx, ry, al, col) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    col = col || '236,233,246';
    al *= this.fade;
    g.addColorStop(0, `rgba(${col},${al})`);
    g.addColorStop(0.5, `rgba(${col},${al * 0.42})`);
    g.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = g;
    c.fillRect(-rx, -rx, rx * 2, rx * 2);
    c.restore();
  }
};

// ---------- handwriting ----------
// markup: ~struck out~
const Hand = {
  wc: new Map(),
  pc: new Map(),
  parse(str) {
    let r = this.pc.get(str);
    if (r) return r;
    r = [];
    let st = 0;
    for (const ch of str) {
      if (ch === '~') {
        st ^= 1;
        continue;
      }
      r.push({ ch, st });
    }
    this.pc.set(str, r);
    return r;
  },
  cw(c, font, ch) {
    const k = font + ch;
    let w = this.wc.get(k);
    if (w == null) {
      c.font = font;
      w = c.measureText(ch).width;
      this.wc.set(k, w);
    }
    return w;
  },
  len(str) {
    return this.parse(str).length;
  },
  width(c, str, sz) {
    const font = sz + 'px ' + HAND;
    let w = 0;
    for (const g of this.parse(str)) w += this.cw(c, font, g.ch);
    return w;
  },
  wrap(c, str, sz, maxW) {
    const words = str.split(' '),
      out = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (cur && this.width(c, t, sz) > maxW) {
        out.push(cur);
        cur = w;
      } else cur = t;
    }
    if (cur) out.push(cur);
    return out;
  },
  // n: how many letters are written so far. o: col, kind, al, align, seed, strike (0..1 how far a cross-out has got)
  write(c, str, x, y, sz, n, o) {
    o = o || {};
    const font = sz + 'px ' + HAND,
      gl = this.parse(str);
    if (n == null) n = 1e9;
    let tw = 0;
    for (const g of gl) tw += this.cw(c, font, g.ch);
    if (o.align === 'center') x -= tw / 2;
    else if (o.align === 'right') x -= tw;
    const rng = mulberry(hashN((o.seed || strHash(str)) + Pen.boil * 7));
    c.font = font;
    c.textBaseline = 'alphabetic';
    c.globalAlpha = o.al == null ? 1 : o.al;
    const pat = Pen.pat(o.col || (o.kind === 'pencil' ? COL.pencil : COL.chalk), o.kind || 'chalk');
    let cx = x,
      sa = null,
      sb = null;
    for (let i = 0; i < gl.length && i < n; i++) {
      const g = gl[i],
        w = this.cw(c, font, g.ch),
        r1 = rng(),
        r2 = rng();
      if (g.ch !== ' ') {
        c.save();
        c.translate(cx + w / 2, y + (r2 - 0.5) * sz * 0.05);
        c.rotate((r1 - 0.5) * 0.07);
        c.fillStyle = pat;
        c.fillText(g.ch, -w / 2, 0);
        c.restore();
      }
      if (g.st) {
        if (sa == null) sa = cx;
        sb = cx + w;
      }
      cx += w;
    }
    c.globalAlpha = 1;
    const st = o.strike == null ? 1 : o.strike;
    if (sa != null && st > 0) {
      const k0 = Pen.k;
      Pen.line([sa - 3, y - sz * 0.24, sb + 4, y - sz * 0.3], { w: Math.max(2, sz * 0.09), col: COL.green, seed: 77, p: st, j: 1, al: o.al });
      Pen.line([sb + 2, y - sz * 0.34, sa - 1, y - sz * 0.2], {
        w: Math.max(1.6, sz * 0.07),
        col: COL.green,
        seed: 78,
        p: clamp(st * 2 - 1, 0, 1),
        j: 1,
        al: o.al
      });
      Pen.k = k0;
    }
    return tw;
  }
};

// ---------- the page: gray paper with real tooth ----------
function makePaper(w, h, dpr) {
  const g = document.createElement('canvas');
  g.width = Math.ceil(w * dpr);
  g.height = Math.ceil(h * dpr);
  const x = g.getContext('2d'),
    r = mulberry(4242);
  x.fillStyle = COL.paper;
  x.fillRect(0, 0, g.width, g.height);
  // tooth
  const T = 192,
    t = document.createElement('canvas');
  t.width = t.height = T;
  const tx = t.getContext('2d'),
    im = tx.createImageData(T, T);
  for (let i = 0; i < T * T; i++) {
    const v = r(),
      l = v < 0.5 ? 255 : 0,
      a = Math.pow(Math.abs(v - 0.5) * 2, 2.2) * 30;
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = l;
    im.data[i * 4 + 3] = a;
  }
  tx.putImageData(im, 0, 0);
  x.fillStyle = x.createPattern(t, 'repeat');
  x.fillRect(0, 0, g.width, g.height);
  // old smudges: places where a hand rested, where something was rubbed out
  for (let i = 0; i < 26; i++) {
    const cx = r() * g.width,
      cy = r() * g.height,
      rad = (60 + r() * 260) * dpr,
      lightS = r() < 0.55,
      gr = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    gr.addColorStop(0, lightS ? 'rgba(255,236,205,.05)' : 'rgba(40,20,8,.1)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr;
    x.save();
    x.translate(cx, cy);
    x.rotate(r() * 3);
    x.scale(1, 0.35 + r() * 0.5);
    x.translate(-cx, -cy);
    x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    x.restore();
  }
  // a few stray fibres
  x.strokeStyle = 'rgba(255,240,215,.07)';
  x.lineWidth = dpr * 0.6;
  for (let i = 0; i < 70; i++) {
    const a = r() * g.width,
      b = r() * g.height,
      an = r() * TAU,
      L = (4 + r() * 16) * dpr;
    x.beginPath();
    x.moveTo(a, b);
    x.quadraticCurveTo(
      a + Math.cos(an) * L * 0.5 + (r() - 0.5) * 6,
      b + Math.sin(an) * L * 0.5 + (r() - 0.5) * 6,
      a + Math.cos(an) * L,
      b + Math.sin(an) * L
    );
    x.stroke();
  }
  // notebook: ruled lines, a margin line, punched holes
  const gap = Math.round(34 * dpr);
  x.strokeStyle = 'rgba(250,238,215,.12)';
  x.lineWidth = Math.max(1, dpr * 0.9);
  for (let y = gap; y < g.height; y += gap) {
    x.beginPath();
    x.moveTo(0, y + 0.5);
    x.lineTo(g.width, y + 0.5);
    x.stroke();
  }
  const mx = Math.round(Math.max(30 * dpr, g.width * 0.07));
  x.strokeStyle = 'rgba(245,170,150,.3)';
  x.beginPath();
  x.moveTo(mx, 0);
  x.lineTo(mx, g.height);
  x.stroke();
  const hr = 6.5 * dpr;
  for (let y = gap * 1.5; y < g.height; y += gap * 3) {
    x.fillStyle = 'rgba(30,16,8,.85)';
    x.beginPath();
    x.arc(mx * 0.45, y, hr, 0, TAU);
    x.fill();
    x.strokeStyle = 'rgba(255,240,215,.18)';
    x.lineWidth = dpr;
    x.stroke();
  }
  // the edges of the page fall away
  const v = x.createRadialGradient(
    g.width / 2,
    g.height * 0.5,
    Math.min(g.width, g.height) * 0.35,
    g.width / 2,
    g.height * 0.5,
    Math.hypot(g.width, g.height) * 0.62
  );
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(45,24,10,.5)');
  x.fillStyle = v;
  x.fillRect(0, 0, g.width, g.height);
  return g;
}

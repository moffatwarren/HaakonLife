// Haakon After Hours' pictures: the walls, floors and ceilings (textures), the monsters, what you
// pick up and what stands about (sprites), and your weapons as you hold them. All of it is painted
// here in code, one pixel at a time, on one palette of no more than 1023 colours, so AfterHoursGame in
// js/game.js can darken any of it for distance and shadow with a table (shades) instead of working
// each pixel out. A picture is { w, h, px }, px a colour's place in the palette for each pixel, left to
// right and top to bottom, 0 for see-through.
//
// Walls and floors are 64 pixels to a cell (a cell is a person's width or so), and so are the sprites,
// so a monster in front of you is drawn at the same size as the wall behind it. A wall's picture can
// be taller than a cell: its bottom row goes at the floor and it repeats up from there (DOOR_H and the
// steps' faces go by their own rules: see "the 3D view" in js/game.js). Weapons are drawn a picture
// pixel to a screen pixel, at the bottom of the view.
//
// The look is the rest of the game's: flat colours with a shade and a highlight, the light from the
// top left, and a 2-pixel dark outline round anything that stands on its own.
//
// Painting it all takes a moment, so it waits until the game is first opened:
//
//   const { TEX, SPRITES } = AfterArt.load()
//   TEX[name]                // a wall's or a floor's picture
//   SPRITES[name]            // a sprite's frames (see below), each with its picture's own w and h
//   AfterArt.weapons(skin, shirt)  // your weapons' frames, in your own hands and sleeves
//   AfterArt.fromRGBA(px, w, h)    // a picture from somewhere else's colours (a character, in a deathmatch)
//   AfterArt.shades          // 32 rows of AfterArt.MAX colours, from full light to dark, as 0xAABBGGRR
//   AfterArt.rgb(i)          // a palette colour as [r, g, b]
window.AfterArt = (function () {
  // ---------- the palette ----------
  // (0 is see-through. A colour marked glow is its own light, and keeps its brightness in the dark:
  // lamps, screens, LEDs, the exit sign.)
  const MAX = 1024, PAL = [[0, 0, 0]], GLOW = [false], seen = new Map();
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const toHex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  function ix(h, glow) {
    const key = h + (glow ? '!' : '');
    let i = seen.get(key);
    if (i !== undefined) return i;
    if (PAL.length >= MAX) { // (full: the nearest one already in it)
      const c = hex(h);
      let best = 1, bd = Infinity;
      for (let k = 1; k < PAL.length; k++) {
        const d = (PAL[k][0] - c[0]) ** 2 + (PAL[k][1] - c[1]) ** 2 + (PAL[k][2] - c[2]) ** 2;
        if (d < bd && GLOW[k] === !!glow) { bd = d; best = k; }
      }
      seen.set(key, best);
      return best;
    }
    i = PAL.length;
    PAL.push(hex(h)); GLOW.push(!!glow); seen.set(key, i);
    return i;
  }
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, k) => v + (y[k] - v) * t)); };
  const dark = (h, t) => mix(h, '#101018', t), light = (h, t) => mix(h, '#ffffff', t);
  const INK = '#181820';

  // ---------- painting ----------
  const pic = (w, h) => ({ w, h, px: new Uint16Array(w * h) });
  const col = (c) => (typeof c === 'number' ? c : ix(c));
  function rect(p, x, y, w, h, c) {
    c = col(c);
    const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y)), x1 = Math.min(p.w, Math.round(x + w)), y1 = Math.min(p.h, Math.round(y + h));
    for (let yy = y0; yy < y1; yy++) p.px.fill(c, yy * p.w + x0, yy * p.w + x1);
  }
  const dot = (p, x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < p.w && y < p.h) p.px[y * p.w + x] = col(c); };
  function ellipse(p, cx, cy, rx, ry, c) {
    c = col(c);
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) dot(p, x, y, c);
      }
  }
  const disc = (p, cx, cy, r, c) => ellipse(p, cx, cy, r, r, c);
  function line(p, x0, y0, x1, y1, c, w = 1) {
    c = col(c);
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let k = 0; k <= n; k++) {
      const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n;
      if (w <= 1) dot(p, Math.floor(x), Math.floor(y), c); else rect(p, Math.floor(x - w / 2 + 0.5), Math.floor(y - w / 2 + 0.5), w, w, c);
    }
  }
  // a shape with corners at pts ([x, y, x, y, ...]), filled
  function poly(p, pts, c) {
    c = col(c);
    let y0 = Infinity, y1 = -Infinity;
    for (let k = 1; k < pts.length; k += 2) { y0 = Math.min(y0, pts[k]); y1 = Math.max(y1, pts[k]); }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const xs = [], yc = y + 0.5;
      for (let k = 0; k < pts.length; k += 2) {
        const ax = pts[k], ay = pts[k + 1], bx = pts[(k + 2) % pts.length], by = pts[(k + 3) % pts.length];
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + (yc - ay) / (by - ay) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) dot(p, x, y, c);
    }
  }
  // a box with its top and left edges lit and its bottom and right ones shaded
  function bevel(p, x, y, w, h, base, hi, lo) {
    rect(p, x, y, w, h, base);
    rect(p, x, y, w, 1, hi); rect(p, x, y, 1, h, hi);
    rect(p, x, y + h - 1, w, 1, lo); rect(p, x + w - 1, y, 1, h, lo);
  }
  // seeded random numbers, so a picture is the same every time
  function seeded(s) { return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  // n flecks of colour c over a box
  function speck(p, x, y, w, h, c, n, rand) { for (let k = 0; k < n; k++) dot(p, x + Math.floor(rand() * w), y + Math.floor(rand() * h), c); }
  // a 2-pixel outline round everything that isn't see-through, rounded at the corners
  const RING = [];
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if ((i || j) && Math.abs(i) + Math.abs(j) <= 3) RING.push(i, j);
  function outline(p, c = INK) {
    c = col(c);
    const w = p.w, h = p.h, was = p.px.slice(), out = p.px;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!was[y * w + x]) continue;
        // (inside a shape, all round it is filled already)
        if (x > 1 && y > 1 && x < w - 2 && y < h - 2 && was[y * w + x - 2] && was[y * w + x + 2] && was[(y - 2) * w + x] && was[(y + 2) * w + x]) continue;
        for (let k = 0; k < RING.length; k += 2) {
          const xx = x + RING[k], yy = y + RING[k + 1];
          if (xx >= 0 && yy >= 0 && xx < w && yy < h && !was[yy * w + xx]) out[yy * w + xx] = c;
        }
      }
    return p;
  }
  // the same picture flipped left to right
  function flip(p) {
    const q = pic(p.w, p.h);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) q.px[y * p.w + x] = p.px[y * p.w + p.w - 1 - x];
    return Object.assign(q, { oy: p.oy });
  }
  // p squashed to k of its height
  function squash(p, k) {
    const h = Math.max(1, Math.round(p.h * k)), q = pic(p.w, h);
    for (let y = 0; y < h; y++) { const sy = Math.min(p.h - 1, Math.floor((y + 0.5) / k)); q.px.set(p.px.subarray(sy * p.w, sy * p.w + p.w), y * p.w); }
    return q;
  }
  // p turned by a (radians, clockwise) about its point (cx, cy), laid over q with that point at (tx, ty)
  function turnOnto(q, p, a, cx, cy, tx, ty) {
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let y = 0; y < q.h; y++)
      for (let x = 0; x < q.w; x++) {
        const dx = x + 0.5 - tx, dy = y + 0.5 - ty, sx = Math.floor(cx + dx * ca + dy * sa), sy = Math.floor(cy - dx * sa + dy * ca);
        if (sx < 0 || sy < 0 || sx >= p.w || sy >= p.h) continue;
        const c = p.px[sy * p.w + sx];
        if (c) q.px[y * q.w + x] = c;
      }
  }
  // p laid over q at x, y (see-through stays see-through)
  function stamp(q, p, x, y) {
    for (let yy = 0; yy < p.h; yy++)
      for (let xx = 0; xx < p.w; xx++) {
        const c = p.px[yy * p.w + xx];
        if (c) dot(q, x + xx, y + yy, c);
      }
  }
  // Little letters, 3 across and 5 down, for signs.
  const F3 = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
    F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', K: '101101110101101',
    L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
    R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010',
    W: '101101111111101', X: '101101010101101', Y: '101101010010010', ' ': '000000000000000', '!': '010010010000010',
  };
  function word(p, x, y, str, c, k = 1) {
    for (const ch of str) {
      const g = F3[ch] || F3[' '];
      for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '1') rect(p, x + i * k, y + j * k, k, k, c);
      x += 4 * k;
    }
  }

  const TEX = {}, SPRITES = {};
  function paint() {
    // ---------- walls ----------
    // (each takes its picture's height, in pixels: 64 for a cell)
    // Plain painted drywall, with a rubber baseboard: the hallway and the offices.
    function drywall(h = 64, paint = '#d8d0bc') {
      const p = pic(64, h), rand = seeded(11);
      rect(p, 0, 0, 64, h, paint);
      speck(p, 0, 0, 64, h - 6, dark(paint, 0.06), 90, rand);
      speck(p, 0, 0, 64, h - 6, light(paint, 0.2), 60, rand);
      rect(p, 0, h - 6, 64, 6, '#4a4650'); rect(p, 0, h - 6, 64, 1, '#6a6670');
      return p;
    }
    TEX.drywall = drywall();
    // the boardroom's wood panelling: two raised panels to a cell, a rail, and a skirting board
    function panel(h = 80) {
      const p = pic(64, h), rand = seeded(5), W = '#9a6434', WL = '#b8804c', WD = '#6a4428';
      rect(p, 0, 0, 64, h, W);
      for (let k = 0; k < 40; k++) { const y = Math.floor(rand() * h); rect(p, Math.floor(rand() * 64), y, 4 + Math.floor(rand() * 12), 1, rand() < 0.5 ? WD : WL); }
      for (const x of [0, 32]) {
        // a raised panel: lit along its top and left
        rect(p, x + 4, 6, 24, h - 38, mix(W, WL, 0.3));
        rect(p, x + 4, 6, 24, 1, '#d8a068'); rect(p, x + 4, 6, 1, h - 38, '#d8a068');
        rect(p, x + 4, h - 33, 24, 1, WD); rect(p, x + 27, 6, 1, h - 38, WD);
        rect(p, x, 0, 2, h, WD); rect(p, x + 2, 0, 1, h, WL);
      }
      rect(p, 0, h - 28, 64, 4, '#7a4a28'); rect(p, 0, h - 28, 64, 1, '#c89058'); // the rail
      for (const x of [0, 32]) { rect(p, x + 4, h - 20, 24, 8, mix(W, WL, 0.3)); rect(p, x + 4, h - 20, 24, 1, '#d8a068'); rect(p, x + 4, h - 13, 24, 1, WD); }
      rect(p, 0, h - 7, 64, 7, '#4a2c18'); rect(p, 0, h - 7, 64, 1, '#8a5a32'); // the skirting
      return p;
    }
    TEX.panel = panel();
    // the secret door in the panelling: the bottom of a panel, with a crack round one panel
    TEX.panelodd = (() => {
      const s = TEX.panel, p = pic(64, 64);
      p.px.set(s.px.subarray((s.h - 64) * 64));
      line(p, 33, 0, 33, 63, '#1a0c06'); line(p, 63, 0, 63, 63, '#1a0c06');
      rect(p, 34, 0, 28, 1, '#2a1408');
      return p;
    })();
    // the air handling gear along the boardroom's top wall: a casing with a fan's guard, louvres under it
    TEX.ahu = (() => {
      const p = pic(64, 80), S = '#9aa4b0', SL = '#c8d0dc', SD = '#5c6470';
      bevel(p, 0, 0, 64, 80, S, SL, SD);
      for (let y = 4; y < 76; y += 18) for (const x of [3, 60]) disc(p, x, y, 1.2, SD);
      // the fan's guard: rings and spokes over dark blades
      disc(p, 32, 26, 22, SD); disc(p, 32, 26, 20, '#2a3038');
      for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; poly(p, [32, 26, 32 + Math.cos(a) * 18, 26 + Math.sin(a) * 18, 32 + Math.cos(a + 0.6) * 18, 26 + Math.sin(a + 0.6) * 18], '#58606c'); }
      disc(p, 32, 26, 4, SL);
      for (const r of [8, 13, 18]) for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2; dot(p, 32 + Math.cos(a) * r, 26 + Math.sin(a) * r, '#808894'); }
      // louvres
      for (let y = 52; y < 74; y += 4) { rect(p, 6, y, 52, 2, SD); rect(p, 6, y, 52, 1, '#3a4048'); }
      rect(p, 0, 48, 64, 1, SD); rect(p, 0, 49, 64, 1, SL);
      rect(p, 46, 4, 14, 5, '#f08020'); rect(p, 46, 4, 14, 1, '#ffb060'); // a warning plate
      return p;
    })();
    // the big TV on the boardroom's right wall, in two halves, showing this game's title
    function tvHalf(right) {
      const p = panel(80), y0 = 18, y1 = 58;
      // bezel, then the screen (it's lit: glow)
      rect(p, right ? 0 : 6, y0, right ? 58 : 58, y1 - y0, '#101014');
      rect(p, right ? 0 : 9, y0 + 3, right ? 55 : 55, y1 - y0 - 6, ix('#182848', true));
      const G1 = ix('#f0b030', true), G2 = ix('#ffe080', true);
      if (!right) { word(p, 14, y0 + 10, 'AFTER', G1, 2); rect(p, 14, y0 + 23, 40, 1, G2); word(p, 34, y0 + 27, 'PRESS', ix('#c8d0f0', true)); }
      else { word(p, 2, y0 + 10, 'HOURS', G1, 2); rect(p, 2, y0 + 23, 40, 1, G2); word(p, 2, y0 + 27, 'START', ix('#c8d0f0', true)); }
      rect(p, right ? 0 : 6, y1, right ? 58 : 58, 2, '#28282e');
      return p;
    }
    TEX.tv1 = tvHalf(false); TEX.tv2 = tvHalf(true);
    // the lunch room's walls: cream paint over a tiled dado
    TEX.lunchwall = (() => {
      const p = pic(64, 96), rand = seeded(9);
      rect(p, 0, 0, 64, 96, '#ecdcaa'); speck(p, 0, 0, 64, 56, '#dccb98', 80, rand);
      for (let y = 58; y < 92; y += 8) for (let x = 0; x < 64; x += 8) bevel(p, x, y, 8, 8, '#88c0b8', '#b8e0d8', '#5a9088');
      rect(p, 0, 55, 64, 3, '#5a9088'); rect(p, 0, 55, 64, 1, '#b8e0d8');
      rect(p, 0, 92, 64, 4, '#3a5a58');
      return p;
    })();
    // the kitchen: tiles over the counter, then cupboards (its bottom row sits on the counter)
    TEX.cupboards = (() => {
      const p = pic(64, 96);
      rect(p, 0, 0, 64, 96, '#ecdcaa');
      for (let y = 74; y < 96; y += 6) for (let x = (y / 6) % 2 ? 0 : -3; x < 64; x += 6) bevel(p, x, y, 6, 6, '#e8eef0', '#ffffff', '#a8b4bc');
      for (const x of [1, 33]) {
        bevel(p, x, 20, 30, 50, '#f2eadc', '#ffffff', '#b0a490');
        rect(p, x + 3, 23, 24, 44, '#e6dcc8'); rect(p, x + 3, 23, 24, 1, '#c8bca4');
        rect(p, x === 1 ? x + 24 : x + 3, 58, 3, 8, '#8890a0'); rect(p, x === 1 ? x + 24 : x + 3, 58, 1, 8, '#c8ccd8');
      }
      rect(p, 0, 16, 64, 4, '#d8ccb0'); rect(p, 0, 70, 64, 3, '#8a7a60');
      return p;
    })();
    // the fridge (a secret door: it slides up into the ceiling)
    TEX.fridge = (() => {
      const p = pic(64, 64);
      rect(p, 0, 0, 64, 64, '#ecdcaa');
      bevel(p, 6, 0, 52, 64, '#e4e8ec', '#ffffff', '#a0a8b4');
      rect(p, 6, 20, 52, 2, '#808894');
      rect(p, 50, 6, 3, 10, '#a0a8b4'); rect(p, 50, 26, 3, 24, '#a0a8b4'); rect(p, 50, 26, 1, 24, '#ffffff');
      // a note on it: DO NOT EAT, and a magnet or two
      bevel(p, 16, 30, 18, 14, '#f8f0a0', '#ffffff', '#d0c060');
      for (const y of [33, 36, 39]) rect(p, 18, y, 13, 1, '#5060a0');
      disc(p, 25, 30, 2, '#e04040'); disc(p, 40, 10, 2.5, '#40a0e0'); disc(p, 15, 10, 2, '#40c060');
      return p;
    })();
    // your Secret Lair: dark brick, with a strip of light along the top
    TEX.lairwall = (() => {
      const p = pic(64, 80), rand = seeded(21);
      rect(p, 0, 0, 64, 80, '#2a1c38');
      for (let y = 8; y < 74; y += 8) {
        for (let x = (y / 8) % 2 ? -8 : 0; x < 64; x += 16) { rect(p, x + 1, y + 1, 14, 6, mix('#4a2c58', '#3a2448', rand())); rect(p, x + 1, y + 1, 14, 1, '#5a3c68'); }
      }
      rect(p, 0, 2, 64, 3, ix('#ff50c0', true)); rect(p, 0, 3, 64, 1, ix('#ffb0e8', true));
      rect(p, 0, 74, 64, 6, '#140c1c');
      return p;
    })();
    // the edge of a door's cell, inside the doorway: a steel frame
    TEX.doorjamb = (() => {
      const p = pic(64, 64);
      rect(p, 0, 0, 64, 64, '#8890a0');
      for (let x = 0; x < 64; x += 16) { rect(p, x, 0, 2, 64, '#5c6470'); rect(p, x + 2, 0, 1, 64, '#c8ccd8'); }
      return p;
    })();
    // an office door: light wood, a strip of glass, a handle
    function door(paint, stripe) {
      const p = pic(64, 64), rand = seeded(3);
      rect(p, 0, 0, 64, 64, '#8890a0'); rect(p, 0, 0, 4, 64, '#5c6470'); rect(p, 60, 0, 4, 64, '#5c6470');
      bevel(p, 4, 0, 56, 64, paint, light(paint, 0.35), dark(paint, 0.35));
      if (!stripe) for (let k = 0; k < 30; k++) rect(p, 5 + Math.floor(rand() * 54), Math.floor(rand() * 64), 1, 3 + Math.floor(rand() * 8), dark(paint, 0.15));
      return p;
    }
    TEX.door = (() => {
      const p = door('#c89058');
      bevel(p, 14, 8, 8, 30, '#2a3a58', '#6890e0', '#182030'); line(p, 15, 30, 20, 12, '#4a6a98');
      rect(p, 48, 32, 8, 3, '#c8ccd8'); rect(p, 48, 32, 8, 1, '#f8f8f8'); disc(p, 50, 34, 2, '#8890a0');
      return p;
    })();
    // the server room's door: grey steel, a red stripe, and a fob reader with its red light
    TEX.reddoor = (() => {
      const p = door('#9098a8', true);
      rect(p, 4, 20, 56, 6, '#c02828'); rect(p, 4, 20, 56, 1, '#f06060');
      word(p, 9, 8, 'SERVER', '#202028');
      bevel(p, 46, 32, 8, 12, '#303038', '#606068', '#101014'); rect(p, 48, 34, 4, 2, ix('#ff3030', true));
      rect(p, 40, 36, 4, 2, '#c8ccd8');
      return p;
    })();
    // the security office's door: grey steel, a blue stripe, and a fob reader with its blue light
    TEX.bluedoor = (() => {
      const p = door('#9098a8', true);
      rect(p, 4, 20, 56, 6, '#2858c0'); rect(p, 4, 20, 56, 1, '#6098ff');
      word(p, 8, 8, 'OFFICE', '#202028');
      bevel(p, 46, 32, 8, 12, '#303038', '#606068', '#101014'); rect(p, 48, 34, 4, 2, ix('#4090ff', true));
      rect(p, 40, 36, 4, 2, '#c8ccd8');
      return p;
    })();
    // a service shortcut door, opened by a switch: steel with hazard stripes along the bottom
    TEX.servicedoor = (() => {
      const p = door('#7c8490', true);
      word(p, 11, 10, 'ACCESS', '#202028');
      bevel(p, 8, 28, 48, 5, '#c8ccd8', '#f8f8f8', '#8890a0');
      rect(p, 4, 48, 56, 10, '#282830');
      for (let x = 4; x < 60; x += 12) poly(p, [x, 58, x + 6, 58, Math.min(60, x + 10), 48, Math.min(60, x + 4), 48], '#e8b820');
      return p;
    })();
    // the stairwell's door: steel, a little wired glass window, a push bar
    TEX.stairdoor = (() => {
      const p = door('#6c8a6c', true);
      bevel(p, 22, 8, 20, 14, '#2a3a48', '#5a7088', '#182028');
      for (let k = 0; k < 4; k++) { line(p, 22 + k * 6, 8, 22 + k * 6 + 6, 22, '#4a5a68'); line(p, 28 + k * 6, 8, 22 + k * 6, 22, '#4a5a68'); }
      bevel(p, 8, 34, 48, 5, '#c8ccd8', '#f8f8f8', '#8890a0');
      word(p, 14, 50, 'STAIRS', '#1a2a1a');
      return p;
    })();
    // the fitness room: cool grey walls with a bright athletic stripe and a high mirror panel
    TEX.gymwall = (() => {
      const p = pic(64, 80), rand = seeded(19);
      rect(p, 0, 0, 64, 80, '#c8ced6');
      speck(p, 0, 0, 64, 72, '#b8bec6', 70, rand);
      bevel(p, 4, 10, 56, 36, '#90b4c8', '#d0e8f4', '#5c7c90');
      line(p, 10, 42, 28, 14, '#c0e0f0', 2); line(p, 20, 42, 34, 20, '#d8f0fc', 1);
      rect(p, 0, 50, 64, 5, '#2c68a8'); rect(p, 0, 50, 64, 1, '#68a4e0');
      rect(p, 0, 55, 64, 2, '#f08020');
      rect(p, 0, 74, 64, 6, '#343840'); rect(p, 0, 74, 64, 1, '#5a606c');
      return p;
    })();
    // the fitness room's lockers: two blue-grey steel lockers per cell, with vents and handles
    function lockers(ajar) {
      const p = pic(64, 80);
      rect(p, 0, 0, 64, 80, '#c8ced6');
      rect(p, 0, 12, 64, 68, '#384658');
      for (const [k, x] of [[0, 2], [1, 33]]) {
        bevel(p, x, 14, 29, 64, '#5a7290', '#88a0bc', '#384a60');
        for (let y = 20; y < 30; y += 3) rect(p, x + 6, y, 17, 1, '#2a3648');
        for (let y = 64; y < 72; y += 3) rect(p, x + 6, y, 17, 1, '#2a3648');
        rect(p, x + 23, 42, 3, 8, '#c8ccd8'); rect(p, x + 23, 42, 1, 8, '#ffffff');
        if (ajar && k === 1) {
          // slightly cracked open with a hanging red padlock
          rect(p, x, 14, 3, 64, '#141820');
          rect(p, x + 21, 47, 5, 5, '#d03030'); rect(p, x + 22, 44, 3, 3, '#c8ccd8');
        }
      }
      return p;
    }
    TEX.lockers = lockers(false);
    TEX.lockerodd = (() => {
      const s = lockers(true), p = pic(64, 64);
      p.px.set(s.px.subarray((s.h - 64) * 64));
      return p;
    })();
    // First Aid Station 170: clean bright wall with a green first-aid cross and sign
    TEX.firstaidwall = (() => {
      const p = drywall(64, '#e4ece8');
      bevel(p, 12, 10, 40, 28, '#f8faf8', '#ffffff', '#a0b4a8');
      rect(p, 28, 14, 8, 20, '#28a048'); rect(p, 22, 20, 20, 8, '#28a048');
      rect(p, 14, 42, 36, 9, '#28a048'); word(p, 16, 44, 'FIRSTAID', '#f8fff8');
      return p;
    })();
    // reception: big slabs of cream marble (160px tall so the vaulted atrium never repeats the baseboard)
    function marble(w, h, seed) {
      const p = pic(w, h), rand = seeded(seed);
      rect(p, 0, 0, w, h, '#e8e0d0');
      speck(p, 0, 0, w, h, '#d8cebc', w * h / 12, rand);
      for (let k = 0; k < 5; k++) {
        let x = rand() * w, y = rand() * h;
        for (let n = 0; n < 40; n++) { dot(p, x, y, '#b8b0a4'); x += rand() * 2 - 0.6; y += rand() * 2 - 0.4; }
      }
      return p;
    }
    TEX.marblewall = (() => {
      const p = marble(64, 192, 13);
      for (const y of [47, 95, 143]) rect(p, 0, y, 64, 1, '#a8a094');
      rect(p, 0, 0, 1, 192, '#a8a094'); rect(p, 32, 0, 1, 192, '#a8a094');
      rect(p, 0, 36, 64, 4, '#c08818'); rect(p, 0, 36, 64, 1, '#f0c850');
      rect(p, 0, 184, 64, 8, '#3a3430'); rect(p, 0, 184, 64, 1, '#6a625a');
      return p;
    })();
    TEX.marbleside = (() => { const p = marble(64, 16, 31); rect(p, 0, 0, 64, 2, '#f8f4ec'); rect(p, 0, 15, 64, 1, '#a8a094'); return p; })();
    // the Hall of Fame board, on reception's left wall: a header and rows of names
    TEX.fame = (() => {
      const p = marble(64, 96, 13), rand = seeded(17);
      rect(p, 0, 0, 1, 96, '#a8a094'); rect(p, 32, 0, 1, 96, '#a8a094'); rect(p, 0, 47, 64, 1, '#a8a094');
      rect(p, 0, 88, 64, 8, '#3a3430'); rect(p, 0, 88, 64, 1, '#6a625a');
      bevel(p, 2, 14, 60, 66, '#5a3420', '#8a5a32', '#2a1408');
      rect(p, 5, 17, 54, 60, '#1c2a3c');
      rect(p, 5, 17, 54, 9, '#c08818'); word(p, 9, 19, 'FAME', '#2a1408');
      for (let y = 30; y < 74; y += 5) { const w = 18 + Math.floor(rand() * 22); rect(p, 8, y, w, 2, '#e8e0d0'); rect(p, 50, y, 6, 2, '#f0b030'); }
      return p;
    })();
    // the glass front doors, and the snowy night outside
    TEX.glassdoors = (() => {
      const p = pic(64, 96), rand = seeded(23);
      rect(p, 0, 0, 64, 96, '#9aa4b0');
      rect(p, 4, 4, 56, 88, ix('#0c1830', true));
      for (let k = 0; k < 40; k++) dot(p, 5 + rand() * 54, 5 + rand() * 86, ix('#c8d8f0', true));
      rect(p, 4, 70, 56, 22, ix('#d8e4f0', true)); // snow on the ground outside
      disc(p, 44, 22, 3, ix('#ffe8a0', true)); rect(p, 43, 25, 2, 45, '#202830');
      rect(p, 0, 0, 4, 96, '#c8ccd8'); rect(p, 60, 0, 4, 96, '#5c6470'); rect(p, 30, 0, 4, 96, '#8890a0');
      rect(p, 22, 44, 6, 3, '#c8ccd8'); rect(p, 36, 44, 6, 3, '#c8ccd8');
      rect(p, 0, 92, 64, 4, '#5c6470');
      return p;
    })();
    // the server room: painted block, with a cable tray along the top
    TEX.serverwall = (() => {
      const p = pic(64, 64);
      rect(p, 0, 0, 64, 64, '#4a5468');
      for (let y = 0; y < 64; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < 64; x += 32) { rect(p, x + 1, y + 1, 30, 14, '#56607a'); rect(p, x + 1, y + 1, 30, 1, '#6a7490'); }
      rect(p, 0, 2, 64, 6, '#2a3040'); for (let x = 2; x < 64; x += 6) rect(p, x, 3, 3, 4, ['#e04040', '#4080e0', '#f0c040', '#40c060'][(x / 6) % 4 | 0]);
      rect(p, 0, 58, 64, 6, '#20242e');
      return p;
    })();
    // a rack of servers, with their lights on
    TEX.racks = (() => {
      const p = pic(64, 64), rand = seeded(41);
      rect(p, 0, 0, 64, 64, '#18181e'); rect(p, 0, 0, 3, 64, '#3a3a44'); rect(p, 61, 0, 3, 64, '#3a3a44');
      for (let y = 2; y < 62; y += 6) {
        bevel(p, 4, y, 56, 5, '#2a2a34', '#44444e', '#101014');
        for (let x = 7; x < 30; x += 4) if (rand() < 0.7) dot(p, x, y + 2, ix(['#40ff70', '#40ff70', '#ffb030', '#50a0ff'][Math.floor(rand() * 4)], true));
        rect(p, 36, y + 1, 20, 3, '#202028');
        for (let x = 37; x < 55; x += 2) dot(p, x, y + 2, '#3a3a46');
      }
      return p;
    })();
    // the switch by the server room's door: a lever in a box, down and red, or up and green
    function lever(base, on) {
      const p = Object.assign(pic(64, 64), { px: base.px.slice() });
      bevel(p, 20, 18, 24, 32, '#c8c4b8', '#f0ece0', '#8a867c');
      rect(p, 30, 22, 4, 24, '#303038');
      const y = on ? 22 : 38;
      rect(p, 26, y, 12, 6, on ? '#40a050' : '#c03030'); rect(p, 26, y, 12, 1, on ? '#80e090' : '#f06060');
      rect(p, 29, 52, 6, 3, ix(on ? '#40ff70' : '#ff3030', true));
      return p;
    }
    TEX.switch = lever(TEX.serverwall, false); TEX.switchon = lever(TEX.serverwall, true);
    // the stairwell: painted concrete block
    TEX.block = (() => {
      const p = pic(64, 64), rand = seeded(55);
      rect(p, 0, 0, 64, 64, '#8a8e94');
      for (let y = 0; y < 64; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < 64; x += 32) {
        rect(p, x + 1, y + 1, 30, 14, '#b4b8bc'); rect(p, x + 1, y + 1, 30, 1, '#d0d4d8'); rect(p, x + 1, y + 1, 1, 14, '#c4c8cc');
        speck(p, x + 2, y + 2, 28, 12, '#a0a4a8', 14, rand);
      }
      return p;
    })();
    // the way out, at the top of the stairs: a lever under a lit EXIT sign
    function exitSwitch(on) {
      const p = lever(TEX.block, on);
      bevel(p, 16, 4, 32, 11, '#202020', '#404040', '#000000');
      rect(p, 18, 6, 28, 7, ix(on ? '#40ff70' : '#30d060', true));
      word(p, 24, 7, 'EXIT', ix('#f0fff0', true));
      return p;
    }
    TEX.exit = exitSwitch(false); TEX.exiton = exitSwitch(true);
    // the faces of steps, tables, desks and counters
    TEX.stepfront = (() => { const p = pic(64, 16); rect(p, 0, 0, 64, 16, '#9a9ea4'); rect(p, 0, 0, 64, 3, '#f0c020'); rect(p, 0, 3, 64, 1, '#5a5e64'); speck(p, 0, 4, 64, 12, '#868a90', 40, seeded(7)); return p; })();
    TEX.tableside = (() => { const p = pic(64, 29); rect(p, 0, 0, 64, 29, '#3a2010'); rect(p, 0, 0, 64, 5, '#6a3c1c'); rect(p, 0, 0, 64, 1, '#a86c3c'); rect(p, 0, 5, 64, 2, '#1c1008'); rect(p, 0, 26, 64, 3, '#24140a'); return p; })();
    TEX.deskside = (() => { const p = pic(64, 29); rect(p, 0, 0, 64, 29, '#8890a0'); rect(p, 0, 0, 64, 3, '#c8ccd8'); rect(p, 0, 3, 64, 1, '#5c6470'); rect(p, 0, 26, 64, 3, '#4a4650'); return p; })();
    TEX.cabinet = (() => {
      const p = pic(64, 35);
      rect(p, 0, 0, 64, 35, '#d8ccb0'); rect(p, 0, 0, 64, 3, '#5a5248'); rect(p, 0, 3, 64, 1, '#8a8070');
      for (const x of [2, 34]) { bevel(p, x, 6, 28, 23, '#ece2cc', '#ffffff', '#b0a48c'); rect(p, x === 2 ? x + 23 : x + 3, 9, 2, 8, '#8890a0'); }
      rect(p, 0, 31, 64, 4, '#3a342c');
      return p;
    })();
    TEX.frontdesk = (() => {
      const p = pic(64, 32);
      rect(p, 0, 0, 64, 32, '#6a3c1c');
      for (let x = 0; x < 64; x += 8) { rect(p, x, 4, 1, 26, '#4a2810'); rect(p, x + 1, 4, 1, 26, '#8a5a32'); }
      rect(p, 0, 0, 64, 4, '#e8e0d0'); rect(p, 0, 0, 64, 1, '#ffffff'); rect(p, 0, 12, 64, 3, '#c08818'); rect(p, 0, 28, 64, 4, '#2a1408');
      return p;
    })();
    // waist-high cubicle partition, interior window sill, and the stairwell balcony parapet
    TEX.cubewall = (() => {
      const p = pic(64, 34), rand = seeded(45);
      rect(p, 0, 0, 64, 3, '#98a0ac'); rect(p, 0, 0, 64, 1, '#d0d6e0'); rect(p, 0, 3, 64, 1, '#4c5460');
      rect(p, 0, 4, 64, 26, '#4c6088');
      speck(p, 0, 4, 64, 26, '#3c4e72', 140, rand); speck(p, 0, 4, 64, 26, '#6478a0', 90, rand);
      rect(p, 0, 4, 2, 26, '#707884'); rect(p, 62, 4, 2, 26, '#707884');
      rect(p, 0, 30, 64, 4, '#3a3e48');
      return p;
    })();
    TEX.winsill = (() => {
      const p = pic(64, 26), rand = seeded(47);
      rect(p, 0, 0, 64, 3, '#b8804c'); rect(p, 0, 0, 64, 1, '#e8b880'); rect(p, 0, 3, 64, 1, '#5a3818');
      rect(p, 0, 4, 64, 18, '#c8c0ac'); speck(p, 0, 4, 64, 18, '#b4ac98', 50, rand);
      rect(p, 0, 22, 64, 4, '#4a4650');
      return p;
    })();
    TEX.balcony = (() => {
      const p = pic(64, 128), rand = seeded(49);
      rect(p, 0, 0, 64, 4, '#c08818'); rect(p, 0, 0, 64, 1, '#f8d868'); rect(p, 0, 4, 64, 2, '#5a4010');
      rect(p, 0, 6, 64, 116, '#c8c2b4');
      for (let y = 6; y < 120; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < 64; x += 32) {
        rect(p, x + 1, y + 1, 30, 14, '#dcd6c8'); rect(p, x + 1, y + 1, 30, 1, '#ece8dc');
        speck(p, x + 2, y + 2, 28, 12, '#beb8aa', 12, rand);
      }
      rect(p, 0, 122, 64, 6, '#3a3430'); rect(p, 0, 122, 64, 1, '#6a625a');
      return p;
    })();

    // ---------- the 2nd floor's walls ----------
    // a window in an outside wall: the snowy night, the lights still on across the road, and the sill
    TEX.nightwindow = (() => {
      const p = drywall(64), rand = seeded(111);
      bevel(p, 4, 6, 56, 45, '#a8b0bc', '#d8dee8', '#6a7280');
      rect(p, 7, 9, 50, 39, ix('#0a1428', true));
      rect(p, 12, 29, 18, 19, ix('#141c30', true)); rect(p, 36, 25, 20, 23, ix('#121a2c', true));
      for (let y = 32; y < 46; y += 4) for (let x = 14; x < 28; x += 4) if (rand() < 0.45) rect(p, x, y, 2, 2, ix('#ffd890', true));
      for (let y = 28; y < 46; y += 4) for (let x = 38; x < 54; x += 4) if (rand() < 0.35) rect(p, x, y, 2, 2, ix('#ffe8b0', true));
      for (let k = 0; k < 26; k++) dot(p, 8 + rand() * 48, 10 + rand() * 34, ix(rand() < 0.5 ? '#d8e4f8' : '#8090b0', true));
      rect(p, 7, 45, 50, 3, ix('#c8d4e4', true)); // (snow on the ledge outside)
      rect(p, 31, 9, 2, 39, '#8890a0');
      rect(p, 2, 51, 60, 4, '#c8c0ac'); rect(p, 2, 51, 60, 1, '#ece4d0'); rect(p, 2, 54, 60, 1, '#8a8270');
      return p;
    })();
    // the door down to the ground floor at the bottom of the stairwell, which is jammed (the wall's two
    // and a half cells tall there, so the block goes on up over it)
    TEX.stairwall = (() => {
      const p = pic(64, 160), b = TEX.block;
      for (let y = 0; y < 160; y++) { const v = ((y + 32) % 64) * 64; p.px.set(b.px.subarray(v, v + 64), y * 64); }
      stamp(p, TEX.stairdoor, 0, 96);
      return p;
    })();
    // a loose panel low down in the stairwell's block wall (a secret door)
    TEX.blockodd = (() => {
      const p = Object.assign(pic(64, 64), { px: TEX.block.px.slice() });
      rect(p, 10, 14, 44, 1, '#3a3e44'); rect(p, 10, 14, 1, 50, '#3a3e44'); rect(p, 53, 14, 1, 50, '#3a3e44');
      rect(p, 11, 15, 42, 1, '#e0e4e8');
      rect(p, 46, 38, 3, 2, '#5a5e64');
      return p;
    })();
    // cardboard boxes, stacked up to the ceiling (odd: one pushed aside a little, a secret door)
    function boxes(odd) {
      const p = pic(64, 64), rand = seeded(113);
      rect(p, 0, 0, 64, 64, '#2a1e14');
      const box = (x, y, w, h) => {
        const c = mix('#b88850', '#c89a60', rand());
        bevel(p, x, y, w, h, c, light(c, 0.25), dark(c, 0.3));
        rect(p, x + (w >> 1) - 2, y, 4, h - 1, mix(c, '#d8c090', 0.5));
        if (rand() < 0.6) { rect(p, x + 3, y + 4, 9, 6, '#f0ece0'); rect(p, x + 4, y + 6, 6, 1, '#6a6a74'); rect(p, x + 4, y + 8, 4, 1, '#6a6a74'); }
      };
      box(1, 34, 30, 29); box(33, 36, 30, 27); box(34, 6, 28, 29);
      if (odd) { box(5, 5, 26, 28); rect(p, 1, 3, 4, 30, '#0c0806'); } else box(2, 3, 29, 30);
      return p;
    }
    TEX.boxes = boxes(false); TEX.boxesodd = boxes(true);
    // the copy room's photocopiers, along the wall: a lid, a panel with its little screen, and drawers
    TEX.copiers = (() => {
      const p = drywall(64);
      bevel(p, 4, 18, 56, 46, '#d8d4c8', '#f4f0e4', '#9a968a');
      bevel(p, 2, 12, 60, 7, '#c8c4b8', '#e8e4d8', '#8a867c');
      rect(p, 40, 21, 17, 9, '#3a3a44'); rect(p, 42, 23, 9, 5, ix('#60e090', true)); rect(p, 53, 23, 2, 2, ix('#ff8030', true));
      rect(p, 8, 22, 26, 5, '#f8f8f8'); rect(p, 8, 26, 26, 1, '#c8c8c8');
      for (const y of [33, 43, 53]) { bevel(p, 7, y, 50, 9, '#c8c4b8', '#e8e4d8', '#8a867c'); rect(p, 26, y + 3, 12, 2, '#5a5a64'); }
      return p;
    })();
    // the laser engraver: a dark cabinet with a glass lid, something still glowing inside
    TEX.engraver = (() => {
      const p = drywall(64);
      bevel(p, 3, 14, 58, 50, '#2a2c34', '#4a4c58', '#121318');
      bevel(p, 6, 17, 52, 24, '#1a1c22', '#30323c', '#0c0c10');
      rect(p, 8, 19, 48, 20, ix('#401808', true));
      rect(p, 12, 34, 40, 3, ix('#8a4020', true));
      line(p, 20, 20, 30, 33, ix('#ff6030', true)); disc(p, 30, 33, 2, ix('#ffe0a0', true));
      rect(p, 8, 46, 10, 6, ix('#40ff70', true)); rect(p, 21, 47, 4, 4, '#c03030'); rect(p, 27, 47, 4, 4, '#3070e0');
      word(p, 36, 47, 'LASER', '#f0c020');
      return p;
    })();
    // the haunted office's old wallpaper: faded green, peeling at the top, and a water stain
    TEX.wallpaper = (() => {
      const p = pic(64, 80), rand = seeded(117);
      rect(p, 0, 0, 64, 80, '#5a6a50');
      for (let x = 0; x < 64; x += 16) rect(p, x, 0, 2, 72, '#4a5842');
      for (let y = 6; y < 70; y += 16) for (let x = 9; x < 64; x += 16) { ellipse(p, x, y, 3, 5, '#6a7a5c'); dot(p, x, y, '#7a8a68'); }
      speck(p, 0, 0, 64, 72, '#4a5842', 120, rand);
      ellipse(p, 20, 42, 9, 13, '#4c5a40'); ellipse(p, 20, 45, 6, 8, '#465238');
      poly(p, [44, 0, 64, 0, 64, 15, 56, 7], '#b8b0a0'); line(p, 44, 0, 56, 7, '#2a3024'); line(p, 56, 7, 63, 15, '#2a3024');
      rect(p, 0, 72, 64, 8, '#2a2420'); rect(p, 0, 72, 64, 1, '#4a4038');
      return p;
    })();
    // Joe's Lego shelf: three shelves of builds (odd: the shelf's come away from the wall, and there's
    // coloured light behind it: a secret door)
    function lego(odd) {
      const p = drywall(64), rand = seeded(119), BRICKS = ['#d02828', '#2858c8', '#f0c020', '#30a040', '#f8f8f8', '#f08020'];
      bevel(p, 2, 2, 60, 60, '#8a5a32', '#b07a48', '#5a3818');
      rect(p, 5, 5, 54, 54, '#3a2818');
      for (const y of [22, 40, 58]) { rect(p, 4, y, 56, 3, '#a86c3c'); rect(p, 4, y, 56, 1, '#d8a068'); }
      const brick = (x, y, w, c) => { rect(p, x, y, w, 4, c); rect(p, x, y, w, 1, light(c, 0.35)); for (let k = 1; k < w - 1; k += 3) rect(p, x + k, y - 1, 2, 1, c); };
      for (const base of [22, 40, 58]) {
        for (let x = 7; ;) {
          const w = 6 + Math.floor(rand() * 10), tall = 1 + Math.floor(rand() * 3);
          if (x + w > 57) break;
          for (let k = 0; k < tall; k++) brick(x + (k % 2), base - 4 - k * 5, w - (k % 2) * 2, BRICKS[Math.floor(rand() * BRICKS.length)]);
          x += w + 2;
        }
      }
      if (odd) { rect(p, 60, 0, 4, 64, '#0c0810'); rect(p, 61, 2, 1, 60, ix('#ff40c0', true)); rect(p, 62, 2, 1, 60, ix('#40e0ff', true)); }
      return p;
    }
    TEX.lego = lego(false); TEX.legoodd = lego(true);
    // the party: black walls with neon, and a speaker
    TEX.ravewall = (() => {
      const p = pic(64, 80), rand = seeded(121);
      rect(p, 0, 0, 64, 80, '#120a1c');
      speck(p, 0, 0, 64, 74, '#1c1028', 120, rand);
      for (let x = 0; x < 64; x += 2) { rect(p, x, 14 + Math.abs((x % 16) - 8), 2, 2, ix('#ff40c0', true)); rect(p, x, 66 - Math.abs((x % 16) - 8), 2, 2, ix('#40e0ff', true)); }
      bevel(p, 20, 26, 24, 31, '#202028', '#3a3a44', '#08080c');
      disc(p, 32, 34, 5, '#3a3a44'); disc(p, 32, 34, 3, '#101014');
      disc(p, 32, 48, 7, '#3a3a44'); disc(p, 32, 48, 4, '#101014'); dot(p, 32, 48, '#5a5a64');
      rect(p, 0, 74, 64, 6, '#08060c');
      return p;
    })();
    // the electrical room: grey panels full of breakers, under a DANGER sign, and the main breaker (the
    // switch that puts the power back on)
    TEX.breakers = (() => {
      const p = drywall(64, '#c8c4b4');
      bevel(p, 18, 1, 28, 7, '#f0c020', '#ffe070', '#a88010'); word(p, 20, 2, 'DANGER', '#181820');
      for (const x of [4, 34]) {
        bevel(p, x, 10, 26, 44, '#a8acb4', '#d0d4dc', '#6a6e78');
        rect(p, x + 3, 13, 20, 38, '#3a3e48');
        for (let y = 15; y < 49; y += 4) for (const bx of [x + 5, x + 14]) { rect(p, bx, y, 7, 2, '#202228'); rect(p, bx + (y % 8 === 7 ? 4 : 0), y, 3, 2, '#e8e8f0'); }
      }
      return p;
    })();
    TEX.breaker = lever(TEX.breakers, false); TEX.breakeron = lever(TEX.breakers, true);
    // the yellow door: grey steel, a yellow stripe, and a fob reader with its yellow light
    TEX.yellowdoor = (() => {
      const p = door('#9098a8', true);
      rect(p, 4, 20, 56, 6, '#e0b020'); rect(p, 4, 20, 56, 1, '#ffe070');
      word(p, 12, 8, 'POWER', '#202028');
      bevel(p, 46, 32, 8, 12, '#303038', '#606068', '#101014'); rect(p, 48, 34, 4, 2, ix('#ffd040', true));
      rect(p, 40, 36, 4, 2, '#c8ccd8');
      return p;
    })();
    // the elevator lobby's roll-down shutter
    TEX.shutter = (() => {
      const p = pic(64, 64);
      rect(p, 0, 0, 64, 64, '#8890a0'); rect(p, 0, 0, 4, 64, '#5c6470'); rect(p, 60, 0, 4, 64, '#5c6470');
      for (let y = 0; y < 56; y += 4) { rect(p, 4, y, 56, 3, '#a8b0bc'); rect(p, 4, y, 56, 1, '#c8d0dc'); rect(p, 4, y + 3, 56, 1, '#5c6470'); }
      bevel(p, 4, 56, 56, 6, '#6a7280', '#9aa2ae', '#3a4048'); rect(p, 26, 52, 12, 3, '#3a3e48');
      return p;
    })();
    // The elevators' doors, two cells wide and half again as tall as a door (liftA1 is the broken one's
    // left half, liftB2 the right half of yours). Over them, the arrow that lights while one's on its way;
    // on the broken one, an OUT OF ORDER sign taped across.
    function liftDoors(name, broken) {
      const p = pic(128, 96);
      bevel(p, 0, 0, 128, 96, '#6a727e', '#9aa2ae', '#3a4048');
      rect(p, 4, 2, 120, 9, '#202028');
      poly(p, [58, 4, 70, 4, 64, 9], broken ? '#4a3a20' : ix('#ffb030', true));
      for (const x of [4, 64]) {
        rect(p, x, 12, 60, 84, '#b4bcc8');
        for (let k = 0; k < 29; k++) rect(p, x + 2 + k * 2, 12, 1, 84, '#a4acb8');
        rect(p, x, 12, 1, 84, '#d8dce4');
      }
      rect(p, 63, 12, 2, 84, '#3a4048');
      if (broken) {
        bevel(p, 46, 34, 36, 19, '#f8f8f0', '#ffffff', '#c8c8c0');
        word(p, 52, 37, 'OUT OF', '#c02020'); word(p, 54, 45, 'ORDER', '#c02020');
        rect(p, 44, 33, 6, 2, '#d8c890'); rect(p, 78, 33, 6, 2, '#d8c890');
      }
      for (const k of [0, 1]) {
        const h = pic(64, 96);
        for (let y = 0; y < 96; y++) h.px.set(p.px.subarray(y * 128 + k * 64, y * 128 + k * 64 + 64), y * 64);
        TEX[name + (k + 1)] = h;
      }
    }
    liftDoors('liftA', true); liftDoors('liftB', false);
    // the call button between them, on the hall's marble
    TEX.liftcall = (() => {
      const p = Object.assign(pic(64, 192), { px: TEX.marblewall.px.slice() });
      bevel(p, 24, 132, 16, 26, '#8a929e', '#c8ccd8', '#4c5460');
      disc(p, 32, 139, 3.5, '#5a5a64'); poly(p, [29, 140, 35, 140, 32, 137], '#2a2a30');
      disc(p, 32, 150, 3.5, ix('#ffd060', true)); poly(p, [29, 149, 35, 149, 32, 152], ix('#fff0c0', true));
      return p;
    })();
    // inside the elevators: brushed steel and a handrail, and the buttons (pressed: the way down's lit)
    TEX.liftcar = (() => {
      const p = pic(64, 96);
      rect(p, 0, 0, 64, 96, '#a8b0bc');
      for (let x = 0; x < 64; x += 2) rect(p, x, 0, 1, 90, '#9aa2ae');
      for (const x of [0, 32]) { rect(p, x, 0, 1, 90, '#5c6470'); rect(p, x + 1, 0, 1, 90, '#d8dce4'); }
      rect(p, 0, 58, 64, 4, '#8a5a32'); rect(p, 0, 58, 64, 1, '#c89058'); rect(p, 0, 61, 64, 1, '#4a2c18');
      rect(p, 0, 90, 64, 6, '#3a3e48'); rect(p, 0, 90, 64, 1, '#5c6470');
      return p;
    })();
    function liftButtons(on) {
      const p = Object.assign(pic(64, 96), { px: TEX.liftcar.px.slice() });
      bevel(p, 18, 18, 28, 37, '#c8ccd8', '#f0f4f8', '#7a8290');
      rect(p, 22, 21, 20, 7, '#202028');
      poly(p, [28, 23, 36, 23, 32, 27], on ? ix('#ffb030', true) : '#4a3a20');
      word(p, 23, 31, 'LOBBY', '#3a3e48');
      disc(p, 32, 41, 3.5, '#8a929e'); poly(p, [29, 42, 35, 42, 32, 39], '#3a3e48');
      disc(p, 32, 49, 3.5, on ? ix('#ffd060', true) : '#8a929e'); poly(p, [29, 48, 35, 48, 32, 51], on ? ix('#fff0c0', true) : '#3a3e48');
      return p;
    }
    TEX.liftbuttons = liftButtons(false); TEX.liftbuttonson = liftButtons(true);
    // meeting room 179's whiteboard, two cells wide, with the last meeting still on it (whiteboard1 is its
    // left half)
    (() => {
      const p = pic(128, 80), q = drywall(80);
      for (let y = 0; y < 80; y++) for (let x = 0; x < 128; x++) p.px[y * 128 + x] = q.px[y * 64 + (x & 63)];
      bevel(p, 6, 14, 116, 42, '#c8ccd8', '#f0f4f8', '#7a8290');
      rect(p, 8, 16, 112, 38, '#f4f6f4');
      word(p, 12, 19, 'PLAN', '#2858c8'); line(p, 11, 26, 29, 26, '#2858c8');
      const frame = (x, y, c) => { rect(p, x, y, 14, 1, c); rect(p, x, y + 8, 14, 1, c); rect(p, x, y, 1, 9, c); rect(p, x + 13, y, 1, 9, c); };
      frame(12, 31, '#2858c8'); frame(36, 31, '#2858c8'); frame(36, 44, '#30a040'); frame(60, 31, '#d03030');
      for (const [x0, x1] of [[26, 35], [50, 59]]) { line(p, x0, 35, x1, 35, '#2858c8'); line(p, x1 - 2, 33, x1, 35, '#2858c8'); line(p, x1 - 2, 37, x1, 35, '#2858c8'); }
      line(p, 43, 40, 43, 43, '#30a040');
      [6, 10, 8, 14, 19].forEach((h, k) => rect(p, 86 + k * 5, 50 - h, 4, h, '#d03030'));
      line(p, 85, 26, 112, 18, '#d03030'); line(p, 108, 17, 112, 18, '#d03030'); line(p, 110, 21, 112, 18, '#d03030');
      word(p, 86, 19, 'GO', '#30a040');
      rect(p, 20, 56, 88, 3, '#9aa2ae'); rect(p, 30, 55, 7, 2, '#d03030'); rect(p, 40, 55, 7, 2, '#2858c8'); rect(p, 50, 55, 7, 2, '#30a040');
      for (const k of [0, 1]) {
        const h = pic(64, 80);
        for (let y = 0; y < 80; y++) h.px.set(p.px.subarray(y * 128 + k * 64, y * 128 + k * 64 + 64), y * 64);
        TEX['whiteboard' + (k + 1)] = h;
      }
    })();

    // ---------- floors and ceilings (64 x 64, a cell each) ----------
    TEX.wood = (() => {
      const p = pic(64, 64), rand = seeded(61);
      for (let y = 0; y < 64; y += 8) {
        const off = (y * 13) % 64;
        for (let x = -off; x < 64; x += 64) {
          const c = mix('#a86c3c', '#c08048', rand());
          rect(p, x, y, 64, 8, c); rect(p, x, y, 64, 1, dark(c, 0.3));
          rect(p, x + 63, y, 1, 8, dark(c, 0.4));
        }
        speck(p, 0, y + 1, 64, 7, '#8a5430', 18, rand);
      }
      return p;
    })();
    function ceilTiles() {
      const p = pic(64, 64), rand = seeded(71);
      rect(p, 0, 0, 64, 64, '#e4e0d8');
      speck(p, 0, 0, 64, 64, '#c8c4bc', 260, rand);
      for (const k of [0, 32]) { rect(p, k, 0, 2, 64, '#a8a49c'); rect(p, 0, k, 64, 2, '#a8a49c'); }
      return p;
    }
    TEX.tiles = ceilTiles();
    TEX.lights = (() => {
      const p = ceilTiles();
      rect(p, 4, 6, 56, 52, '#8890a0');
      rect(p, 6, 8, 52, 48, ix('#f4f8ff', true));
      for (let y = 10; y < 56; y += 4) rect(p, 6, y, 52, 1, ix('#d8e4f0', true));
      return p;
    })();
    TEX.tabletop = (() => {
      const p = pic(64, 64), rand = seeded(81);
      rect(p, 0, 0, 64, 64, '#5a3018');
      for (let k = 0; k < 50; k++) rect(p, Math.floor(rand() * 64), Math.floor(rand() * 64), 6 + Math.floor(rand() * 18), 1, rand() < 0.5 ? '#4a2810' : '#6a3c1c');
      for (let k = 0; k < 64; k++) dot(p, k, 20 + Math.sin(k / 9) * 3, '#8a5a32');
      return p;
    })();
    TEX.tile = (() => {
      const p = pic(64, 64);
      for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) {
        const c = ((x + y) / 16) % 2 ? '#e8dcc0' : '#5aa098';
        rect(p, x, y, 16, 16, c); rect(p, x, y, 16, 1, light(c, 0.25)); rect(p, x, y, 1, 16, light(c, 0.25));
      }
      return p;
    })();
    TEX.laminate = (() => { const p = pic(64, 64); rect(p, 0, 0, 64, 64, '#d8d8d0'); speck(p, 0, 0, 64, 64, '#b8b8b0', 200, seeded(83)); speck(p, 0, 0, 64, 64, '#f0f0ec', 120, seeded(84)); return p; })();
    TEX.counter = (() => { const p = pic(64, 64); rect(p, 0, 0, 64, 64, '#4a4a52'); speck(p, 0, 0, 64, 64, '#6a6a74', 300, seeded(85)); speck(p, 0, 0, 64, 64, '#2a2a30', 200, seeded(86)); speck(p, 0, 0, 64, 64, '#a8a8b0', 60, seeded(87)); return p; })();
    TEX.desktop = (() => {
      const p = pic(64, 64);
      rect(p, 0, 0, 64, 64, '#c8ccd0'); speck(p, 0, 0, 64, 64, '#b0b4b8', 150, seeded(88));
      bevel(p, 8, 30, 18, 22, '#f8f8f8', '#ffffff', '#c8c8c8'); for (let y = 34; y < 50; y += 3) rect(p, 10, y, 12, 1, '#a0a0b0');
      rect(p, 40, 12, 10, 10, '#f8e070'); rect(p, 40, 12, 10, 1, '#fff0a0');
      return p;
    })();
    TEX.carpet = (() => { const p = pic(64, 64), rand = seeded(91); rect(p, 0, 0, 64, 64, '#5a6478'); speck(p, 0, 0, 64, 64, '#48506a', 500, rand); speck(p, 0, 0, 64, 64, '#7a84a0', 260, rand); speck(p, 0, 0, 64, 64, '#8a6a58', 60, rand); return p; })();
    TEX.bluecarpet = (() => {
      const p = pic(64, 64), rand = seeded(93);
      for (const [x, y] of [[0, 0], [32, 0], [0, 32], [32, 32]]) {
        const across = (x + y) % 64 === 0;
        rect(p, x, y, 32, 32, '#384c78');
        for (let k = 2; k < 32; k += 4) rect(p, x + (across ? 0 : k), y + (across ? k : 0), across ? 32 : 1, across ? 1 : 32, '#2c3c64');
        rect(p, x, y, 32, 1, '#283658'); rect(p, x, y, 1, 32, '#283658');
      }
      speck(p, 0, 0, 64, 64, '#5a6c98', 120, rand);
      return p;
    })();
    TEX.lino = (() => { const p = pic(64, 64); rect(p, 0, 0, 64, 64, '#c8b898'); speck(p, 0, 0, 64, 64, '#a89878', 280, seeded(95)); speck(p, 0, 0, 64, 64, '#e0d4b8', 160, seeded(96)); rect(p, 0, 0, 64, 1, '#a89878'); rect(p, 0, 0, 1, 64, '#a89878'); return p; })();
    TEX.sill = (() => { const p = pic(64, 64); rect(p, 0, 0, 64, 64, '#8890a0'); for (let y = 2; y < 64; y += 4) rect(p, 0, y, 64, 1, '#6a7280'); return p; })();
    TEX.doortrack = (() => { const p = pic(64, 64); rect(p, 0, 0, 64, 64, '#3a3e48'); rect(p, 0, 28, 64, 8, '#22252c'); return p; })();
    TEX.marble = (() => { const p = marble(64, 64, 97); rect(p, 0, 0, 64, 1, '#a8a094'); rect(p, 0, 0, 1, 64, '#a8a094'); rect(p, 0, 32, 64, 1, '#c8c0b4'); rect(p, 32, 0, 1, 64, '#c8c0b4'); return p; })();
    TEX.rug = (() => {
      const p = pic(64, 64);
      rect(p, 0, 0, 64, 64, '#7a2030');
      for (let k = 0; k < 4; k++) poly(p, [32, 4 + k * 0, 60 - k * 0, 32, 32, 60, 4, 32].map((v, n) => (v - 32) * (1 - k * 0.22) + 32), ['#c08818', '#7a2030', '#2a3a68', '#e8e0d0'][k]);
      speck(p, 0, 0, 64, 64, '#5a1824', 120, seeded(98));
      return p;
    })();
    TEX.raised = (() => {
      const p = pic(64, 64);
      for (const [x, y] of [[0, 0], [32, 0], [0, 32], [32, 32]]) {
        bevel(p, x, y, 32, 32, '#9aa0aa', '#c0c6d0', '#5a606a');
        if ((x + y) % 64 === 0) for (let j = 6; j < 28; j += 4) for (let i = 6; i < 28; i += 4) dot(p, x + i, y + j, '#3a3e46');
      }
      return p;
    })();
    TEX.concrete = (() => { const p = pic(64, 64), rand = seeded(99); rect(p, 0, 0, 64, 64, '#8a8a88'); speck(p, 0, 0, 64, 64, '#767674', 400, rand); speck(p, 0, 0, 64, 64, '#a2a29e', 200, rand); return p; })();
    TEX.concreteceil = (() => { const p = pic(64, 64), rand = seeded(101); rect(p, 0, 0, 64, 64, '#5a5a5c'); speck(p, 0, 0, 64, 64, '#4a4a4c', 300, rand); return p; })();
    TEX.lairrug = (() => {
      const p = pic(64, 64), rand = seeded(103);
      rect(p, 0, 0, 64, 64, '#5a2878');
      for (let k = 0; k < 700; k++) dot(p, rand() * 64, rand() * 64, rand() < 0.5 ? '#7a3c98' : '#3c1858');
      return p;
    })();
    TEX.lairceil = (() => { const p = pic(64, 64), rand = seeded(105); rect(p, 0, 0, 64, 64, '#140c20'); for (let k = 0; k < 8; k++) dot(p, rand() * 64, rand() * 64, ix(['#ffffff', '#ffd0f0', '#c0d0ff'][k % 3], true)); return p; })();
    TEX.gymfloor = (() => {
      const p = pic(64, 64), rand = seeded(107);
      for (const [x, y] of [[0, 0], [32, 0], [0, 32], [32, 32]]) bevel(p, x, y, 32, 32, '#343840', '#484e58', '#22262c');
      speck(p, 0, 0, 64, 64, '#5080b8', 70, rand); speck(p, 0, 0, 64, 64, '#88909c', 90, rand); speck(p, 0, 0, 64, 64, '#d87028', 35, rand);
      return p;
    })();
    TEX.cubetop = (() => { const p = pic(64, 64); rect(p, 0, 0, 64, 64, '#88909c'); rect(p, 0, 0, 64, 2, '#c8d0dc'); rect(p, 0, 62, 64, 2, '#4c5460'); return p; })();
    TEX.silltop = (() => { const p = pic(64, 64); rect(p, 0, 0, 64, 64, '#a8703c'); speck(p, 0, 0, 64, 64, '#8a582c', 90, seeded(109)); rect(p, 0, 0, 64, 2, '#d8a068'); return p; })();

    // the 2nd floor's: the party's dance floor, its squares lit up, and Wade's putting green
    TEX.dancefloor = (() => {
      const p = pic(64, 64), rand = seeded(127), C = ['#ff40c0', '#40e0ff', '#ffe040', '#a060ff', '#40ff90'];
      rect(p, 0, 0, 64, 64, '#0c0810');
      for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) {
        const c = C[Math.floor(rand() * C.length)], lit = rand() < 0.6;
        rect(p, x + 1, y + 1, 14, 14, lit ? ix(c, true) : dark(c, 0.7));
        if (lit) rect(p, x + 2, y + 2, 12, 2, ix(light(c, 0.5), true));
      }
      return p;
    })();
    TEX.turf = (() => {
      const p = pic(64, 64), rand = seeded(129);
      for (let x = 0; x < 64; x += 16) rect(p, x, 0, 16, 64, (x / 16) % 2 ? '#3a8a3a' : '#44984a');
      speck(p, 0, 0, 64, 64, '#2e7230', 220, rand); speck(p, 0, 0, 64, 64, '#5aac5a', 120, rand);
      return p;
    })();
    // the elevators' rubber floor and their lit ceilings
    TEX.liftfloor = (() => {
      const p = pic(64, 64);
      rect(p, 0, 0, 64, 64, '#3a3e48');
      for (let y = 4; y < 64; y += 8) for (let x = (y / 8) % 2 ? 0 : 4; x < 64; x += 8) { disc(p, x, y, 1.6, '#4c525e'); dot(p, x - 1, y - 1, '#5c6470'); }
      return p;
    })();
    TEX.liftceil = (() => {
      const p = pic(64, 64);
      rect(p, 0, 0, 64, 64, '#8a929e');
      rect(p, 6, 6, 52, 52, ix('#f0f4ff', true));
      for (let k = 10; k < 58; k += 6) rect(p, 6, k, 52, 1, ix('#c8d4e8', true));
      return p;
    })();

    // ---------- THE SHOP FLOOR, the deathmatch's arena ----------
    // Its walls: painted block the whole height of the hall (3 cells), dark green up to a hazard stripe a
    // cell up, grey above that.
    TEX.plantwall = (() => {
      const p = pic(64, 192), rand = seeded(201);
      for (let y = 0; y < 192; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < 64; x += 32) {
        const c = y >= 128 ? '#3c6a5a' : '#a0a4a8';
        rect(p, x, y, 32, 16, dark(c, 0.3));
        rect(p, x + 1, y + 1, 30, 14, c); rect(p, x + 1, y + 1, 30, 1, light(c, 0.25)); rect(p, x + 1, y + 1, 1, 14, light(c, 0.12));
        speck(p, x + 2, y + 2, 28, 12, dark(c, 0.12), 10, rand);
      }
      rect(p, 0, 119, 64, 1, '#a88010'); rect(p, 0, 120, 64, 8, '#f0c020'); rect(p, 0, 128, 64, 1, '#a88010');
      for (let x = -8; x < 64; x += 16) poly(p, [x, 128, x + 8, 120, x + 14, 120, x + 6, 128], '#202024');
      rect(p, 0, 186, 64, 6, '#2a2c30'); rect(p, 0, 186, 64, 1, '#4a4c50'); // (the baseboard)
      return p;
    })();
    // A wooden shipping crate's side, 0.6 of a cell high (39 rows: two, stacked, repeat it): planks in a
    // frame, a brace across it, and a stencilled name. at: the row it starts on, in p.
    function crateSide(p, at) {
      const W = '#b07838', WL = '#d8a060', WD = '#6a4018', F = '#c08848', FD = '#8a5828';
      rect(p, 0, at, 64, 39, W);
      speck(p, 0, at, 64, 39, '#9a6830', 50, seeded(205));
      for (let y = at + 9; y < at + 36; y += 9) rect(p, 0, y, 64, 1, WD);
      word(p, 8, at + 8, 'HAAKON', '#5a3410');
      line(p, 4, at + 34, 59, at + 5, F, 4); line(p, 5, at + 32, 58, at + 4, WL);
      rect(p, 0, at, 64, 4, F); rect(p, 0, at, 64, 1, WL); rect(p, 0, at + 35, 64, 4, FD); rect(p, 0, at + 38, 64, 1, WD);
      rect(p, 0, at, 4, 39, F); rect(p, 0, at, 1, 39, WL); rect(p, 60, at, 4, 39, FD); rect(p, 63, at, 1, 39, WD);
    }
    TEX.crate = (() => { const p = pic(64, 39); crateSide(p, 0); return p; })();
    // The mezzanine's front, 1.25 cells high: a yellow steel beam along the top, corrugated steel under it.
    function mezzSide(p, at) {
      rect(p, 0, at, 64, 80, '#7a828c');
      for (let x = 0; x < 64; x += 8) { rect(p, x, at + 12, 3, 68, '#9aa2ac'); rect(p, x, at + 12, 1, 68, '#b8c0ca'); rect(p, x + 6, at + 12, 1, 68, '#5a626c'); }
      bevel(p, 0, at, 64, 12, '#f0c020', '#ffe070', '#a88010');
      for (const x of [6, 30, 54]) disc(p, x, at + 6, 1.5, '#a88010');
      rect(p, 0, at + 76, 64, 4, '#3a3e44');
    }
    TEX.mezzside = (() => { const p = pic(64, 80); mezzSide(p, 0); return p; })();
    TEX.mezzcrate = (() => { const p = pic(64, 119); crateSide(p, 0); mezzSide(p, 39); return p; })(); // (a crate on its edge)
    // The loading dock's front, 0.75 of a cell: a hazard edge, concrete, and two black rubber bumpers.
    TEX.dockface = (() => {
      const p = pic(64, 48), rand = seeded(207);
      rect(p, 0, 0, 64, 48, '#8a8a88'); speck(p, 0, 6, 64, 42, '#767674', 120, rand); speck(p, 0, 6, 64, 42, '#a2a29e', 60, rand);
      rect(p, 0, 0, 64, 6, '#f0c020');
      for (let x = -8; x < 64; x += 16) poly(p, [x, 6, x + 6, 0, x + 12, 0, x + 6, 6], '#202024');
      rect(p, 0, 6, 64, 1, '#5a5a58');
      for (const x of [8, 42]) { bevel(p, x, 12, 14, 28, '#202024', '#3a3a40', '#08080c'); rect(p, x + 3, 16, 8, 2, '#3a3a40'); rect(p, x + 3, 34, 8, 2, '#3a3a40'); }
      return p;
    })();
    // the duct you crawl through: galvanized steel, seams and rivets
    TEX.duct = (() => {
      const p = pic(64, 64), rand = seeded(209);
      rect(p, 0, 0, 64, 64, '#a8b0b8'); speck(p, 0, 0, 64, 64, '#bcc4cc', 120, rand); speck(p, 0, 0, 64, 64, '#949ca4', 120, rand);
      for (const x of [0, 32]) { rect(p, x, 0, 2, 64, '#7a828a'); rect(p, x + 2, 0, 1, 64, '#d0d8e0'); for (let y = 4; y < 64; y += 10) dot(p, x + 4, y, '#6a7278'); }
      return p;
    })();
    // the tops of the crates, the air handlers and the mezzanine (a cell each)
    TEX.cratetop = (() => {
      const p = pic(64, 64), rand = seeded(211);
      rect(p, 0, 0, 64, 64, '#c08848');
      for (let x = 12; x < 64; x += 13) rect(p, x, 0, 1, 64, '#6a4018');
      speck(p, 0, 0, 64, 64, '#a87038', 120, rand); speck(p, 0, 0, 64, 64, '#d8a060', 60, rand);
      rect(p, 0, 0, 64, 3, '#d8a060'); rect(p, 0, 0, 3, 64, '#d8a060'); rect(p, 0, 61, 64, 3, '#8a5828'); rect(p, 61, 0, 3, 64, '#8a5828');
      return p;
    })();
    TEX.ahutop = (() => {
      const p = pic(64, 64), SD = '#5c6470';
      bevel(p, 0, 0, 64, 64, '#9aa4b0', '#c8d0dc', SD);
      disc(p, 32, 32, 22, SD); disc(p, 32, 32, 20, '#2a3038');
      for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; poly(p, [32, 32, 32 + Math.cos(a) * 18, 32 + Math.sin(a) * 18, 32 + Math.cos(a + 0.6) * 18, 32 + Math.sin(a + 0.6) * 18], '#58606c'); }
      for (let y = 14; y <= 50; y += 6) rect(p, 12, y, 40, 1, '#808894');
      disc(p, 32, 32, 4, '#c8d0dc');
      return p;
    })();
    TEX.grating = (() => {
      const p = pic(64, 64);
      rect(p, 0, 0, 64, 64, '#6a7078');
      for (let y = 0; y < 64; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < 64; x += 8) { line(p, x + 1, y + 4, x + 4, y + 1, '#9aa0a8'); dot(p, x + 2, y + 5, '#4a5058'); }
      rect(p, 0, 0, 64, 1, '#8a9098'); rect(p, 0, 0, 1, 64, '#8a9098');
      return p;
    })();

    // ---------- sprites ----------
    // Each is a list of frames; each frame a picture with an outline already round it, standing on the
    // ground at its bottom middle (oy, if it has one, lifts it off the ground by that many pixels).
    const S = (w, h) => pic(w, h);

    // The dust bunny: a ball of grey fluff with dust-bunny ears, angry eyes and little feet.
    function bunny(f) { // f: 'walk0', 'walk1', 'bite', 'pain', 'die0'.. 'die2', 'dead'
      const p = S(36, 34), rand = seeded(201 + (f === 'walk1' ? 1 : 0));
      const bob = f === 'walk1' ? 1 : 0, cy = 20 + bob;
      if (f.startsWith('die') || f === 'dead') {
        const k = f === 'dead' ? 3 : +f[3];
        // breaking up into a cloud of dust, then a flat pile
        if (k < 3) {
          for (let n = 0; n < 26 - k * 6; n++) { const a = rand() * 6.28, r = rand() * (8 + k * 5); disc(p, 18 + Math.cos(a) * r, cy - k * 2 + Math.sin(a) * r * 0.7, 2.5 + rand() * 2, ['#9a9aa4', '#b4b4bc', '#7a7a84'][n % 3]); }
          if (k === 0) { disc(p, 14, cy - 2, 2.5, '#ffffff'); disc(p, 22, cy - 2, 2.5, '#ffffff'); rect(p, 13, cy - 3, 3, 1, INK); rect(p, 21, cy - 3, 3, 1, INK); }
        } else { ellipse(p, 18, 30, 13, 3.5, '#8a8a94'); ellipse(p, 16, 29, 8, 2, '#a4a4ae'); speck(p, 6, 27, 24, 5, '#6a6a74', 10, rand); }
        return outline(p);
      }
      // ears
      const ear = f === 'pain' ? 2 : 0;
      poly(p, [10, cy - 8, 7 + ear, 2 + bob, 12, 3 + bob, 15, cy - 9], '#9a9aa4');
      poly(p, [26, cy - 8, 29 - ear, 2 + bob, 24, 3 + bob, 21, cy - 9], '#9a9aa4');
      poly(p, [11, cy - 9, 9 + ear, 5 + bob, 12, 5 + bob, 14, cy - 9], '#d8b8c0');
      // the fluff
      disc(p, 18, cy, 11, '#9a9aa4');
      for (let n = 0; n < 18; n++) { const a = n / 18 * 6.28, r = 10 + rand() * 2; disc(p, 18 + Math.cos(a) * r, cy + Math.sin(a) * r, 2.2, n % 2 ? '#9a9aa4' : '#8a8a94'); }
      disc(p, 15, cy - 3, 6, '#b4b4bc'); speck(p, 9, cy - 8, 18, 16, '#7a7a84', 22, rand); speck(p, 9, cy - 8, 16, 10, '#c8c8d0', 14, rand);
      for (let n = 0; n < 6; n++) { const a = rand() * 6.28; line(p, 18 + Math.cos(a) * 9, cy + Math.sin(a) * 9, 18 + Math.cos(a) * 14, cy + Math.sin(a) * 13, '#c8c8d0'); }
      // feet
      const fx = f === 'walk1' ? 2 : 0;
      ellipse(p, 12 - fx, 31, 4, 2, '#7a7a84'); ellipse(p, 24 + fx, 31, 4, 2, '#7a7a84');
      // eyes and mouth
      if (f === 'pain') { line(p, 11, cy - 3, 15, cy - 1, INK, 2); line(p, 25, cy - 3, 21, cy - 1, INK, 2); }
      else {
        disc(p, 13.5, cy - 2, 3, '#ffffff'); disc(p, 22.5, cy - 2, 3, '#ffffff');
        disc(p, 14.5, cy - 1.5, 1.4, '#c02020'); disc(p, 21.5, cy - 1.5, 1.4, '#c02020');
        line(p, 10, cy - 6, 16, cy - 4, INK, 2); line(p, 26, cy - 6, 20, cy - 4, INK, 2);
      }
      if (f === 'bite' || f === 'pain') {
        ellipse(p, 18, cy + 5, 6, f === 'bite' ? 4 : 2.5, '#3a1018');
        if (f === 'bite') for (let x = 13; x < 23; x += 3) { poly(p, [x, cy + 2, x + 2, cy + 2, x + 1, cy + 4.5], '#f8f8f8'); poly(p, [x, cy + 8.5, x + 2, cy + 8.5, x + 1, cy + 6], '#f8f8f8'); }
      } else line(p, 15, cy + 5, 21, cy + 4, INK, 1);
      return outline(p);
    }
    SPRITES.bunny = { walk: [bunny('walk0'), bunny('walk1')], attack: [bunny('bite')], pain: [bunny('pain')], die: [bunny('die0'), bunny('die1'), bunny('die2')], dead: [bunny('dead')] };

    // The mould blob: a lumpy green heap of mould with spots, three eyes and a mouth full of spores.
    function blob(f) {
      const p = S(48, 50), rand = seeded(301);
      const sq = f === 'walk1' ? 2 : 0, puffed = f === 'aim' ? 3 : 0;
      if (f.startsWith('die') || f === 'dead') {
        const k = f === 'dead' ? 3 : +f[3], hgt = [30, 20, 12, 7][k], w = [17, 20, 22, 22][k];
        ellipse(p, 24, 48 - hgt / 2, w, hgt / 2, '#5a8a3c'); ellipse(p, 21, 47 - hgt * 0.6, w * 0.6, hgt * 0.3, '#7aaa50');
        speck(p, 6, 48 - hgt, 36, hgt, '#3a6a2a', 30, rand); speck(p, 6, 48 - hgt, 36, hgt, '#a8c870', 12, rand);
        if (k < 2) { disc(p, 18, 48 - hgt * 0.7, 2.5, '#f8f0c0'); disc(p, 28, 48 - hgt * 0.7, 2.5, '#f8f0c0'); }
        return outline(p);
      }
      ellipse(p, 24, 31 + sq, 20 + sq + puffed, 17 - sq + puffed, '#5a8a3c');
      disc(p, 16, 22 + sq, 9 + puffed / 2, '#5a8a3c'); disc(p, 31, 20 + sq, 10 + puffed / 2, '#5a8a3c');
      ellipse(p, 20, 22 + sq, 10, 7, '#7aaa50');
      for (let n = 0; n < 9; n++) { const x = 8 + rand() * 32, y = 18 + rand() * 26; disc(p, x, y + sq, 1.5 + rand() * 2.5, '#3a6a2a'); disc(p, x - 0.5, y - 0.5 + sq, 0.9, '#a8c870'); }
      // fuzz round the edge
      for (let n = 0; n < 40; n++) { const a = rand() * 6.28; dot(p, 24 + Math.cos(a) * (20 + sq), 31 + sq + Math.sin(a) * (17 - sq), '#a8c870'); }
      // eyes
      const ey = 24 + sq;
      if (f === 'pain') { for (const x of [17, 26, 34]) line(p, x - 2, ey - 1, x + 2, ey + 1, INK, 2); }
      else for (const [x, y] of [[17, ey], [26, ey - 3], [34, ey + 1]]) { disc(p, x, y, 3.2, '#f8f0c0'); disc(p, x + 0.5, y + 0.5, 1.5, '#401020'); }
      // the mouth: open and glowing with spores, aiming
      if (f === 'aim') { ellipse(p, 25, 37 + sq, 8, 5, '#202810'); ellipse(p, 25, 37 + sq, 5, 3, ix('#c8ff60', true)); }
      else ellipse(p, 25, 36 + sq, 6, f === 'pain' ? 4 : 2, '#203010');
      return outline(p);
    }
    SPRITES.blob = { walk: [blob('walk0'), blob('walk1')], attack: [blob('aim')], pain: [blob('pain')], die: [blob('die0'), blob('die1'), blob('die2')], dead: [blob('dead')] };

    // The office chair: black mesh back with two red eyes in it, armrests, a gas lift and five wheels.
    function chair(f) {
      const p = S(40, 54), tilt = f === 'charge' ? 3 : f === 'aim' ? -2 : 0, roll = f === 'walk1' ? 1 : 0;
      if (f.startsWith('die') || f === 'dead') {
        const k = f === 'dead' ? 3 : +f[3];
        if (k < 2) {
          // tipping over
          const a = 0.4 + k * 0.5, cx = 20, by = 50;
          poly(p, [cx + Math.cos(-Math.PI / 2 + a) * 30 - 8, by + Math.sin(-Math.PI / 2 + a) * 30, cx + Math.cos(-Math.PI / 2 + a) * 30 + 8, by + Math.sin(-Math.PI / 2 + a) * 30, cx + 6, by - 12, cx - 6, by - 12], '#2a2a34');
          rect(p, 18, by - 14, 4, 12, '#8890a0'); rect(p, 6, by - 2, 28, 3, '#3a3a44');
          for (let n = 0; n < 6; n++) disc(p, 6 + n * 6, 30 - k * 8 + (n % 2) * 4, 1, ix('#ffb030', true)); // sparks
        } else {
          // on its side
          rect(p, 2, 42, 30, 7, '#2a2a34'); rect(p, 3, 43, 28, 2, '#44444e');
          rect(p, 30, 38, 4, 12, '#8890a0'); rect(p, 32, 48, 7, 3, '#3a3a44');
          disc(p, 36, 41, 2.5, '#18181e'); disc(p, 37, 51, 2.5, '#18181e');
        }
        return outline(p);
      }
      // the back, leaning as it moves
      const bx = 20 + tilt, top = 3;
      poly(p, [bx - 13, top + 4, bx + 13, top + 4, bx + 11, top + 26, bx - 11, top + 26], '#2a2a34');
      ellipse(p, bx, top + 4, 13, 4, '#2a2a34');
      for (let y = top + 3; y < top + 25; y += 3) rect(p, bx - 11, y, 22, 1, '#3a3a46');
      for (let x = bx - 10; x < bx + 11; x += 3) rect(p, x, top + 2, 1, 23, '#3a3a46');
      rect(p, bx - 11, top + 2, 22, 1, '#55556a');
      // eyes
      if (f === 'pain') { line(p, bx - 7, top + 9, bx - 3, top + 11, ix('#ff4030', true), 2); line(p, bx + 7, top + 9, bx + 3, top + 11, ix('#ff4030', true), 2); }
      else { rect(p, bx - 7, top + 9, 4, 3, ix('#ff3020', true)); rect(p, bx + 3, top + 9, 4, 3, ix('#ff3020', true)); rect(p, bx - 6, top + 9, 2, 1, ix('#ffc0a0', true)); rect(p, bx + 4, top + 9, 2, 1, ix('#ffc0a0', true)); }
      // the seat and the armrests
      poly(p, [6, 31, 34, 31, 36, 37, 4, 37], '#2a2a34'); rect(p, 6, 31, 28, 1, '#55556a');
      rect(p, 3, 22, 4, 12, '#3a3a44'); rect(p, 33, 22, 4, 12, '#3a3a44'); rect(p, 2, 21, 7, 3, '#18181e'); rect(p, 31, 21, 7, 3, '#18181e');
      // the gas lift and the star base
      rect(p, 18, 37, 4, 8, '#8890a0'); rect(p, 18, 37, 1, 8, '#c8ccd8');
      poly(p, [4, 46, 36, 46, 38, 49, 2, 49], '#3a3a44');
      for (const x of [4, 13, 27, 36]) { disc(p, x + (roll && x < 20 ? 1 : 0), 50, 2.6, '#18181e'); dot(p, x - 1, 49, '#55556a'); }
      disc(p, 20, 51, 2.6, '#18181e');
      if (f === 'charge') for (const y of [10, 20, 30]) line(p, 0, y, 4, y, '#c8ccd8');
      return outline(p);
    }
    SPRITES.chair = { walk: [chair('walk0'), chair('walk1')], attack: [chair('aim')], charge: [chair('charge')], pain: [chair('pain')], die: [chair('die0'), chair('die1'), chair('die1')], dead: [chair('dead')] };

    // The printer: a beige office printer on a stand, with an angry screen for a face, that fires paper.
    function printer(f) {
      const p = S(48, 50), rand = seeded(401);
      if (f.startsWith('die') || f === 'dead') {
        const k = f === 'dead' ? 3 : +f[3];
        bevel(p, 6, 26 + k * 2, 36, 22 - k * 2, '#c8bca0', '#e8dcc0', '#8a7e64');
        poly(p, [8, 26 + k * 2, 40, 26 + k * 2, 36 - k * 3, 14 + k * 4, 10 + k * 2, 18 + k * 3], '#b8ac90');
        rect(p, 14, 30 + k, 18, 6, '#202024');
        for (let n = 0; n < 6 - k; n++) disc(p, 12 + rand() * 24, 8 + rand() * 14 + k * 3, 3 + rand() * 3, k < 2 ? '#4a4a52' : '#6a6a72'); // smoke
        if (k < 2) for (let n = 0; n < 4; n++) dot(p, 10 + rand() * 28, 20 + rand() * 10, ix('#ffe060', true));
        if (k === 3) for (let n = 0; n < 4; n++) { const x = 4 + n * 11; rect(p, x, 44, 9, 5, '#f8f8f8'); }
        return outline(p);
      }
      // the stand
      rect(p, 8, 38, 32, 11, '#5a5a64'); rect(p, 8, 38, 32, 1, '#8a8a94'); rect(p, 10, 41, 28, 1, '#3a3a44');
      // the body
      bevel(p, 4, 14, 40, 25, '#d8ccb0', '#f4ecd8', '#9a8e74');
      bevel(p, 8, 4, 32, 11, '#e4d8bc', '#fff8e8', '#a89c80'); // the scanner lid
      // the screen: its face
      const scr = f === 'fire' ? '#ff4030' : '#40d0ff';
      rect(p, 26, 18, 14, 9, '#202024'); rect(p, 27, 19, 12, 7, ix(dark(scr, 0.55), true));
      if (f === 'pain') { line(p, 28, 21, 31, 23, ix(scr, true)); line(p, 37, 21, 34, 23, ix(scr, true)); }
      else { rect(p, 29, 21, 2, 2, ix(scr, true)); rect(p, 35, 21, 2, 2, ix(scr, true)); line(p, 28, 20, 31, 21, ix(scr, true)); line(p, 38, 20, 35, 21, ix(scr, true)); }
      // the paper tray, its mouth
      rect(p, 8, 30, 24, 5, '#202024');
      if (f === 'fire') { poly(p, [10, 32, 30, 32, 34, 22, 14, 22], '#f8f8f8'); line(p, 16, 26, 28, 26, '#a0a0b0'); }
      else rect(p, 10, 31, 20, 2, '#f8f8f8');
      rect(p, 8, 16, 14, 2, '#9a8e74');
      for (let n = 0; n < 3; n++) dot(p, 10 + n * 4, 23, ix(['#40ff70', '#ffb030', '#ff4030'][n], true));
      return outline(p);
    }
    SPRITES.printer = { walk: [printer('idle')], attack: [printer('idle'), printer('fire')], pain: [printer('pain')], die: [printer('die0'), printer('die1'), printer('die2')], dead: [printer('dead')] };

    // The vending machine, the boss: a red machine full of snacks behind lit glass, glaring out of the sign
    // along its top, that throws cans of pop out of the flap at the bottom (its mouth) and gets about by
    // rocking from one corner to the other. Mad, its lights go red and it steams. Dying, it falls over
    // backwards, which from the front looks like it gets shorter, and spills everything.
    const SNACKS = ['#f0c020', '#e04040', '#4080e0', '#40b050', '#f08020', '#a050d0'];
    function vendingBody(f, mad) {
      const p = S(56, 84), RED = '#c8302c', REDD = '#8a1c1c';
      const open = f === 'aim' || f === 'charge', hurt = f === 'pain' || f.startsWith('die') || f === 'dead';
      // the cabinet, and its feet
      rect(p, 0, 0, 56, 80, RED);
      rect(p, 0, 0, 56, 2, '#e8604c'); rect(p, 0, 0, 2, 80, '#e8604c');
      rect(p, 53, 0, 3, 80, REDD); rect(p, 0, 78, 56, 2, REDD);
      rect(p, 3, 80, 7, 4, '#202024'); rect(p, 46, 80, 7, 4, '#202024');
      // the sign along the top: its face
      rect(p, 4, 3, 48, 15, '#301010');
      rect(p, 6, 5, 44, 11, ix(mad ? '#ff5030' : '#ffd040', true));
      for (const [ex, s] of [[17, 1], [39, -1]]) {
        if (hurt) { line(p, ex - 4, 8, ex + 4, 13, '#301010', 2); line(p, ex - 4, 13, ex + 4, 8, '#301010', 2); }
        else if (f === 'dazed') { disc(p, ex, 11, 4, '#fff8e8'); disc(p, ex, 11, 2.6, '#301010'); disc(p, ex, 11, 1.6, '#fff8e8'); dot(p, ex, 11, '#301010'); }
        else {
          ellipse(p, ex, 11, 6, open ? 4 : 3.5, ix('#fff8e8', true));
          disc(p, ex + s, 11.5, mad ? 2.4 : 2, ix(mad ? '#ff1010' : '#c01818', true));
          line(p, ex - 7 * s, 5, ex + 4 * s, 9, '#301010', 2);
        }
      }
      // the glass, and the snacks in their coils behind it, lit from inside
      rect(p, 4, 21, 35, 43, '#401818');
      rect(p, 6, 23, 31, 39, ix(mad ? '#3a1824' : '#1c2a3c', true));
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 3; c++) {
          const x = 8 + c * 10, y = 25 + r * 9, sn = SNACKS[(r * 3 + c * 2) % SNACKS.length];
          rect(p, x, y, 8, 6, ix(sn, true)); rect(p, x, y, 8, 1, ix(light(sn, 0.45), true)); rect(p, x + 7, y, 1, 6, ix(dark(sn, 0.3), true));
          for (let k = 0; k < 8; k += 2) dot(p, x + k, y + 7, ix('#8890a0', true));
        }
      line(p, 9, 60, 33, 24, ix('#5a7090', true)); line(p, 14, 60, 36, 28, ix('#3a5070', true));
      if (hurt) { line(p, 20, 28, 26, 40, '#e8f0ff'); line(p, 26, 40, 21, 52, '#e8f0ff'); line(p, 26, 40, 34, 45, '#e8f0ff'); }
      // the keypad, a little screen and the slots, down the right
      bevel(p, 41, 21, 12, 43, '#9aa0aa', '#c8ccd8', '#5c6470');
      rect(p, 43, 24, 8, 5, '#101014'); rect(p, 44, 25, 6, 3, ix(mad ? '#ff3020' : '#60ff90', true));
      for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) rect(p, 43 + i * 3, 32 + j * 3, 2, 2, '#e8e8f0');
      rect(p, 46, 47, 2, 6, '#202024'); rect(p, 43, 57, 8, 2, '#202024');
      for (let x = 43; x < 52; x += 3) rect(p, x, 67, 2, 9, REDD);
      // the flap at the bottom: its mouth, open (with teeth, and a can on its way out) or shut
      if (open) {
        rect(p, 4, 65, 35, 13, '#200808');
        rect(p, 7, 68, 29, 7, ix('#ff8030', true));
        for (let x = 5; x < 37; x += 4) { poly(p, [x, 65, x + 3, 65, x + 1.5, 69], '#f8f8f0'); poly(p, [x, 78, x + 3, 78, x + 1.5, 74], '#f8f8f0'); }
        if (f === 'aim') { rect(p, 17, 68, 10, 6, '#d02828'); rect(p, 17, 68, 2, 6, '#c8ccd8'); rect(p, 21, 70, 4, 2, '#f8f8f8'); }
      } else {
        bevel(p, 4, 66, 35, 11, '#401818', '#5a2828', '#200808');
        rect(p, 7, 69, 29, 5, '#2a0c0c'); rect(p, 7, 69, 29, 1, '#6a3030');
      }
      return p;
    }
    function vending(f, mad) {
      const p = S(96, 96), rand = seeded(603), body = vendingBody(f, mad);
      if (f.startsWith('die') || f === 'dead') {
        const k = f === 'dead' ? 3 : +f[3], q = squash(body, [0.85, 0.55, 0.32, 0.2][k]);
        stamp(p, q, 20, 96 - q.h);
        // sparks, the snacks flying out of it, and at the end, all over the floor round it, with the pop
        if (k < 3) for (let n = 0; n < 10; n++) dot(p, 22 + rand() * 52, 96 - q.h - 4 + rand() * 20, ix(n % 2 ? '#ffe060' : '#ffffff', true));
        if (k === 1 || k === 2) for (let n = 0; n < 9; n++) { const x = 16 + rand() * 64, y = 40 + k * 14 + rand() * 18; rect(p, x, y, 6, 4, SNACKS[n % SNACKS.length]); }
        if (k === 3) {
          ellipse(p, 48, 93, 46, 3, '#6a3a1c');
          for (let n = 0; n < 12; n++) { const x = 4 + rand() * 84, y = 86 + rand() * 7; if (n % 3) rect(p, x, y, 6, 4, SNACKS[n % SNACKS.length]); else { rect(p, x, y, 7, 4, '#d02828'); rect(p, x, y, 1, 4, '#c8ccd8'); } }
          for (let n = 0; n < 4; n++) disc(p, 36 + n * 8, 66 - n * 3, 3 + n, '#5a5a62');
        }
        return outline(p);
      }
      // standing, rocked onto one corner or the other, or not
      const tilt = { walk0: 0.07, walk1: -0.07, rear: -0.15 }[f] || 0, shake = f === 'pain' ? 3 : 0;
      turnOnto(p, body, tilt, tilt > 0 ? 56 : 0, 84, (tilt > 0 ? 76 : 20) + shake, 96);
      if (f === 'rear') for (let n = 0; n < 5; n++) disc(p, 64 + n * 6, 92 - (n % 2) * 3, 3, '#a8a49c');
      if (f === 'charge') for (const y of [24, 40, 56, 72]) { line(p, 6, y, 14, y, '#c8ccd8'); line(p, 82, y, 90, y, '#c8ccd8'); }
      if (f === 'dazed') for (let n = 0; n < 3; n++) {
        const x = 30 + n * 18, y = 4 + (n % 2) * 3;
        poly(p, [x, y - 4, x + 1.3, y - 1.3, x + 4, y, x + 1.3, y + 1.3, x, y + 4, x - 1.3, y + 1.3, x - 4, y, x - 1.3, y - 1.3], ix('#ffe060', true));
      }
      if (mad) for (const x of [24, 72]) { disc(p, x, 9, 3.5, '#d8d8e0'); disc(p, x + (x < 48 ? -3 : 3), 4, 2.5, '#c0c0c8'); }
      return outline(p);
    }
    const vendingSet = (mad) => ({
      walk: [vending('walk0', mad), vending('walk1', mad)], attack: [vending('aim', mad)], windup: [vending('rear', mad)],
      charge: [vending('charge', mad)], pain: [vending('pain', mad)], dazed: [vending('dazed', mad)],
    });
    SPRITES.vending = Object.assign(vendingSet(false), { die: [vending('die0'), vending('die1'), vending('die2')], dead: [vending('dead')] });
    SPRITES.vending.mad = Object.assign(vendingSet(true), { die: SPRITES.vending.die, dead: SPRITES.vending.dead });

    // what flies: spores and sheets of paper, and what they leave when they hit
    function spore(k) {
      const p = S(14, 14);
      disc(p, 7, 7, 5 - k, ix('#a8e040', true)); disc(p, 6, 6, 2.5 - k / 2, ix('#e8ffa0', true));
      for (let n = 0; n < 4; n++) dot(p, 7 + Math.cos(n * 1.6 + k) * 6, 7 + Math.sin(n * 1.6 + k) * 6, ix('#c8ff60', true));
      return p;
    }
    function paper(k) {
      const p = S(16, 14);
      if (k === 0) { poly(p, [1, 4, 13, 1, 15, 10, 3, 13], '#f8f8f8'); line(p, 4, 6, 12, 4, '#a0a0b0'); line(p, 5, 9, 13, 7, '#a0a0b0'); }
      else { poly(p, [2, 6, 14, 5, 14, 8, 2, 9], '#f8f8f8'); rect(p, 4, 7, 8, 1, '#a0a0b0'); }
      return outline(p);
    }
    SPRITES.spore = { fly: [spore(0), spore(1)], splat: [spore(1), spore(2), spore(3)] };
    SPRITES.paper = { fly: [paper(0), paper(1)], splat: [paper(1), paper(0)] };
    // the vending machine's cans of pop, tumbling
    function can(k) {
      const p = S(16, 16);
      if (k === 0) { rect(p, 4, 2, 8, 12, '#d02828'); rect(p, 4, 2, 8, 2, '#c8ccd8'); rect(p, 4, 12, 8, 2, '#8890a0'); rect(p, 5, 4, 1, 8, '#f06060'); rect(p, 6, 7, 5, 2, '#f8f8f8'); }
      else { rect(p, 2, 4, 12, 8, '#d02828'); rect(p, 2, 4, 2, 8, '#c8ccd8'); rect(p, 12, 4, 2, 8, '#8890a0'); rect(p, 4, 5, 8, 1, '#f06060'); rect(p, 7, 6, 2, 5, '#f8f8f8'); }
      return outline(p);
    }
    SPRITES.can = { fly: [can(0), can(1)] };
    // a foam dart's puff off a wall, and a hit on a monster
    function puff(k, c1, c2) {
      const p = S(16, 16), rand = seeded(501 + k);
      for (let n = 0; n < 8 - k * 2; n++) disc(p, 8 + (rand() - 0.5) * (6 + k * 5), 8 + (rand() - 0.5) * (6 + k * 5), 2.5 - k * 0.5, n % 2 ? c1 : c2);
      return p;
    }
    SPRITES.puff = { frames: [puff(0, '#f8f8f8', '#f08020'), puff(1, '#e8e8e8', '#f08020'), puff(2, '#c8c8c8', '#c86018')] };
    SPRITES.dust = { frames: [puff(0, '#c8c8d0', '#9a9aa4'), puff(1, '#b4b4bc', '#8a8a94'), puff(2, '#9a9aa4', '#7a7a84')] };
    SPRITES.goo = { frames: [puff(0, '#a8c870', '#5a8a3c'), puff(1, '#7aaa50', '#3a6a2a'), puff(2, '#5a8a3c', '#3a6a2a')] };
    SPRITES.sparks = { frames: [puff(0, ix('#ffe060', true), ix('#ffffff', true)), puff(1, ix('#ffb030', true), '#8890a0'), puff(2, '#5a5a64', '#3a3a44')] };
    SPRITES.bubbles = { frames: [puff(0, ix('#e8f8ff', true), ix('#80d0ff', true)), puff(1, '#c8ecff', '#60b0e8'), puff(2, '#a0d0f0', '#5090c8')] }; // (a hit on bubble wrap)
    SPRITES.fizz = { frames: [puff(0, '#f8f0e0', '#c88a50'), puff(1, '#e8dcc8', '#a86a38'), puff(2, '#c8b8a0', '#8a5a30')] };

    // ---------- what you pick up ----------
    const item = (w, h, paint) => { const p = S(w, h); paint(p); return [outline(p)]; };
    SPRITES.coffee = item(16, 20, (p) => {
      poly(p, [3, 6, 13, 6, 12, 18, 4, 18], '#f8f8f8'); rect(p, 3, 9, 10, 5, '#c03028'); rect(p, 2, 5, 12, 2, '#3a3a44');
      line(p, 6, 3, 7, 0, '#c8ccd8'); line(p, 10, 3, 9, 0, '#c8ccd8'); rect(p, 4, 7, 2, 10, '#ffffff');
    });
    SPRITES.donut = item(18, 12, (p) => { ellipse(p, 9, 7, 8, 4, '#c88840'); ellipse(p, 9, 6, 7, 3, '#f078a8'); ellipse(p, 9, 6.5, 2.5, 1.2, '#4a2810'); for (let k = 0; k < 6; k++) dot(p, 4 + k * 2, 5 + (k % 2) * 2, ['#f8f8f8', '#40a0e0', '#f0d040'][k % 3]); });
    SPRITES.firstaid = item(22, 18, (p) => { bevel(p, 1, 3, 20, 14, '#28a048', '#60d080', '#187030'); rect(p, 9, 5, 4, 10, '#f8f8f8'); rect(p, 6, 8, 10, 4, '#f8f8f8'); rect(p, 8, 1, 6, 3, '#3a3a44'); });
    SPRITES.hardhat = item(20, 12, (p) => { ellipse(p, 10, 8, 8, 6, '#f0c020'); rect(p, 0, 8, 20, 3, '#f0c020'); rect(p, 0, 10, 20, 1, '#a88010'); rect(p, 9, 2, 2, 7, '#ffe070'); ellipse(p, 7, 5, 2, 1.5, '#ffe890'); });
    SPRITES.vest = item(24, 24, (p) => {
      poly(p, [3, 4, 9, 2, 12, 8, 15, 2, 21, 4, 22, 22, 2, 22], '#f08020'); poly(p, [9, 2, 12, 8, 15, 2], 0);
      rect(p, 2, 12, 20, 3, '#e0e8f0'); rect(p, 2, 17, 20, 3, '#e0e8f0'); rect(p, 6, 3, 2, 19, '#e0e8f0'); rect(p, 16, 3, 2, 19, '#e0e8f0'); rect(p, 11, 9, 2, 13, '#a84c10');
    });
    const darts = (p, x, y, n) => { for (let k = 0; k < n; k++) { rect(p, x + k * 3, y, 2, 7, '#3070e0'); rect(p, x + k * 3, y, 2, 2, '#f08020'); } };
    SPRITES.darts = item(16, 14, (p) => { bevel(p, 1, 5, 14, 8, '#f0f0f0', '#ffffff', '#b0b0b8'); darts(p, 3, 1, 4); rect(p, 3, 8, 10, 2, '#3070e0'); });
    SPRITES.dartbox = item(24, 18, (p) => { bevel(p, 1, 6, 22, 11, '#3070e0', '#70a0ff', '#1840a0'); darts(p, 3, 1, 7); rect(p, 4, 10, 16, 3, '#f08020'); });
    const slug = (p, x, y) => { rect(p, x, y, 4, 7, '#f0c020'); rect(p, x, y, 4, 2, '#f08020'); rect(p, x, y, 1, 7, '#ffe070'); };
    SPRITES.slugs = item(20, 10, (p) => { for (let k = 0; k < 4; k++) slug(p, 1 + k * 5, 2); });
    SPRITES.slugbox = item(24, 18, (p) => { bevel(p, 1, 6, 22, 11, '#c03028', '#f06050', '#801818'); for (let k = 0; k < 4; k++) slug(p, 2 + k * 5, 1); rect(p, 4, 10, 16, 3, '#f0c020'); });
    SPRITES.scatter = item(40, 14, (p) => {
      rect(p, 2, 4, 30, 5, '#f0c020'); rect(p, 2, 4, 30, 1, '#ffe070'); rect(p, 30, 3, 8, 7, '#3a3a44');
      rect(p, 10, 9, 12, 3, '#f08020'); poly(p, [2, 4, 0, 12, 6, 12, 8, 9], '#3a3a44');
    });
    // (the deathmatch's: the foam blaster, the foam dart rifle and its long darts)
    SPRITES.blaster = item(42, 18, (p) => {
      rect(p, 2, 6, 26, 6, '#3070e0'); rect(p, 2, 6, 26, 1, '#70a0ff'); rect(p, 26, 4, 14, 9, '#f08020'); rect(p, 26, 4, 14, 1, '#ffa850');
      ellipse(p, 17, 12, 7, 4, '#88c8f0'); dot(p, 14, 12, '#f08020'); dot(p, 17, 13, '#f08020'); dot(p, 20, 12, '#f08020');
      poly(p, [31, 13, 29, 17, 34, 17, 36, 13], '#202028');
    });
    SPRITES.rifle = item(54, 12, (p) => {
      rect(p, 1, 5, 34, 3, '#3a6a3a'); rect(p, 1, 5, 34, 1, '#5a9a5a'); rect(p, 30, 4, 22, 5, '#2a3a2a'); rect(p, 30, 4, 22, 1, '#4a6a4a');
      rect(p, 18, 1, 14, 3, '#202028'); rect(p, 18, 1, 14, 1, '#4a4a54'); dot(p, 18, 2, ix('#60a0ff', true));
      poly(p, [38, 9, 36, 11, 41, 11, 43, 9], '#202028');
    });
    SPRITES.boltbox = item(24, 20, (p) => {
      bevel(p, 1, 8, 22, 11, '#3a6a3a', '#6a9a6a', '#1c3c1c');
      for (let k = 0; k < 5; k++) { rect(p, 3 + k * 4, 0, 2, 10, '#40a050'); rect(p, 3 + k * 4, 0, 2, 2, '#f08020'); }
      rect(p, 4, 12, 16, 2, '#f0c020');
    });
    // (and the deathmatch's overshield: a roll of bubble wrap)
    SPRITES.bubblewrap = item(26, 20, (p) => {
      bevel(p, 5, 3, 20, 15, '#8ccdf0', '#d0f0ff', '#4a8cc0');
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const x = 9 + c * 4 + (r % 2) * 2, y = 6.5 + r * 4;
        disc(p, x + 0.5, y + 0.5, 1.6, '#5a9ccc'); disc(p, x, y, 1.5, '#c8ecff'); dot(p, x - 0.6, y - 0.8, ix('#ffffff', true));
      }
      ellipse(p, 5, 10.5, 4, 7.5, '#4a8cc0'); ellipse(p, 5, 10.5, 2.8, 6, '#a8dcf8'); ellipse(p, 5, 10.5, 1.4, 3.5, '#4a8cc0'); ellipse(p, 5, 10.5, 0.6, 1.6, '#d0f0ff');
    });
    const fob = (c) => item(12, 14,(p) => { bevel(p, 2, 4, 8, 9, c, light(c, 0.4), dark(c, 0.4)); disc(p, 6, 3, 2.5, '#c8ccd8'); disc(p, 6, 3, 1, 0); rect(p, 4, 7, 4, 2, ix(light(c, 0.6), true)); });
    SPRITES.redfob = fob('#d02828'); SPRITES.bluefob = fob('#3060e0'); SPRITES.yellowfob = fob('#f0c020');

    // ---------- what stands about ----------
    SPRITES.plant = item(34, 60, (p) => {
      poly(p, [9, 44, 25, 44, 23, 59, 11, 59], '#c86a2c'); rect(p, 8, 42, 18, 4, '#e08040'); rect(p, 11, 46, 2, 12, '#e08a50');
      const rand = seeded(601);
      for (let k = 0; k < 14; k++) {
        const a = -Math.PI / 2 + (rand() - 0.5) * 2.6, len = 14 + rand() * 20, x1 = 17 + Math.cos(a) * len, y1 = 42 + Math.sin(a) * len;
        line(p, 17, 42, x1, y1, '#2c6a34', 2); ellipse(p, x1, y1, 4, 2.5, k % 2 ? '#58a848' : '#3a8a40'); dot(p, x1 - 1, y1 - 1, '#a8e070');
      }
    });
    SPRITES.deskchair = item(32, 48, (p) => {
      poly(p, [6, 2, 26, 2, 25, 22, 7, 22], '#3a4a78'); rect(p, 7, 3, 18, 1, '#6a7ab0'); rect(p, 8, 5, 16, 14, '#4a5a8a');
      poly(p, [4, 26, 28, 26, 29, 31, 3, 31], '#3a4a78'); rect(p, 4, 26, 24, 1, '#6a7ab0');
      rect(p, 15, 31, 3, 8, '#8890a0'); poly(p, [3, 40, 29, 40, 31, 43, 1, 43], '#3a3a44');
      for (const x of [3, 10, 22, 29]) disc(p, x, 45, 2.2, '#18181e');
    });
    SPRITES.console = item(34, 46, (p) => {
      // a little cart, with the console on top and its pad hanging off
      rect(p, 3, 18, 28, 3, '#5a5a64'); rect(p, 3, 18, 28, 1, '#8a8a94'); rect(p, 4, 21, 2, 22, '#5a5a64'); rect(p, 28, 21, 2, 22, '#5a5a64');
      rect(p, 6, 32, 22, 2, '#5a5a64'); disc(p, 5, 44, 2, '#18181e'); disc(p, 29, 44, 2, '#18181e');
      bevel(p, 6, 8, 22, 10, '#3a3a50', '#6a6a88', '#202030'); rect(p, 9, 10, 10, 3, '#202030'); rect(p, 10, 11, 8, 1, ix('#f0b030', true));
      disc(p, 24, 12, 1.5, ix('#40ff70', true));
      line(p, 24, 18, 24, 26, '#18181e'); ellipse(p, 24, 28, 5, 3, '#4a4a60'); dot(p, 22, 27, '#e04040'); dot(p, 26, 27, '#40a0e0');
    });
    const cabinet = (paint, label) => item(50, 84, (p) => {
      poly(p, [4, 10, 46, 10, 46, 83, 4, 83], paint); rect(p, 4, 10, 2, 73, light(paint, 0.4)); rect(p, 44, 10, 2, 73, dark(paint, 0.4));
      bevel(p, 6, 2, 38, 10, '#18181e', '#3a3a44', '#000000'); word(p, 8, 4, label, ix('#ffe070', true));
      rect(p, 9, 16, 32, 24, '#101014'); rect(p, 11, 18, 28, 20, ix('#204080', true));
      for (let k = 0; k < 4; k++) rect(p, 14 + k * 6, 30 - (k % 2) * 6, 4, 4, ix(['#ff5050', '#50ff80', '#f0d040', '#60a0ff'][k], true));
      poly(p, [4, 42, 46, 42, 46, 52, 4, 48], dark(paint, 0.25)); disc(p, 16, 45, 2.5, '#e03030'); disc(p, 28, 46, 2, '#30a0e0'); disc(p, 33, 46, 2, '#30a0e0');
      rect(p, 18, 60, 14, 10, '#202028'); rect(p, 22, 63, 6, 2, ix('#ff8030', true));
    });
    SPRITES.cabinet = cabinet('#c03028', 'RACE!');
    SPRITES.pinball = item(50, 78, (p) => {
      rect(p, 6, 2, 38, 30, '#18181e'); rect(p, 8, 4, 34, 26, ix('#ff9830', true)); word(p, 10, 6, 'PINBALL', '#18181e'); disc(p, 25, 21, 7, '#18181e'); disc(p, 25, 21, 5, ix('#ffe070', true));
      poly(p, [2, 34, 48, 34, 46, 50, 4, 50], '#2a2a68'); rect(p, 4, 36, 42, 2, '#6a6ac8'); rect(p, 4, 50, 42, 3, '#c8ccd8');
      for (const x of [6, 42]) rect(p, x, 53, 3, 24, '#c8ccd8');
    });
    SPRITES.cooler = item(26, 60, (p) => {
      ellipse(p, 13, 12, 9, 11, ix('#a8d8f8', true)); ellipse(p, 11, 9, 3, 5, ix('#e0f4ff', true)); rect(p, 8, 20, 10, 3, '#3070e0');
      bevel(p, 4, 22, 18, 36, '#e8e8f0', '#ffffff', '#a8a8b8'); rect(p, 7, 30, 4, 3, '#3070e0'); rect(p, 15, 30, 4, 3, '#e03030'); rect(p, 8, 40, 10, 6, '#c8c8d0');
    });
    SPRITES.monitor = item(28, 26, (p) => {
      bevel(p, 2, 1, 24, 17, '#2a2a34', '#4a4a54', '#101014'); rect(p, 4, 3, 20, 13, ix('#2050a0', true)); rect(p, 6, 5, 9, 2, ix('#f0f0f0', true)); rect(p, 6, 9, 14, 1, ix('#a0c0f0', true)); rect(p, 6, 11, 12, 1, ix('#a0c0f0', true));
      rect(p, 12, 18, 4, 4, '#3a3a44'); rect(p, 7, 22, 14, 3, '#3a3a44');
    });
    // Fitness Room props: a heavy punching bag on a stand and a treadmill
    SPRITES.bag = item(28, 60, (p) => {
      rect(p, 12, 2, 4, 10, '#8890a0'); rect(p, 10, 10, 8, 3, '#3a3a44');
      ellipse(p, 14, 16, 8, 4, '#c02828'); rect(p, 6, 16, 16, 30, '#c02828'); ellipse(p, 14, 46, 8, 4, '#8a1818');
      rect(p, 8, 16, 4, 28, '#e85848'); rect(p, 18, 16, 4, 28, '#8a1818');
      rect(p, 6, 26, 16, 6, '#282830'); word(p, 8, 27, 'GYM', '#f0d040');
      rect(p, 12, 50, 4, 6, '#3a3a44'); ellipse(p, 14, 57, 10, 3, '#282830');
    });
    SPRITES.treadmill = item(44, 52, (p) => {
      rect(p, 8, 6, 28, 14, '#2a2e38'); rect(p, 11, 9, 22, 8, ix('#183858', true));
      rect(p, 13, 12, 6, 2, ix('#40ff70', true)); rect(p, 22, 12, 8, 2, ix('#ffb030', true));
      rect(p, 7, 18, 4, 26, '#6a7280'); rect(p, 33, 18, 4, 26, '#6a7280');
      rect(p, 7, 18, 2, 26, '#a0a8b8'); rect(p, 33, 18, 2, 26, '#a0a8b8');
      poly(p, [2, 42, 42, 42, 44, 50, 0, 50], '#20242c'); rect(p, 6, 44, 32, 4, '#383e4a');
      rect(p, 4, 42, 36, 2, '#d87028');
    });
    // Pressurized fire extinguisher: shoot it to blast monsters nearby (and chain into other tanks!)
    function tank(f) {
      if (f === 'gone') {
        const p = S(32, 14), rand = seeded(615);
        ellipse(p, 16, 10, 14, 3.5, '#d8e4ec'); ellipse(p, 14, 9, 10, 2.5, '#f4f8fc');
        poly(p, [6, 9, 24, 7, 26, 11, 8, 12], '#b02420'); rect(p, 12, 8, 7, 2, '#f0c020');
        speck(p, 4, 7, 24, 5, '#ffffff', 12, rand);
        return outline(p);
      }
      if (f.startsWith('boom')) {
        const k = +f[4], p = S(64, 64), rand = seeded(620 + k);
        const r = [12, 20, 26, 28][k];
        if (k < 2) {
          disc(p, 32, 34, r, ix('#ff7020', true)); disc(p, 32, 34, r * 0.72, ix('#ffd040', true)); disc(p, 32, 34, r * 0.42, ix('#ffffff', true));
        }
        for (let n = 0; n < 18 - k * 3; n++) {
          const a = rand() * 6.28, d = (0.3 + rand() * 0.7) * r;
          disc(p, 32 + Math.cos(a) * d, 34 + Math.sin(a) * d * 0.9, 4 + rand() * 4 - k * 0.5, k < 2 && n % 3 === 0 ? ix('#ffe060', true) : n % 2 ? '#e4f0f8' : '#b8d4e8');
        }
        if (k < 3) for (let n = 0; n < 8; n++) {
          const a = n * 0.8 + k * 0.3;
          line(p, 32 + Math.cos(a) * (r * 0.5), 34 + Math.sin(a) * (r * 0.5), 32 + Math.cos(a) * (r * 1.05), 34 + Math.sin(a) * (r * 1.05), ix('#ffb030', true), 2);
        }
        return p;
      }
      const p = S(24, 42), hot = f === 'fuse';
      // valve, handle, nozzle and black hose
      rect(p, 9, 4, 6, 4, '#c8ccd8'); rect(p, 6, 2, 10, 2, '#3a3a44'); rect(p, 15, 3, 5, 3, '#202028');
      line(p, 18, 6, 21, 22, '#202028', 2); poly(p, [19, 21, 23, 21, 24, 28, 18, 28], '#202028');
      // cylinder body
      const body = hot ? ix('#ff5030', true) : '#d02820', lit = hot ? ix('#ff9060', true) : '#f86050', sh = '#801410';
      ellipse(p, 11, 11, 7, 3.5, body); rect(p, 4, 11, 14, 28, body); ellipse(p, 11, 39, 7, 2.5, sh);
      rect(p, 6, 11, 3, 27, lit); rect(p, 14, 11, 4, 27, sh);
      // yellow warning band & pressure gauge
      rect(p, 4, 19, 14, 7, hot ? ix('#ffe050', true) : '#f0c020'); rect(p, 4, 19, 14, 1, '#fff090'); rect(p, 6, 22, 10, 2, '#202028');
      disc(p, 11, 8, 2, '#f8f8f8'); dot(p, 11, 8, ix('#40ff70', true));
      if (hot) { disc(p, 21, 28, 3, ix('#ffffff', true)); disc(p, 11, 2, 2.5, ix('#ffe060', true)); }
      return outline(p);
    }
    SPRITES.tank = { ok: [tank('ok')], fuse: [tank('fuse')], boom: [tank('boom0'), tank('boom1'), tank('boom2'), tank('boom3')], gone: [tank('gone')] };
    // the flag in the putting green's hole
    SPRITES.flag = item(22, 64, (p) => {
      ellipse(p, 6, 61, 5, 2, '#1a2a1a');
      rect(p, 5, 2, 2, 59, '#e8e8e8'); rect(p, 5, 2, 1, 59, '#ffffff');
      poly(p, [7, 3, 20, 8, 7, 14], '#d02828'); line(p, 8, 5, 16, 8, '#f05858');
    });

  }

  // ---------- your weapons, held up in front of you ----------
  // Each weapon's frames, a picture pixel to a screen pixel: ready, then the frames of a shot. The hands
  // are in your own skin colour, and the sleeves in your shirt's.
  function weapons(skin = '#f8d0a8', shirt = '#3a4a78') {
    const SK = skin, SKL = light(skin, 0.3), SKD = dark(skin, 0.3), SL = shirt, SLL = light(shirt, 0.25), SLD = dark(shirt, 0.35);
    // A fist round a grip, seen from behind: the back of the hand, the knuckles along its top, the thumb
    // up along the left, and the arm in its sleeve going on down off the bottom of the picture, leaning
    // lean pixels over by then. cx is its middle, top the top of the knuckles.
    function hand(p, cx, top, w, h, lean = 0) {
      const x0 = cx - w / 2, x1 = cx + w / 2, ay = top + h - 8, aw = w * 0.74, end = p.h + 4;
      poly(p, [cx - aw / 2, ay, cx + aw / 2, ay, cx + aw / 2 + lean, end, cx - aw / 2 + lean, end], SL);
      poly(p, [cx + aw / 2 - 7, ay, cx + aw / 2, ay, cx + aw / 2 + lean, end, cx + aw / 2 + lean - 10, end], SLD);
      poly(p, [cx - aw / 2, ay, cx - aw / 2 + 4, ay, cx - aw / 2 + lean + 6, end, cx - aw / 2 + lean, end], SLL);
      // the cuff, just under the hand
      const cy = ay + 4, ct = lean * (cy - ay) / (end - ay);
      poly(p, [cx - aw / 2 - 2 + ct, cy, cx + aw / 2 + 2 + ct, cy, cx + aw / 2 + 2 + ct * 1.5, cy + 7, cx - aw / 2 - 2 + ct * 1.5, cy + 7], SLD);
      // the back of the hand: square, with its corners rounded, in shade down the right and along the bottom
      const c = 7;
      poly(p, [x0 + c, top + 2, x1 - c, top + 2, x1, top + 2 + c, x1 - 2, top + h - c, x1 - 2 - c, top + h, x0 + 2 + c, top + h, x0 + 2, top + h - c, x0, top + 2 + c], SKD);
      poly(p, [x0 + c, top + 2, x1 - c - 6, top + 2, x1 - 7, top + 2 + c, x1 - 8, top + h - c - 6, x1 - c - 8, top + h - 6, x0 + 2 + c, top + h - 6, x0 + 2, top + h - c - 6, x0, top + 2 + c], SK);
      // the knuckles, and the lines between the fingers
      for (let k = 0; k < 4; k++) {
        const kx = x0 + w * (0.17 + k * 0.215);
        ellipse(p, kx, top + 5, w * 0.105, 5, k === 3 ? SKD : SK);
        ellipse(p, kx - w * 0.025, top + 3, w * 0.05, 1.8, SKL);
        if (k) line(p, kx - w * 0.105, top + 2, kx - w * 0.1, top + h * 0.38, SKD);
      }
      ellipse(p, x0 + w * 0.3, top + h * 0.55, w * 0.14, h * 0.12, SKL); // (light on the back of the hand)
      // the thumb, up along the grip on the left
      poly(p, [x0 - 2, top + h * 0.75, x0 + 10, top + h * 0.8, x0 + w * 0.3, top - 4, x0 + w * 0.3 - 12, top - 8], SK);
      line(p, x0 + 1, top + h * 0.7, x0 + w * 0.3 - 10, top - 5, SKL, 2);
      ellipse(p, x0 + w * 0.3 - 6, top - 6, 6, 4, SK);
    }
    // a glowing flash where a shot leaves
    function flash(p, x, y, r) {
      disc(p, x, y, r, ix('#ffd060', true)); disc(p, x, y, r * 0.7, ix('#fff0c0', true)); disc(p, x, y, r * 0.4, ix('#ffffff', true));
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3; line(p, x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.6, x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r, ix('#ffd060', true), 2); }
    }
    // a long box seen from behind and a little above, its back end at the bottom (y1, w1 across) and its
    // front up the picture (y0, w0 across): its top, lit down the left, and its right side, side deep
    function box(p, x, y0, w0, y1, w1, side, top, lit, shade) {
      poly(p, [x + w1 / 2, y1, x + w1 / 2 + side, y1 + side * 0.6, x + w0 / 2 + side * 0.7, y0 + side * 0.4, x + w0 / 2, y0], shade);
      poly(p, [x - w1 / 2, y1, x + w1 / 2, y1, x + w0 / 2, y0, x - w0 / 2, y0], top);
      poly(p, [x - w1 / 2 + 3, y1 - 1, x - w1 / 2 + w1 * 0.3, y1 - 1, x - w0 / 2 + w0 * 0.3, y0 + 1, x - w0 / 2 + 2, y0 + 1], lit);
    }
    // The stapler: Linda's kind, red, held out in your fist with its nose forward. Frames: ready, swung
    // forward, the staples flying.
    function stapler(f) {
      const p = pic(220, 200), dx = f === 1 ? 14 : f === 2 ? 10 : 0, dy = f === 1 ? -46 : f === 2 ? -34 : 0, x = 100 + dx, y = 26 + dy;
      // the black base under it, showing on the right, then the red top
      box(p, x + 6, y + 8, 30, y + 122, 42, 12, '#202024', '#3a3a44', '#101014');
      box(p, x, y, 28, y + 112, 40, 10, '#c02828', '#f06060', '#7a1414');
      // the chrome nose, and the hinge at the back
      poly(p, [x - 14, y + 1, x + 14, y + 1, x + 20, y + 5, x + 12, y - 6, x - 12, y - 6], '#c8ccd8'); rect(p, x - 11, y - 6, 22, 2, '#f8f8f8');
      rect(p, x - 20, y + 104, 40, 6, '#8a1818');
      if (f === 2) for (let k = 0; k < 4; k++) { const sx = x - 8 + k * 6, sy = y - 20 - k * 9; rect(p, sx, sy, 9, 2, '#e8e8f0'); rect(p, sx, sy, 1, 4, '#e8e8f0'); rect(p, sx + 8, sy, 1, 4, '#e8e8f0'); }
      hand(p, x + 6, y + 92, 66, 50, 34);
      return outline(p);
    }
    // The foam dart pistol: an orange body with a blue barrel out the front and a dart in it, seen from
    // behind and a little above. Frames: ready, firing, coming back down.
    function pistol(f) {
      const p = pic(220, 200), kick = f === 1 ? 12 : f === 2 ? 5 : 0, x = 108, y = 34 + kick;
      // the barrel, then the body behind it
      box(p, x, y, 22, y + 50, 26, 8, '#3070e0', '#70a0ff', '#1840a0');
      ellipse(p, x, y, 13, 5, '#1840a0'); ellipse(p, x, y + 0.5, 9, 3.5, '#101014');
      if (f !== 1) { ellipse(p, x, y, 5, 2.5, '#f08020'); dot(p, x - 2, y - 1, '#ffb060'); }
      box(p, x, y + 44, 50, y + 104, 62, 12, '#f08020', '#ffa850', '#a84c10');
      rect(p, x - 3, y + 48, 6, 54, '#d86818'); // the rib down the middle
      rect(p, x - 5, y + 40, 10, 8, '#3070e0'); rect(p, x - 5, y + 40, 10, 2, '#70a0ff'); // the front sight
      rect(p, x - 13, y + 94, 26, 10, '#202028'); rect(p, x - 3, y + 94, 6, 5, '#d86818'); // the rear sight, with its notch
      // the back end, facing you
      poly(p, [x - 31, y + 104, x + 31, y + 104, x + 43, y + 111, x + 43, y + 120, x - 31, y + 120], '#c05810');
      rect(p, x - 31, y + 104, 62, 2, '#ff9040');
      if (f === 1) { flash(p, x, y - 20, 17); rect(p, x - 3, y - 50, 6, 10, '#3070e0'); rect(p, x - 3, y - 50, 6, 3, '#f08020'); }
      if (f === 2) { disc(p, x, y - 12, 5, '#e8e8e8'); disc(p, x + 6, y - 20, 4, '#d0d0d0'); }
      hand(p, x + 4, y + 112, 64, 50, 28);
      return outline(p);
    }
    // The foam scattergun: yellow, held in both hands, your left on the pump under the barrel, its wide
    // muzzle full of foam slugs. Frames: ready, firing, pumping back, pumping forward again.
    function scattergun(f) {
      const p = pic(260, 200), kick = f === 1 ? 14 : 0, pp = f === 2 ? 18 : f === 3 ? 9 : 0, x = 132, y = 26 + kick;
      // the barrel, then the back of it, where your right hand holds it
      box(p, x, y, 40, y + 124, 52, 12, '#f0c020', '#ffe070', '#a88010');
      rect(p, x - 2, y + 4, 4, 118, '#c09010');
      box(p, x, y + 118, 56, y + 150, 62, 12, '#3a3a44', '#6a6a74', '#202028');
      // the muzzle, with three slugs in it
      ellipse(p, x, y, 22, 8, '#3a3a44'); ellipse(p, x, y + 1, 19, 6, '#202028');
      for (const hx of [-10, 0, 10]) { ellipse(p, x + hx, y + 1, 4.5, 3, '#101014'); if (f !== 1) { ellipse(p, x + hx, y + 1, 3, 2, '#f08020'); dot(p, x + hx - 1, y, '#ffb060'); } }
      // the pump, round the barrel
      const py = y + 56 + pp;
      box(p, x, py, 52, py + 30, 56, 12, '#4a4a54', '#7a7a84', '#2a2a32');
      for (let k = 6; k < 30; k += 5) rect(p, x - 25, py + k, 52, 2, '#2a2a32');
      if (f === 1) { flash(p, x, y - 24, 24); for (let k = 0; k < 5; k++) disc(p, x - 30 + k * 15, y - 56 - (k % 2) * 10, 4, '#f08020'); }
      hand(p, x - 36, py + 8, 56, 42, -70); // (your left hand, on the pump)
      hand(p, x + 40, y + 128, 64, 48, 40); // (your right, round the grip)
      return outline(p);
    }
    // The foam blaster (the deathmatch's): blue, held in both hands, a clear drum of darts on top that
    // turns as it fires, as fast as you hold it down. Frames: ready, then two of firing.
    function blaster(f) {
      const p = pic(260, 200), kick = f ? 5 + f * 2 : 0, x = 128, y = 30 + kick;
      box(p, x, y, 30, y + 74, 38, 10, '#3070e0', '#70a0ff', '#1840a0');
      for (let k = 12; k < 66; k += 9) rect(p, x - 13, y + k, 26, 2, '#1840a0'); // (the vents in the shroud)
      ellipse(p, x, y, 15, 6, '#1840a0'); ellipse(p, x, y + 0.5, 10, 4, '#101014');
      box(p, x, y + 68, 58, y + 146, 70, 12, '#f08020', '#ffa850', '#a84c10');
      rect(p, x - 3, y + 74, 6, 70, '#d86818');
      // the drum, and the darts going round in it
      ellipse(p, x, y + 102, 26, 13, '#202028'); ellipse(p, x, y + 101, 23, 11, '#88c8f0');
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + f * 0.4; disc(p, x + Math.cos(a) * 15, y + 101 + Math.sin(a) * 7, 2.5, '#f08020'); }
      disc(p, x, y + 101, 4, '#3a3a44'); ellipse(p, x - 9, y + 96, 6, 2, '#d8f0ff');
      if (f === 1) flash(p, x, y - 18, 20); else if (f === 2) flash(p, x + 3, y - 14, 14);
      hand(p, x - 36, y + 50, 54, 40, -64); // (your left hand, on the shroud)
      hand(p, x + 40, y + 136, 64, 48, 40); // (your right, round the grip)
      return outline(p);
    }
    // The foam dart rifle (the deathmatch's): long and dark green, a scope along the top, a long dart in
    // it. Frames: ready, firing, the bolt pulled back for the next.
    function rifle(f) {
      const p = pic(240, 200), kick = f === 1 ? 18 : f === 2 ? 6 : 0, x = 120, y = 8 + kick;
      box(p, x, y, 16, y + 96, 22, 8, '#3a6a3a', '#5a9a5a', '#1c3c1c');
      ellipse(p, x, y, 9, 4, '#1c3c1c'); ellipse(p, x, y + 0.5, 6, 2.5, '#101014');
      if (f !== 1) ellipse(p, x, y, 3, 1.6, '#f08020');
      box(p, x, y + 90, 42, y + 168, 56, 12, '#2a3a2a', '#4a6a4a', '#141c14');
      // the scope
      box(p, x, y + 74, 18, y + 136, 22, 6, '#202028', '#4a4a54', '#101014');
      ellipse(p, x, y + 74, 10, 5, '#101014'); ellipse(p, x, y + 74, 7, 3.5, ix('#60a0ff', true)); dot(p, x - 2, y + 73, ix('#e0f0ff', true));
      ellipse(p, x, y + 136, 12, 6, '#101014');
      // the bolt, on the right
      const bx = f === 2 ? 16 : 0;
      rect(p, x + 24, y + 124 + bx, 14, 6, '#c8ccd8'); rect(p, x + 24, y + 124 + bx, 14, 1, '#f8f8f8'); disc(p, x + 40, y + 127 + bx, 4, '#c8ccd8');
      if (f === 1) flash(p, x, y - 16, 16);
      hand(p, x - 30, y + 70, 50, 38, -56);
      hand(p, x + 36, y + 156, 62, 46, 36);
      return outline(p);
    }
    return {
      stapler: [stapler(0), stapler(1), stapler(2)],
      pistol: [pistol(0), pistol(1), pistol(2)],
      scatter: [scattergun(0), scattergun(1), scattergun(2), scattergun(3)],
      blaster: [blaster(0), blaster(1), blaster(2)],
      rifle: [rifle(0), rifle(1), rifle(2)],
    };
  }

  // ---------- pictures from elsewhere ----------
  // A picture from w x h colours as 0xAABBGGRR, 0 for see-through (a character's, from js/art.js's
  // lookPixels), its colours added to the palette (and the shades worked out again if that's new ones).
  // rows: cut off the empty rows at the top and the bottom only (so a character's frames stay lined up
  // across); otherwise the empty columns too.
  function fromRGBA(px32, w, h, rows) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px32[y * w + x] >>> 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < 0) return pic(1, 1);
    if (rows) { x0 = 0; x1 = w - 1; }
    const p = pic(x1 - x0 + 1, y1 - y0 + 1), before = PAL.length;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const c = px32[y * w + x];
      if (c >>> 24) p.px[(y - y0) * p.w + x - x0] = ix(toHex([c & 255, (c >>> 8) & 255, (c >>> 16) & 255]));
    }
    if (PAL.length !== before) makeShades();
    return p;
  }

  // ---------- the shades ----------
  // 32 rows of the whole palette as the pixels of an ImageData (0xAABBGGRR): row 0 in full light, then
  // darker a row at a time, down to nearly black, except for the glow colours.
  const shades = new Uint32Array(32 * MAX);
  function makeShades() {
    for (let r = 0; r < 32; r++) {
      const k = 1 - (r / 31) * 0.94;
      for (let i = 0; i < PAL.length; i++) {
        const c = PAL[i] || [0, 0, 0], kk = GLOW[i] ? Math.max(k, 0.92) : k;
        // (going dark, things go a little blue, the way the rest of the game's night is)
        const R = c[0] * kk, G = c[1] * kk, B = Math.min(255, c[2] * kk + (1 - kk) * 14);
        shades[r * MAX + i] = (0xff000000 | (Math.round(B) << 16) | (Math.round(G) << 8) | Math.round(R)) >>> 0;
      }
    }
  }
  let painted = false;
  function load() {
    if (!painted) { painted = true; paint(); makeShades(); }
    return { TEX, SPRITES };
  }
  return {
    load, MAX, shades, rgb: (i) => PAL[i], colours: () => PAL.length,
    // (a new skin colour can add to the palette, so its shades are worked out again)
    weapons(skin, shirt) { const w = weapons(skin, shirt); makeShades(); return w; },
    fromRGBA,
    // (for the tests and for painting more later)
    kit: { pic, rect, dot, ellipse, disc, line, poly, bevel, outline, flip, stamp, word, ix, mix, dark, light, seeded, speck },
  };
})();

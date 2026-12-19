// Live Haakon Honk, with other players: two to four of them sharing the waves, the same coworkers
// coming for all of them, each with three geese, and free to knock each other off too. Whoever turns
// up waits in the lobby for the rest. Once at least two are there and they've all pressed start,
// the game starts after a few seconds (straight away if all four spots are taken), unless someone
// else turns up first. LiveHonk in js/game.js draws it.
//
// The game itself is js/honk.js, the same one the browser plays on its own, read from the site's
// files the first time anyone sits down, so the server needs the whole repository, not just this
// folder. If it can't be read, live games are off (sitting down gets 'off') and everything else
// carries on.
//
// It goes on, wave after wave, until everyone's out of geese. Someone who leaves partway through
// (or drops out for too long) is out of the game. If nobody's left, it's called off and the
// lobby's open again. Nobody can join a game that's on. Once it's over, everyone still there is
// back in the lobby for another.
import fs from 'node:fs';
import vm from 'node:vm';

// js/honk.js's VERSION: tools/check_games.mjs stops the site deploying until this matches, so a
// change to the rules always changes this folder too, which is what makes Render deploy the
// server again (a browser only plays live when its rules are the server's)
export const VERSION = 'j61lky';

export const hz = 30; // each tick is STEPS of the game's (it runs at 60 a second)
const STEPS = 2;
const SIZE = 4;
const OVER = 8 * hz; // ticks the results stay up before it's back to the lobby
const FILL = 5 * hz; // ticks a lobby with spots to spare waits, once everyone there is ready

let engine;
// js/honk.js's HONK, or null if it can't be loaded
export function load() {
  if (engine !== undefined) return engine;
  try {
    const ctx = vm.createContext({ window: {} });
    vm.runInContext(fs.readFileSync(new URL('../../js/honk.js', import.meta.url), 'utf8'), ctx, { filename: 'js/honk.js' });
    engine = ctx.window.HONK || null;
  } catch (e) {
    engine = null;
  }
  if (!engine) console.error('Live Haakon Honk is off: js/honk.js could not be loaded');
  return engine;
}

// ph: 'lobby', 'play' or 'over'. slots: who's in each spot, { id, n (their name), r (pressed
// start) }, or null. cd: ticks the lobby's been waiting for anyone else. In a game: g (js/honk.js's
// game), ids (who's playing each player, in order), hold (what each is doing, from input), gn
// (counts games) and n (counts the game's ticks); last: the last game's results.
export function create({ rng }) {
  return { rng, slots: Array(SIZE).fill(null), ph: 'lobby', t: 0, cd: 0, g: null, ids: [], hold: [], gn: 0, n: 0, last: null };
}

const slotOf = (s, id) => s.slots.findIndex((q) => q && q.id === id);
const seatedIds = (s) => s.slots.filter(Boolean).map((q) => q.id);

// Into the first free spot in the lobby. Not if they're all taken ('full'), or a game is on ('busy').
export function sit(s, id, name) {
  if (slotOf(s, id) >= 0) return true;
  if (!load()) return 'off';
  if (s.ph !== 'lobby') return 'busy';
  const i = s.slots.indexOf(null);
  if (i < 0) return 'full';
  s.slots[i] = { id, n: String(name).slice(0, 12), r: false };
  return true;
}

// Out of the lobby, or out of the game. If that was the last one there, the game's off and the
// lobby's open for whoever comes next.
export function stand(s, id) {
  const i = slotOf(s, id);
  if (i < 0) return;
  s.slots[i] = null;
  const j = s.ids.indexOf(id);
  if (s.ph === 'play' && j >= 0) { s.g.retire(j); s.ids[j] = null; s.hold[j] = still(); }
  if (s.ph !== 'lobby' && !s.slots.some(Boolean)) toLobby(s);
}

function toLobby(s) {
  s.ph = 'lobby'; s.g = null; s.ids = []; s.hold = []; s.cd = 0;
  for (const q of s.slots) if (q) q.r = false;
}

// A dropped connection lets go of everything, rather than flying on into the water.
export function away(s, id, gone) {
  const j = s.ids.indexOf(id);
  if (gone && j >= 0 && s.ph === 'play') Object.assign(s.hold[j], { x: 0, a: false, b: false, Q: [] });
}

// What each player is doing: x, a and b as below, and Q, the ticks still to come, oldest first
// ({ q, x, a, b }), got (the newest q in), aq (the newest the game has had) and deep (ticks the
// queue's been longer than it need be).
const still = () => ({ x: 0, a: false, b: false, Q: [], got: 0, aq: 0, deep: 0 });
const QMAX = 30; // ticks of input kept waiting, at most (half a second)

// In the lobby: { go: true } is pressing start ({ go: false } taking it back). In a game, what
// they did a tick at a time (a browser's own 60ths of a second, the game's speed): { q, i: [[x, a,
// b], ...] }, the ticks numbered on from q, each with the way they're steering (x, -1, 0 or 1),
// A (a, 1 or 0) and B (b). The game takes one each tick, and tells them the last it's taken (aq,
// in view), so the browser can run ahead of it with the rest.
export function input(s, id, d) {
  const i = slotOf(s, id);
  if (i < 0 || !d || typeof d !== 'object') return;
  if (s.ph === 'lobby') {
    if (typeof d.go === 'boolean') s.slots[i].r = d.go;
    return;
  }
  const j = s.ids.indexOf(id);
  if (s.ph !== 'play' || j < 0 || !Array.isArray(d.i) || !Number.isInteger(d.q)) return;
  const h = s.hold[j], way = (v) => (v === 1 || v === -1 ? v : 0);
  d.i.slice(0, QMAX).forEach((e, k) => {
    if (!Array.isArray(e) || d.q + k <= h.got) return; // (one it's had already)
    h.got = d.q + k;
    h.Q.push({ q: h.got, x: way(e[0]), a: !!e[1], b: !!e[2] });
  });
  while (h.Q.length > QMAX) h.Q.unshift(merge(h.Q.shift(), h.Q.shift()));
}
// Two ticks of input as one, for catching up: the way they're steering as the later, a button
// down if it was down in either (so a quick flap isn't lost)
const merge = (e, f) => ({ q: f.q, x: f.x, a: e.a || f.a, b: e.b || f.b });

// The game starts, with everyone in the lobby in the order of their spots.
function start(s) {
  const H = load(), here = s.slots.filter(Boolean);
  s.g = H.create({ seed: Math.floor(s.rng() * 2 ** 31) || 1, players: here.map((q) => ({ name: q.n })) });
  s.ids = here.map((q) => q.id);
  s.hold = here.map(still);
  s.ph = 'play'; s.gn++; s.n = 0; s.cd = 0; s.last = null;
  for (const q of here) q.r = false;
}

// One tick of the game: everyone's input in.
function step(s) {
  const g = s.g;
  const ins = g.players.map((p, j) => {
    const h = s.hold[j];
    if (!s.ids[j]) return {};
    if (h.Q.length) {
      // their next tick, or if they've got ahead (a bunch at once after a hiccup), two as one to
      // catch up: straight away if they're well ahead, or now and then if a little
      let e = h.Q.shift();
      h.deep = h.Q.length > 2 ? h.deep + 1 : 0;
      if (h.Q.length > 6 || h.deep > 60) { e = merge(e, h.Q.shift()); h.deep = 0; }
      Object.assign(h, { x: e.x, a: e.a, b: e.b, aq: e.q });
    }
    // (none come yet: what they were doing goes on)
    return { x: h.x, a: h.a, b: h.b };
  });
  g.step(ins);
  s.n++;
  if (g.over()) {
    s.ph = 'over'; s.t = 0;
    s.last = g.places().map((p) => ({ n: p.name, score: p.score, kos: p.kos, tags: p.tags, bumps: p.bumps, left: !!p.left }));
  }
}

export function tick(s) {
  if (s.ph === 'lobby') {
    // everyone's ready: straight on with a full lobby, or with spots to spare (and at least two
    // players), after a few seconds for anyone else to turn up
    const here = s.slots.filter(Boolean);
    if (here.length >= 2 && here.every((q) => q.r)) { if (here.length === SIZE || ++s.cd >= FILL) start(s); }
    else s.cd = 0;
  } else if (s.ph === 'over') {
    if (++s.t >= OVER) toLobby(s);
  } else {
    for (let k = 0; k < STEPS && s.ph === 'play'; k++) step(s);
  }
  return [];
}

export function seated(s) { return seatedIds(s); }

// For a list of tables (see tables.js): which wave it's on. Nobody can join a game that's on.
export function brief(s) {
  return { size: SIZE, ph: s.ph, wave: s.g ? s.g.wave : 0, who: s.slots.filter(Boolean).map((q) => q.n), open: s.ph === 'lobby' ? s.slots.filter((q) => !q).length : 0 };
}

// What id sees. Always: ph, me (their spot in the lobby), hv (js/honk.js's VERSION) and last (the
// last game's results, most points first: { n, score, kos, tags, bumps, left (they left) }). In the
// lobby: slots ({ id, n, r } or null) and cd (seconds until the game starts, or 0). In a game
// ('play', or 'over' once everyone's out): gn and n (see create), who (each player: { id, n }, id
// null once they've left), at (theirs, or -1), and for a browser to run the game ahead on its own,
// sv (the whole game, js/honk.js's save()) and aq (the last tick of their input the game has taken).
export function view(s, id) {
  const me = slotOf(s, id), base = { ph: s.ph, me, hv: load().VERSION, last: s.last };
  if (s.ph === 'lobby') {
    return Object.assign(base, { slots: s.slots.map((q) => q && { id: q.id, n: q.n, r: q.r }), cd: s.cd ? Math.ceil((FILL - s.cd) / hz) : 0 });
  }
  const g = s.g, at = s.ids.indexOf(id);
  return Object.assign(base, {
    gn: s.gn, n: s.n, at,
    who: g.players.map((p, j) => ({ id: s.ids[j], n: p.name })),
    sv: mm(g.save()), aq: at >= 0 ? s.hold[at].aq : 0,
  });
}
// (to the thousandth of a tile, for sending)
const round = (v) => Math.round(v * 1000) / 1000;
const mm = (v) => (typeof v === 'number' ? round(v) : Array.isArray(v) ? v.map(mm) : v);

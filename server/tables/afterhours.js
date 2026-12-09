// The Haakon After Hours deathmatch, against other players: two to four of them, every one for
// themselves, on THE SHOP FLOOR, first to ten knockouts. Whoever starts the lobby is its host (until
// they leave, and then it's the next player in the list), and starts the match whenever they like
// once at least one other player is there. While a match is on, anyone can still join it as long as
// there's a spot free (someone new comes in away from everybody, with nothing to their name yet), but
// not while the results are up. LiveDeathmatch in js/game.js draws it.
//
// The match itself is js/afterhours.js, the same rules the browser plays the game on its own with,
// read from the site's files the first time anyone sits down, so the server needs the whole
// repository, not just this folder. If it can't be read, the deathmatch is off (sitting down gets
// 'off') and everything else carries on.
//
// Someone who leaves partway through (or drops out for too long) is out of it, and if only one is
// left, that's the match over. If nobody's left, it's back to an empty lobby. Once it's over,
// everyone still there is back in the lobby for another.
import fs from 'node:fs';
import vm from 'node:vm';

// js/afterhours.js's VERSION: tools/check_games.mjs stops the site deploying until this matches, so a
// change to the rules always changes this folder too, which is what makes Render deploy the server
// again (a browser only plays live against a server with the very same rules)
export const VERSION = '1j9vf93';

export const hz = 30; // each tick is STEPS of the match's (it runs at 60 a second)
const STEPS = 2;
const SIZE = 4;
const OVER = 10 * hz; // ticks the results stay up before it's back to the lobby
const HIST_MAX = 15, MAX_REWIND = 9; // ticks of position history kept, and max lag-comp rewind (~150 ms)

let engine;
// js/afterhours.js's AFTERHOURS, or null if it can't be loaded
export function load() {
  if (engine !== undefined) return engine;
  try {
    const ctx = vm.createContext({ window: {} });
    vm.runInContext(fs.readFileSync(new URL('../../js/afterhours.js', import.meta.url), 'utf8'), ctx, { filename: 'js/afterhours.js' });
    engine = ctx.window.AFTERHOURS || null;
  } catch (e) {
    engine = null;
  }
  if (!engine) console.error('The deathmatch is off: js/afterhours.js could not be loaded');
  return engine;
}

// ph: 'lobby', 'play' or 'over'. slots: who's in each spot, { id, n (their name) }, or null. host:
// the id of whoever starts it. In a match: g (js/afterhours.js's game), ids (who's playing each
// player in it, in order, null once they've left), hold (what each is doing, from input), gn (counts
// matches), n (counts the match's ticks), ev (what happened since the last view) and evNext (what's
// happened since the last tick, someone leaving, for the next view); last: the last match's results.
export function create({ rng }) {
  return { rng, slots: Array(SIZE).fill(null), host: null, ph: 'lobby', t: 0, arena: 0, g: null, ids: [], hold: [], hist: [], gn: 0, n: 0, ev: [], evNext: [], last: null };
}

const slotOf = (s, id) => s.slots.findIndex((q) => q && q.id === id);
const seatedIds = (s) => s.slots.filter(Boolean).map((q) => q.id);

// Into the first free spot: in the lobby, or in the match if one's on (in the place of whoever left it,
// or after everyone else). Not if they're all taken ('full'), or while the results are up ('busy').
export function sit(s, id, name) {
  if (slotOf(s, id) >= 0) return true;
  if (!load()) return 'off';
  if (s.ph === 'over') return 'busy';
  const i = s.slots.indexOf(null);
  if (i < 0) return 'full';
  const n = String(name).slice(0, 12);
  if (s.ph === 'play') {
    const from = s.g.events.length, k = s.g.join(n);
    if (k < 0) return 'full';
    s.ids[k] = id; s.hold[k] = still();
    s.hist = []; // (where everyone was a moment ago doesn't have them in it, for lag compensation)
    for (const e of s.g.events.slice(from)) s.evNext.push(event(e));
  }
  s.slots[i] = { id, n };
  if (!s.host) s.host = id;
  return true;
}

// Out of the lobby, or out of the match. If that was the last one there, it's back to the lobby.
export function stand(s, id) {
  const i = slotOf(s, id);
  if (i < 0) return;
  s.slots[i] = null;
  if (s.host === id) s.host = seatedIds(s)[0] || null;
  const j = s.ids.indexOf(id);
  if (s.ph === 'play' && j >= 0) {
    const from = s.g.events.length;
    s.g.retire(j); s.ids[j] = null; s.hold[j] = still();
    for (const e of s.g.events.slice(from)) s.evNext.push(event(e)); // (only leaving's: the last tick's have gone out)
    finished(s);
  }
  if (s.ph !== 'lobby' && !s.slots.some(Boolean)) toLobby(s);
}

function toLobby(s) { s.ph = 'lobby'; s.g = null; s.ids = []; s.hold = []; s.hist = []; }

// A dropped connection lets go of everything, rather than running on into a wall and firing.
export function away(s, id, gone) {
  const j = s.ids.indexOf(id);
  if (gone && j >= 0 && s.ph === 'play') Object.assign(s.hold[j], { move: 0, strafe: 0, fire: false, crouch: false, jump: 0, Q: [] });
}

// What each player's doing: move, strafe, pitch, fire, crouch and jump, held until they say otherwise, and
// Q, the ticks still to come, oldest first, got (the newest q in), aq (the newest the match has had)
// and deep (ticks the queue's been longer than it need be).
const still = () => ({ move: 0, strafe: 0, pitch: 0, fire: false, crouch: false, jump: 0, Q: [], got: 0, aq: 0, deep: 0 });
const QMAX = 30; // ticks of input kept waiting, at most (half a second)

// In the lobby: { go: true } from the host starts the match, once there are two or more. In a match,
// what they did a tick at a time (a browser's own 60ths of a second, the match's speed): { q, s, i: [[move,
// strafe, turn, pitch, fire, use, crouch, weapon, cycle, reload, jump, sprint], ...] }, the ticks numbered on from q,
// with s (optional) the server tick the browser had last seen (for hitscan lag compensation), each with
// move and strafe (-1, 0 or 1), turn (radians, to the right), pitch (radians up), fire, use and crouch
// (1 or 0), weapon (a weapon's number, 1 up, to change to it, or 0), cycle (-1, 0 or 1, the weapon before
// or after), reload (1 on the tick R went down, or 0), jump (0 none, 1 held, 2 fresh press or scroll-down)
// and sprint (1 on the tick Shift went down to toggle sprint, or 0).
// The match takes one each tick, and tells them the last it's taken (aq, in view), so the browser can run ahead of it with the rest.
export function input(s, id, d) {
  const i = slotOf(s, id);
  if (i < 0 || !d || typeof d !== 'object') return;
  if (s.ph === 'lobby') {
    if (d.go === true && s.host === id && s.slots.filter(Boolean).length >= 2) start(s);
    return;
  }
  const j = s.ids.indexOf(id);
  if (s.ph !== 'play' || j < 0 || !Array.isArray(d.i) || !Number.isInteger(d.q)) return;
  const h = s.hold[j], AH = load();
  const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0);
  const way = (v) => (v === 1 || v === -1 ? v : 0);
  const seen = Number.isInteger(d.s) && d.s >= 0 ? d.s : -1;
  d.i.slice(0, QMAX).forEach((e, k) => {
    if (!Array.isArray(e) || d.q + k <= h.got) return; // (one it's had already)
    h.got = d.q + k;
    h.Q.push({
      q: h.got, move: way(e[0]), strafe: way(e[1]), turn: num(e[2], -AH.DM_TURN_MAX, AH.DM_TURN_MAX), pitch: num(e[3], -AH.DM_PITCH, AH.DM_PITCH),
      fire: !!e[4], use: !!e[5], crouch: !!e[6], weapon: Number.isInteger(e[7]) ? num(e[7], 0, AH.WEAPONS.length) : 0, cycle: way(e[8]),
      reload: !!e[9], jump: e[10] === 2 ? 2 : e[10] ? 1 : 0, sprint: !!e[11], seen,
    });
  });
  while (h.Q.length > QMAX) h.Q.unshift(merge(h.Q.shift(), h.Q.shift()));
}
// Two ticks of input as one, for catching up: held as the later has it, the turns added together, and
// a press in either (so a quick one isn't lost)
const merge = (e, f) => ({
  q: f.q, move: f.move, strafe: f.strafe, turn: e.turn + f.turn, pitch: f.pitch, fire: e.fire || f.fire, use: e.use || f.use,
  crouch: f.crouch, weapon: f.weapon || e.weapon, cycle: f.cycle || e.cycle, reload: e.reload || f.reload,
  jump: e.jump === 2 || f.jump === 2 ? 2 : f.jump, sprint: e.sprint || f.sprint, seen: f.seen >= 0 ? f.seen : e.seen,
});

// The match starts, with everyone in the lobby in the order of their spots.
// Automatically picks THE SHIPPING BAY (arena 1) when more than 2 players are in the lobby,
// and THE SHOP FLOOR (arena 0) for 2 players.
function start(s) {
  const here = s.slots.filter(Boolean);
  s.arena = here.length > 2 ? 1 : 0;
  s.g = load().create({ dm: true, arena: s.arena, seed: Math.floor(s.rng() * 2 ** 31) || 1, players: here.map((q) => ({ name: q.n })) });
  s.ids = here.map((q) => q.id);
  s.hold = here.map(still);
  s.hist = [];
  s.ph = 'play'; s.gn++; s.n = 0; s.ev = []; s.evNext = []; s.last = null;
}

// One tick of the match: everyone's input in, with short-window hitscan lag compensation.
function step(s) {
  const g = s.g;
  if (g.phase === 'play') {
    s.hist.push({ n: s.n, ps: g.players.map((p) => ({ x: p.x, y: p.y, z: p.z, h: p.h, dead: p.dead, left: p.left })) });
    if (s.hist.length > HIST_MAX) s.hist.shift();
  }
  let lag = null;
  const ins = g.players.map((p, j) => {
    const h = s.hold[j];
    if (!s.ids[j]) return {};
    let e = null;
    if (h.Q.length) {
      // their next tick, or if they've got ahead (a bunch at once after a hiccup), two as one to
      // catch up: straight away if they're well ahead, or now and then if a little
      e = h.Q.shift();
      h.deep = h.Q.length > 2 ? h.deep + 1 : 0;
      if (h.Q.length > 6 || h.deep > 60) { e = merge(e, h.Q.shift()); h.deep = 0; }
      Object.assign(h, { move: e.move, strafe: e.strafe, pitch: e.pitch, fire: e.fire, crouch: e.crouch, jump: e.jump === 1 ? 1 : 0, aq: e.q });
      if (e.fire && e.seen >= 0 && e.seen < s.n && s.hist.length) {
        const want = Math.max(s.n - MAX_REWIND, e.seen);
        let snap = null;
        for (let k = s.hist.length - 1; k >= 0; k--) { if (s.hist[k].n <= want) { snap = s.hist[k].ps; break; } }
        if (snap) { if (!lag) lag = []; lag[j] = snap; }
      }
    }
    // (none come yet: what they were holding goes on, but nothing new)
    return e || { move: h.move, strafe: h.strafe, pitch: h.pitch, fire: h.fire, crouch: h.crouch, jump: h.jump };
  });
  g.step(ins, lag);
  s.n++;
  for (const e of g.events) s.ev.push(event(e));
  finished(s);
}

// once it's won: the results, winner first
function finished(s) {
  const g = s.g;
  if (s.ph !== 'play' || g.phase !== 'done') return;
  s.ph = 'over'; s.t = 0;
  s.last = g.places().map((k) => ({ k, n: g.players[k].name, kills: g.players[k].kills, deaths: g.players[k].deaths, left: !!g.players[k].left }));
}

// js/afterhours.js's events, with their numbers to the millimetre
const event = (e) => {
  const o = {};
  for (const k in e) o[k] = typeof e[k] === 'number' ? round(e[k]) : e[k];
  return o;
};
const round = (v) => Math.round(v * 1000) / 1000;

export function tick(s) {
  if (s.ph === 'over') {
    if (++s.t >= OVER) toLobby(s);
  } else if (s.ph === 'play') {
    s.ev = s.evNext; s.evNext = [];
    for (let k = 0; k < STEPS && s.ph === 'play'; k++) step(s);
  }
  return [];
}

export function seated(s) { return seatedIds(s); }

// For a list of tables (see tables.js): open counts the spots free in the lobby or a match that's on
// (none while the results are up), and a is the arena a match is on.
export function brief(s) {
  return { size: SIZE, ph: s.ph, a: s.ph === 'lobby' ? -1 : s.arena, who: s.slots.filter(Boolean).map((q) => q.n), open: s.ph === 'over' ? 0 : s.slots.filter((q) => !q).length };
}

// What id sees. Always: ph, me (their spot in the lobby), av (js/afterhours.js's VERSION) and last (the
// last match's results, winner first: { n, kills, deaths, left (they left) }). In the lobby: slots
// ({ id, n } or null) and host (the spot of whoever starts it). In a match ('play', or 'over' once it's
// been won): gn and n (see create), who (each player: { id, n }, id null once they've left), at
// (theirs, or -1), and for a browser to run the match ahead on its own, sv (the whole match,
// js/afterhours.js's save()) and aq (the last tick of their input the match has taken), and ev (what
// happened since the last view).
export function view(s, id) {
  const me = slotOf(s, id), base = { ph: s.ph, me, av: load().VERSION, last: s.last };
  if (s.ph === 'lobby') return Object.assign(base, { a: s.slots.filter(Boolean).length > 2 ? 1 : 0, slots: s.slots.map((q) => q && { id: q.id, n: q.n }), host: slotOf(s, s.host) });
  const g = s.g, at = s.ids.indexOf(id);
  return Object.assign(base, {
    gn: s.gn, n: s.n, at, a: s.arena,
    who: g.players.map((p, j) => ({ id: s.ids[j], n: p.name })),
    sv: tidy(g.save()), aq: at >= 0 ? s.hold[at].aq : 0,
    ev: s.ph === 'play' ? s.ev : [],
  });
}
// (to a tenth of a millimetre, for sending)
const tidy = (v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : Array.isArray(v) ? v.map(tidy) : v);

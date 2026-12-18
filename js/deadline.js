// Deadline: the walls close in on every office computer. This is the rules: the clock in the middle,
// your pointer going round it, the walls coming in from every side, and the days of the week. Nothing
// in here draws or reads keys (DeadlineGame in js/game.js does that), so the same walls could come in
// for two players at once one day, and server/test/deadline.test.js plays them with no browser.
//
//   const g = DEADLINE.create({ players: [{ name, ai, react, look }], seed })
//   g.step(inputs)   // one tick (a 60th of a second). inputs[i] is what player i is doing this
//                    // tick, if they aren't ai: { turn: -1 (Left held: round the other way from the
//                    // clock's hands), 0 or 1 (Right held: the way the hands go) }
//   g.over()         // whether everybody's been caught
//   g.score(p)       // how long p lasted, in hundredths of a second
//   g.save()         // everything the game is, as plain data (for JSON), and
//   g.load(saved)    // back again
//   g.players, g.walls, g.t (ticks since it started), g.phase ('play' or 'over'), g.day (which of
//   DAYS it is), g.spin (how far round the whole thing has turned, for drawing), g.events (what
//   happened this tick, for the sounds and the words on the screen)
//
// How it plays: the screen is cut into six sides round a clock, like the slices of a pie. Your
// pointer goes round the clock at R from its middle, and Left and Right take it round, TURN at a
// tick, so it crosses a side in STEP ticks. Walls come in from the edge of the screen (SPAWN) along
// the sides, all at the same speed, and a wall that reaches you on your side catches you. One on
// the side next to you just stops you going that way until it's gone by, as it would a real
// pointer at the edge of the screen. The whole thing turns as it goes (spin), which changes nothing
// but how it looks, and every so often turns back the other way.
//
// The walls come in patterns (PATTERNS), each laid out in beats: a beat is long enough to get
// from one side to the next with time to spare (the day's slack), so every pattern can be got
// through however fast the walls come. Between two patterns there's always time to get from
// anywhere you could be at the end of one to somewhere safe at the start of the next.
//
// The days: every DAYS[i].at seconds it's the next day, with the walls quicker, less time to spare,
// more patterns and more spin. After the last day the walls go on getting quicker (FASTER), so
// there's no top score: in the end they're too quick for anybody.
//
// A player marked ai is played by the computer, for the tests: it works out where it can go to
// last longest, seeing the walls inside look (from the middle), and only thinks again every
// react ticks (1 is as sharp as it gets), going on with its plan in between.
//
//   DEADLINE.DAYS     // the days: name, when (seconds), wall speed, slack, spin, the patterns that come
//   DEADLINE.VERSION  // a fingerprint of this file
window.DEADLINE = (function engine() {
  const SIDES = 6, SIDE = Math.PI * 2 / SIDES; // the six sides, each this wide (radians)
  const TURN = Math.PI / 30, STEP = Math.round(SIDE / TURN); // how far round you go in a tick, and ticks to cross a side
  const CORE = 22; // the clock in the middle: walls are gone once they reach it
  const R = 30, H = 6; // you: how far out from the middle, and how far your pointer reaches out from there
  const SPAWN = 230; // where the walls come in from (just past the corners of the screen)
  const LEN = 0.6; // how thick a wall usually is, in beats
  const FIRST = 40; // ticks before the first wall comes in at the edge
  // The days. at: when it starts (seconds); v: how fast the walls come in (screen pixels a tick);
  // slack: ticks in a beat, as so many STEPs; spin: how fast it turns; turns: the chance it turns
  // back the other way after a pattern; pats: the patterns that can come (see PATTERNS).
  const DAYS = [
    { name: 'MONDAY', at: 0, v: 1.9, slack: 2.0, spin: 0.008, turns: 0, pats: ['gap', 'switch', 'thirds', 'pairs'] },
    { name: 'TUESDAY', at: 10, v: 2.2, slack: 1.85, spin: 0.012, turns: 0.3, pats: ['gap', 'switch', 'thirds', 'pairs', 'stairs'] },
    { name: 'WEDNESDAY', at: 20, v: 2.5, slack: 1.7, spin: 0.016, turns: 0.35, pats: ['gap', 'switch', 'thirds', 'pairs', 'stairs', 'spiral'] },
    { name: 'THURSDAY', at: 30, v: 2.8, slack: 1.55, spin: 0.02, turns: 0.4, pats: ['switch', 'thirds', 'pairs', 'stairs', 'spiral', 'tunnel'] },
    { name: 'FRIDAY', at: 45, v: 3.1, slack: 1.45, spin: 0.024, turns: 0.45, pats: ['switch', 'thirds', 'pairs', 'stairs', 'spiral', 'tunnel', 'zigzag'] },
    { name: 'OVERTIME', at: 60, v: 3.4, slack: 1.35, spin: 0.028, turns: 0.5, pats: ['switch', 'thirds', 'pairs', 'stairs', 'spiral', 'tunnel', 'zigzag'] },
    { name: 'THE WEEKEND', at: 90, v: 3.7, slack: 1.3, spin: 0.032, turns: 0.5, pats: ['switch', 'thirds', 'pairs', 'stairs', 'spiral', 'tunnel', 'zigzag'] },
    { name: 'ALL-NIGHTER', at: 120, v: 4.0, slack: 1.25, spin: 0.036, turns: 0.5, pats: ['switch', 'thirds', 'pairs', 'stairs', 'spiral', 'tunnel', 'zigzag'] },
  ];
  const FASTER = 0.1; // after the last day: how much quicker the walls get every 10 seconds, for ever
  // The patterns, each a list of walls { s: side, at: beats from the start, len: beats long },
  // made fresh each time with n (how many times round, for the ones that repeat). They're turned
  // round to a random side, and some are flipped, as they come in.
  const row = (at, open, len = LEN) => {
    const out = [];
    for (let s = 0; s < SIDES; s++) if (!open.includes(s)) out.push({ s, at, len });
    return out;
  };
  const PATTERNS = {
    // a wall all the way round but one side
    gap: { n: [1, 1], make: () => row(0, [0]) },
    // a gap on one side, then on the far side, back and forth
    switch: { n: [2, 4], make: (n) => [].concat(...Array.from({ length: n }, (_, i) => row(i * 4.2, [i % 2 ? 3 : 0]))) },
    // every other side, then the others
    thirds: { n: [3, 5], make: (n) => [].concat(...Array.from({ length: n }, (_, i) => row(i * 2, i % 2 ? [0, 2, 4] : [1, 3, 5]))) },
    // two gaps across from each other, a side further round each time
    pairs: { n: [3, 5], make: (n) => [].concat(...Array.from({ length: n }, (_, i) => row(i * 2, [i % 3, i % 3 + 3]))) },
    // the gap goes round a side at a time
    stairs: { n: [4, 7], make: (n) => [].concat(...Array.from({ length: n }, (_, i) => row(i * 1.9, [i % SIDES]))) },
    // a wall comes round a side at a time, and you keep ahead of it
    spiral: { n: [8, 14], make: (n) => Array.from({ length: n }, (_, i) => ({ s: i % SIDES, at: i * 1.05, len: 2 })) },
    // a long wall down one side, and gaps either side of it, so you go all the way round
    tunnel: { n: [2, 4], make: (n) => [{ s: 0, at: 0, len: (n - 1) * 5.4 + LEN }].concat(...Array.from({ length: n }, (_, i) => row(i * 5.4, [0, i % 2 ? 5 : 1]))) },
    // gaps a side either way of the last, quickly
    zigzag: { n: [5, 8], make: (n) => [].concat(...Array.from({ length: n }, (_, i) => row(i * 1.9, [i % 2])))},
  };

  // seeded random numbers, carrying on from o.s
  function rng(o) {
    o.s = (o.s + 0x6d2b79f5) | 0;
    let x = Math.imul(o.s ^ (o.s >>> 15), 1 | o.s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }
  const wrapA = (a) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  // which side an angle is on
  const sideOf = (a) => Math.floor(wrapA(a) / SIDE) % SIDES;
  // how many sides apart two sides are, the short way round
  const apart = (a, b) => { const d = Math.abs(a - b) % SIDES; return Math.min(d, SIDES - d); };
  // the day it is at tick t, and how fast the walls are coming then
  const dayAt = (t) => { let d = 0; while (d + 1 < DAYS.length && t >= DAYS[d + 1].at * 60) d++; return d; };
  const speedAt = (t) => {
    const d = dayAt(t), last = DAYS[DAYS.length - 1];
    return DAYS[d].v + (d === DAYS.length - 1 ? Math.floor((t - last.at * 60) / 600) * FASTER : 0);
  };
  // whether a wall is where you are, on its side, at distance r out from the middle
  const across = (w, r) => w.r < r + H && w.r + w.len > r;

  function create(opts) {
    opts = opts || {};
    const g = {};
    const rand = { s: (opts.seed >>> 0) || 1 };
    g.players = (opts.players || [{ name: 'You' }]).map((p) => ({
      name: p.name || 'You', ai: !!p.ai, react: p.react || 1, look: p.look || SPAWN,
      a: SIDE / 2 + TURN / 2, out: false, t: 0, plan: [], push: 0,
    }));
    g.walls = []; // { s, r: how far out its near edge is, len: how thick }
    g.t = 0; g.phase = 'play'; g.day = 0; g.spin = 0; g.spinDir = 1; g.events = [];
    g.tail = SPAWN + FIRST * DAYS[0].v; // where the last pattern ends (it comes in with the walls)
    g.last = null; // the sides open at the end of the last pattern
    let gid = 0;
    const say = (e) => g.events.push(e);

    // the next pattern, laid out from just after the end of the last
    function lay() {
      const day = DAYS[g.day], v = speedAt(g.t), beat = STEP * day.slack * v; // (a beat, in pixels)
      const name = day.pats[Math.floor(rand_() * day.pats.length)], pat = PATTERNS[name];
      const n = pat.n[0] + Math.floor(rand_() * (pat.n[1] - pat.n[0] + 1));
      const turn = Math.floor(rand_() * SIDES), flip = rand_() < 0.5;
      const walls = pat.make(n).map((w) => ({ s: ((flip ? -w.s : w.s) + turn + SIDES * 2) % SIDES, at: w.at, len: w.len }));
      // the sides you could be on as it starts, and as it ends
      const start = Math.min(...walls.map((w) => w.at)), end = Math.max(...walls.map((w) => w.at + w.len));
      const openAt = (when) => { const shut = new Set(walls.filter((w) => w.at <= when && w.at + w.len >= when).map((w) => w.s)); return [...Array(SIDES).keys()].filter((s) => !shut.has(s)); };
      const first = openAt(start), last = openAt(end - 0.001);
      // time to get from anywhere open at the end of the last one to somewhere open at the start of this
      const need = g.last ? Math.max(...g.last.map((a) => Math.min(...first.map((b) => apart(a, b))))) : 0;
      const from = Math.max(g.tail, SPAWN) + (need + 1.2) * beat;
      for (const w of walls) g.walls.push({ id: ++gid, s: w.s, r: from + (w.at - start) * beat, len: w.len * beat });
      g.tail = from + (end - start) * beat;
      g.last = last.length ? last : [...Array(SIDES).keys()];
      g.pattern = name;
      // (and now and then the whole thing turns back the other way)
      if (rand_() < day.turns) { g.spinDir = -g.spinDir; say({ e: 'turn' }); }
    }
    function rand_() { return rng(rand); }

    // whether a wall is across side s at distance r
    const blocked = (s, r) => g.walls.some((w) => w.s === s && across(w, r));
    function move(p, turn) {
      if (!turn) { p.push = 0; return; }
      const a = p.a + turn * TURN, from = sideOf(p.a), to = sideOf(a);
      if (to !== from && blocked(to, R)) {
        // up against a wall on the next side: as far as you can go
        p.a = turn > 0 ? (from + 1) * SIDE - 1e-4 : from * SIDE + 1e-4;
        p.a = wrapA(p.a);
        if (!p.push) say({ e: 'bump', p: g.players.indexOf(p) });
        p.push = 1;
        return;
      }
      p.push = 0;
      p.a = wrapA(a);
    }

    // The computer's way: for every place it could be over the next few ticks (each a TURN apart
    // all the way round), how long it can last from there, going back from the furthest it can see.
    // Lasting longest comes first; after that it likes room, so it gets out of the way early
    // rather than at the last moment.
    function think(p) {
      const seen = g.walls.filter((w) => w.r < p.look), N = Math.round(Math.PI * 2 / TURN), ROOM = 30;
      // how far the walls will have come in i ticks from now (they speed up on a new day)
      const went = [0];
      while (went[went.length - 1] < Math.min(p.look, SPAWN) - R && went.length < 400) went.push(went[went.length - 1] + speedAt(g.t + went.length));
      const far = Math.max(1, went.length - 1);
      // shut[i][s]: whether side s has a wall across you i ticks from now; room[i][s]: ticks till it has
      const shut = Array.from({ length: far + 1 }, () => new Array(SIDES).fill(false));
      for (const w of seen) for (let i = 0; i <= far; i++) if (across({ r: w.r - went[i], len: w.len }, R)) shut[i][w.s] = true;
      const room = Array.from({ length: far + 1 }, () => new Array(SIDES).fill(ROOM));
      for (let i = far - 1; i >= 0; i--) for (let s = 0; s < SIDES; s++) room[i][s] = shut[i][s] ? 0 : Math.min(ROOM, room[i + 1][s] + 1);
      const at = (k) => wrapA(p.a + k * TURN), sideK = Array.from({ length: N }, (_, k) => sideOf(at(k)));
      // where a move d takes it from place k at tick i (a wall on the next side stops it)
      const to = (i, k, d) => { const k2 = (k + d + N) % N; return d && sideK[k2] !== sideK[k] && shut[i][sideK[k2]] ? k : k2; };
      // next[k]: what place k is worth a tick on: the tick it lasts to (times 1000), and the room it has on the way
      let next = new Array(N).fill(far * 1000), go = [];
      for (let i = far; i >= 1; i--) {
        const here = new Array(N), how = new Array(N);
        for (let k = 0; k < N; k++) {
          const s = sideK[k];
          if (shut[i][s]) { here[k] = (i - 1) * 1000; how[k] = 0; continue; }
          let best = -1, pick = 0;
          for (const d of [0, 1, -1]) {
            const val = i === far ? far * 1000 : next[to(i, k, d)];
            if (val > best) { best = val; pick = d; }
          }
          here[k] = best + room[i][s] / ROOM; how[k] = pick;
        }
        go[i] = how; next = here;
      }
      // from where it is now (k = 0): the move that's worth most, then the plan from there
      let best = -1, pick = 0;
      for (const d of [0, 1, -1]) {
        const val = next[to(0, 0, d)];
        if (val > best) { best = val; pick = d; }
      }
      const plan = [pick];
      let k = to(0, 0, pick);
      for (let i = 1; i < Math.min(far, p.react); i++) {
        const d = go[i] ? go[i][k] : 0;
        plan.push(d); k = to(i, k, d);
      }
      p.plan = plan;
    }

    g.step = function (inputs) {
      g.events = [];
      if (g.phase === 'over') return;
      g.t++;
      const v = speedAt(g.t);
      g.players.forEach((p, i) => {
        if (p.out) return;
        let turn;
        if (p.ai) {
          if (!p.plan.length || (g.t % p.react) === 0) think(p);
          turn = p.plan.shift() || 0;
        } else turn = Math.sign(((inputs && inputs[i]) || {}).turn || 0);
        move(p, turn);
      });
      for (const w of g.walls) w.r -= v;
      g.tail -= v;
      g.walls = g.walls.filter((w) => w.r + w.len > CORE);
      g.players.forEach((p, i) => {
        if (p.out) return;
        if (blocked(sideOf(p.a), R)) { p.out = true; say({ e: 'caught', p: i }); return; }
        p.t = g.t;
      });
      // a new day
      const d = dayAt(g.t);
      if (d !== g.day) { g.day = d; say({ e: 'day', n: d }); }
      if (g.t % 600 === 0 && g.t >= DAYS[DAYS.length - 1].at * 60 + 600) say({ e: 'faster' });
      g.spin += DAYS[g.day].spin * g.spinDir;
      while (g.tail < SPAWN + 4 * v) lay();
      if (g.players.every((p) => p.out)) { g.phase = 'over'; say({ e: 'over' }); }
    };
    g.over = () => g.phase === 'over';
    g.score = (p) => Math.floor(p.t * 5 / 3);
    g.speed = () => speedAt(g.t);
    g.save = () => JSON.parse(JSON.stringify({ s: rand.s, gid, t: g.t, phase: g.phase, day: g.day, spin: g.spin, spinDir: g.spinDir, tail: g.tail, last: g.last, pattern: g.pattern, walls: g.walls, players: g.players }));
    g.load = (d) => {
      rand.s = d.s; gid = d.gid; g.t = d.t; g.phase = d.phase; g.day = d.day; g.spin = d.spin; g.spinDir = d.spinDir;
      g.tail = d.tail; g.last = d.last && d.last.slice(); g.pattern = d.pattern;
      g.walls = JSON.parse(JSON.stringify(d.walls));
      d.players.forEach((p, i) => Object.assign(g.players[i], JSON.parse(JSON.stringify(p))));
    };
    while (g.tail < SPAWN + 4 * DAYS[0].v) lay();
    lay();
    return g;
  }

  // a fingerprint of this file's rules, the same in every copy that has the same rules
  let VERSION = 2166136261;
  for (const ch of String(engine).replace(/\r/g, '')) VERSION = Math.imul(VERSION ^ ch.charCodeAt(0), 16777619);
  VERSION = (VERSION >>> 0).toString(36);

  return { create, DAYS, PATTERNS, SIDES, SIDE, TURN, STEP, CORE, R, H, SPAWN, FASTER, sideOf, speedAt, dayAt, VERSION };
})();

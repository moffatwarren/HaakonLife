// Haakon Honk, the flying game on the lunch room's third arcade cabinet: everyone rides a Canada
// goose over a lake, and coworkers on gulls, crows and loons come at you in waves. Bump into one and
// whoever's higher knocks the other off their bird. A coworker you knock off lands dazed on a ledge:
// fly into them before they get up for more points, or they whistle up a tougher bird and come back.
// This is the lake, the flying, the jousting and how the coworkers fly; nothing in here draws or
// reads keys (js/game.js's HonkGame and LiveHonk do that), so the game server runs it as it is for
// a live game (server/tables/honk.js), where two to four of you share the waves.
//
//   const g = HONK.create({ players: [{ name, ai, skill }], seed })
//   g.step(inputs)   // one tick (a 60th of a second). inputs[i] is what player i is doing, if
//                    // they aren't ai: { x, a, b }, the way they're holding (x -1 left, 0, 1 right)
//                    // and whether A (flap) and B (honk) are down
//   g.over()         // whether everybody's out of lives
//   g.places()       // the players, most points first
//   g.retire(i)      // player i is out (they left a live game): gone from the lake
//   g.save()         // everything the game is, as plain arrays and numbers (for JSON), and
//   g.load(saved)    // back again into a game with the same players: a live game's server sends
//                    // it, so a browser can carry on from there a little ahead
//   g.players, g.foes (the coworkers), g.swan (null, or the angry swan), g.wave, g.phase ('ready',
//   'play', 'clear' between waves, then 'over'), g.t (ticks into the phase), g.events (what
//   happened this tick, for the sounds and the words on the screen)
//
// Everything is in tiles from the top left of the screen (20 across, 15 down), y going down, and
// the lake wraps round: off one side and you're on at the other. A rider: x, y (the middle of the
// bird's feet), vx, vy (tiles a second), face (1 right, -1 left), gnd (the ledge they're standing on,
// or -1 in the air), st (what's happening to them: see ST), t (ticks of it), safe (ticks nothing can
// knock them off), fl (ticks since they last flapped), ia and ib (A and B down last tick), lo (ticks
// low over the water), esc (flaps towards getting away from the pike). A player also has lives,
// score, kos (coworkers knocked off), tags (dazed ones caught), bumps (other players knocked off),
// next (the score for another life), lost (lives lost this wave) and ix (the way they last steered). A coworker also has tier
// (see TIERS), w (which coworker, for the pictures) and its plans: tk (ticks till it thinks again),
// gx and gy (where it's heading).
//
// A flaps, every press; held, it keeps flapping, a little slower. Left and right steer: in the air
// they speed you up slowly, and a flap with a direction held gives you a push that way; on a ledge
// the goose runs, and turning round skids. B honks, which does nothing at all but make everyone hear
// it. Bumping into a coworker: whoever's feet are higher, by more than TIE, knocks the other off;
// otherwise you bounce apart. Players can knock each other off too. Hitting a ledge from below or
// from the side bounces you off it. Touch the water and you've lost a life (or a coworker's gone),
// and from the second wave a pike lies in wait: fly low over the water for long and it grabs your
// goose's feet, and pulls you under unless you flap free in time.
//
// Waves: each wave's coworkers come in a few at a time on the ledges, more of them and on tougher
// birds as it goes on. Knock them all off and catch or lose all the dazed ones to clear it. Every
// third wave is a survival wave, worth SURVIVE to everyone who doesn't lose a life in it. Take too
// long over a wave and the angry swan comes for you: it knocks anyone off, unless they meet it head
// on with their stick level with it, which drives it off for SWAN_PTS. There's no last wave.
//
//   HONK.LEDGES, HONK.SPAWNS, HONK.TIERS (gull, crow, loon: how they fly and what they're worth),
//   HONK.ST (what can happen to a rider), HONK.W, HONK.H, HONK.BW, HONK.BH (a rider's half-width and
//   height), HONK.WATER (where the water is), HONK.VERSION (a fingerprint of this file: a browser only
//   runs a live game ahead of the server when the server has the very same copy)
window.HONK = (function engine() {
  const DT = 1 / 60, W = 20, H = 15;
  const GRAV = 14, FALL = 9, FLAP = 5.2, RISE = 7.5, FLAP_X = 1.3, FLAP_HOLD = 13; // falling, and flapping: up, the most up, the push a direction gives, ticks between flaps holding A
  const AIR_ACC = 3.2, DRAG = 0.35, TOP = 6.4, RUN = 4.6, RUN_ACC = 14, SKID = 24, STOP = 10; // steering in the air, on a ledge, and the top speed
  const BW = 0.45, BH = 1.4, TIE = 0.2; // a rider's half-width and height; how much higher you need to be to win a bump
  const LIVES = 3, EXTRA = 20000, MOST = 5; // lives, points for another, and the most you can have
  const SAFE = 150, GONE = 100, SPAWN = 50, DAZE = 330, CALL = 70; // ticks: safe once you're back, gone before you're back, coming in, dazed, a bird swooping in
  const WATER = 14.6, LOW = 12.6; // the water's surface, and how low is low enough for the pike
  const PIKE_FROM = 2, PIKE_WAIT = 45, PIKE_PULL = 80, PIKE_FREE = 5; // the pike: from which wave, ticks low before it bites, ticks to pull you under, flaps to get free
  const SWAN_AFTER = 45 * 60, SWAN_AGAIN = 25 * 60, SWAN_SPEED = 7, SWAN_PTS = 1000; // the angry swan: how long into a wave, how soon after it's driven off, its speed, what driving it off is worth
  const READY = 120, CLEAR = 170, BOUNCE = 3.2; // ticks: the wave's name up, the cleared wave's; how hard a tie bounces you apart
  const SURVIVE = 3000, BUMP_PTS = 750, TAG = [250, 500, 750, 1000]; // a survival wave, knocking another player off, each dazed coworker caught in a row
  const ST = { FLY: 0, SPAWN: 1, FALL: 2, DAZED: 3, CALL: 4, GONE: 5, OUT: 6, PIKE: 7 };
  // The ledges: x0 to x1 across, y the top, h how deep. The bottom one's an island in the middle
  // of the lake, going down to the bottom of the screen; the ones low on each side run off the
  // edge, and on at the other side.
  const LEDGES = [
    { x0: 4.5, x1: 15.5, y: 13, h: 2.5 },
    { x0: -1, x1: 3.75, y: 10, h: 0.6 }, { x0: 16.25, x1: 21, y: 10, h: 0.6 },
    { x0: 7, x1: 13, y: 8.25, h: 0.6 },
    { x0: 1.5, x1: 6, y: 5, h: 0.6 }, { x0: 14, x1: 18.5, y: 5, h: 0.6 },
    { x0: 8.5, x1: 11.5, y: 2.75, h: 0.5 },
  ];
  // where riders come in: players on the island, coworkers anywhere
  const SPAWNS = [{ x: 8, y: 13 }, { x: 12, y: 13 }, { x: 6, y: 13 }, { x: 14, y: 13 }, { x: 3.75, y: 5 }, { x: 16.25, y: 5 }, { x: 10, y: 8.25 }, { x: 1.5, y: 10 }, { x: 18.5, y: 10 }];
  const FOE_PADS = [4, 5, 6, 7, 8];
  // The coworkers' birds: what they're worth, how fast they go, how keen they are to come after you
  // (hunt, the chance they do when they think), how often they think (react, ticks), how far above
  // you they like to be (aim) and how often they flap when they mean to (flap, a chance a tick).
  const TIERS = [
    { key: 'gull', name: 'GULL', pts: 500, top: 4.4, hunt: 0.4, react: 30, aim: 0.3, flap: 0.3 },
    { key: 'crow', name: 'CROW', pts: 750, top: 5.3, hunt: 0.75, react: 16, aim: 0.7, flap: 0.5 },
    { key: 'loon', name: 'LOON', pts: 1500, top: 6.2, hunt: 0.95, react: 8, aim: 1.0, flap: 0.8 },
  ];

  // seeded random numbers, carrying on from o.s
  function rng(o) {
    o.s = (o.s + 0x6d2b79f5) | 0;
    let x = Math.imul(o.s ^ (o.s >>> 15), 1 | o.s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }
  const wrapX = (x) => ((x % W) + W) % W;
  // how far b is from a across the lake, the short way round (positive: to the right)
  const dxW = (a, b) => { let d = wrapX(b - a); if (d > W / 2) d -= W; return d; };
  // How many coworkers a wave has, and which bird each rides.
  const waveSize = (n) => Math.min(3 + Math.floor((n - 1) * 0.75), 9);
  function tierOf(n, i, r) {
    const loon = Math.min(0.55, Math.max(0, (n - 4) * 0.09)), crow = Math.min(0.8, Math.max(0, (n - 1) * 0.2));
    const k = r();
    if (n >= 5 && i === 0) return 2; // (from the fifth wave there's always at least one loon)
    return k < loon ? 2 : k < loon + crow * (1 - loon) ? 1 : 0;
  }

  function create(opts) {
    opts = opts || {};
    const g = {};
    const rand = { s: (opts.seed >>> 0) || 1 }, r = () => rng(rand);
    const rider = (o) => Object.assign({ x: 10, y: 13, vx: 0, vy: 0, face: 1, gnd: -1, st: ST.SPAWN, t: 0, safe: 0, fl: 99, ia: 0, ib: 0, lo: 0, esc: 0 }, o);
    g.players = (opts.players || [{ name: 'You' }]).map((p, i) => rider({
      i, name: String(p.name || 'Player ' + (i + 1)), ai: !!p.ai, skill: p.skill === undefined ? 0.7 : p.skill,
      lives: LIVES, score: 0, kos: 0, tags: 0, bumps: 0, next: EXTRA, lost: 0, tk: 0, gx: 1, gy: 8, hk: 0, ix: 0,
    }));
    g.foes = []; g.swan = null;
    g.wave = 0; g.phase = 'ready'; g.t = 0; g.clock = 0; g.events = [];
    g.queue = []; // the coworkers still to come in this wave: their tiers
    g.due = 0; // ticks till the next comes in
    g.chain = 0; // dazed coworkers caught in a row this wave
    g.swanAt = SWAN_AFTER; // ticks into the wave when the swan comes
    const say = (e) => g.events.push(e);
    const kind = (o) => (o.lives !== undefined ? 'p' : 'f');
    const mounted = (o) => o.st === ST.FLY || o.st === ST.PIKE;

    // a player back in on the island (or wherever's free), safe for a while
    function placePlayer(p) {
      const s = SPAWNS[p.i % 4];
      Object.assign(p, { x: s.x, y: s.y, vx: 0, vy: 0, face: s.x < 10 ? 1 : -1, gnd: 0, st: ST.SPAWN, t: 0, safe: SAFE, lo: 0, esc: 0 });
    }
    function nextWave() {
      g.wave++; g.phase = 'ready'; g.t = 0; g.clock = 0; g.chain = 0; g.swan = null; g.swanAt = SWAN_AFTER;
      const n = waveSize(g.wave);
      g.queue = Array.from({ length: n }, (_, i) => tierOf(g.wave, i, r));
      g.due = 0;
      for (const p of g.players) p.lost = 0;
      say({ e: 'wave', n: g.wave, survival: g.wave % 3 === 0 });
    }
    // the next coworker in, on a ledge nobody's standing on
    function bringIn() {
      const free = FOE_PADS.filter((k) => !g.players.concat(g.foes).some((o) => o.st !== ST.OUT && o.st !== ST.GONE && Math.abs(dxW(o.x, SPAWNS[k].x)) < 1.5 && Math.abs(o.y - SPAWNS[k].y) < 2));
      if (!free.length) return false;
      const s = SPAWNS[free[Math.floor(r() * free.length)]];
      const tier = g.queue.shift();
      const f = rider({ x: s.x, y: s.y, gnd: ledgeAt(s.x, s.y), face: s.x < 10 ? 1 : -1, tier, w: Math.floor(r() * 1000), tk: 0, gx: s.x < 10 ? 1 : -1, gy: 6 });
      g.foes.push(f);
      say({ e: 'spawn', f });
      return true;
    }
    const ledgeAt = (x, y) => LEDGES.findIndex((L) => Math.abs(y - L.y) < 0.01 && on(L, x));
    // whether x is over ledge L (either side of the wrap)
    const on = (L, x) => [x, x - W, x + W].some((v) => v >= L.x0 - BW * 0.5 && v <= L.x1 + BW * 0.5);

    // One rider's flying for a tick: in, what they're doing ({ x, a }), and their top speed.
    function fly(o, inp, top) {
      const way = inp.x > 0 ? 1 : inp.x < 0 ? -1 : 0;
      o.fl++;
      // A: a flap on each press, and while it's held, every FLAP_HOLD ticks
      const flap = inp.a && (!o.ia || o.fl >= FLAP_HOLD);
      o.ia = inp.a ? 1 : 0;
      if (flap) {
        o.fl = 0; o.gnd = -1;
        o.vy = Math.max(-RISE, Math.min(o.vy, 1.5) - FLAP);
        if (way) o.vx += way * FLAP_X;
        say({ e: 'flap', o });
      }
      if (way) o.face = way;
      if (o.gnd >= 0) {
        // on a ledge: running, skidding to turn round, or slowing to a stop
        if (way && Math.sign(o.vx) === -way && Math.abs(o.vx) > 0.5) o.vx += way * SKID * DT;
        else if (way) o.vx += way * RUN_ACC * DT;
        else o.vx -= Math.sign(o.vx) * Math.min(Math.abs(o.vx), STOP * DT);
        o.vx = Math.max(-Math.min(top, RUN), Math.min(Math.min(top, RUN), o.vx));
        const L = LEDGES[o.gnd];
        if (!on(L, o.x + o.vx * DT)) o.gnd = -1; // (off the end)
      } else {
        if (way) o.vx += way * AIR_ACC * DT;
        else o.vx -= Math.sign(o.vx) * Math.min(Math.abs(o.vx), DRAG * DT);
        o.vx = Math.max(-top, Math.min(top, o.vx));
        o.vy = Math.min(FALL, o.vy + GRAV * DT);
      }
      move(o);
    }
    // Where a rider ends up this tick, against the ledges, the top and the sides.
    function move(o) {
      const px = o.x, py = o.y;
      o.x = wrapX(o.x + o.vx * DT);
      if (o.gnd >= 0) { o.y = LEDGES[o.gnd].y; o.vy = 0; return; }
      o.y += o.vy * DT;
      if (o.y - BH < 0) { o.y = BH; o.vy = Math.abs(o.vy) * 0.3; } // (the top bounces you back down)
      for (let k = 0; k < LEDGES.length; k++) {
        const L = LEDGES[k];
        if (!on(L, o.x)) continue;
        const top = L.y, bot = L.y + L.h;
        if (o.vy >= 0 && py <= top + 0.001 && o.y >= top) { o.y = top; o.vy = 0; o.gnd = k; return; } // landing
        if (o.y > top && o.y - BH < bot) {
          if (o.vy < 0 && py - BH >= bot - 0.001) { o.y = bot + BH; o.vy = Math.abs(o.vy) * 0.4; continue; } // a bump from below
          // into its side: back out the way you came, bounced
          const ex = [L.x0, L.x1, L.x0 - W, L.x1 - W, L.x0 + W, L.x1 + W];
          let best = null;
          for (let j = 0; j < 6; j += 2) {
            if (o.x + BW * 0.5 < ex[j] || o.x - BW * 0.5 > ex[j + 1]) continue;
            best = Math.abs(o.x - ex[j]) < Math.abs(o.x - ex[j + 1]) ? ex[j] - BW * 0.5 - 0.01 : ex[j + 1] + BW * 0.5 + 0.01;
          }
          if (best !== null && Math.abs(dxW(px, best)) < 1.5) { o.x = wrapX(best); o.vx = -o.vx * 0.5; }
          else if (o.vy >= 0 && py <= top + 0.6) { o.y = top; o.vy = 0; o.gnd = k; return; }
        }
      }
    }

    // The computer flying: every so often it picks something to go after (or somewhere to go), and
    // flaps and steers to get there, keeping clear of the water. prey: what it's after.
    function steer(o, prey, T) {
      if (--o.tk <= 0) {
        o.tk = T.react + Math.floor(r() * T.react);
        const p = prey();
        if (p && r() < T.hunt) {
          o.gx = dxW(o.x, p.x) >= 0 ? 1 : -1;
          o.gy = p.st === ST.DAZED || p.st === ST.CALL ? p.y - 0.2 : p.y - T.aim;
          if (Math.abs(dxW(o.x, p.x)) < 1 && o.y < p.y - 0.4) o.gy = p.y; // (right above: dive)
        } else {
          if (r() < 0.25) o.gx = -o.gx;
          o.gy = 2.5 + r() * 8;
        }
        o.gy = Math.max(BH + 0.3, Math.min(LOW - 0.6, o.gy));
      }
      // (flap when below where it's going, unless already rising fast; a little sloppily)
      const want = (o.y > o.gy && o.vy > -2.5) || o.y > LOW - 0.3 || (o.gnd >= 0 && r() < 0.05);
      return { x: o.gx, a: want && (o.ia ? false : r() < T.flap) };
    }
    const playerTier = (p) => ({ hunt: 0.9, react: Math.max(2, Math.round(26 - p.skill * 22)), aim: 0.5 + p.skill * 0.6, flap: 0.4 + p.skill * 0.6 });
    function nearest(o, list) {
      let best = null, d = 1e9;
      for (const q of list) {
        const dd = Math.abs(dxW(o.x, q.x)) + Math.abs(q.y - o.y) * 1.5;
        if (dd < d) { d = dd; best = q; }
      }
      return best;
    }

    // One player's tick: coming in, flying, gone (back after a moment), or held by the pike.
    function playerTick(p, inp) {
      if (p.st === ST.OUT) return;
      if (p.safe && g.phase === 'play') p.safe--; // (the wave's name up doesn't use it up)
      p.ix = inp.x;
      if (p.hk) p.hk--;
      if (inp.b && !p.ib && !p.hk && p.st !== ST.GONE) { p.hk = 30; say({ e: 'honk', o: p }); }
      p.ib = inp.b ? 1 : 0;
      if (p.st === ST.GONE) {
        if (++p.t >= GONE) { if (p.lives > 0) { placePlayer(p); say({ e: 'back', o: p }); } else { p.st = ST.OUT; say({ e: 'out', o: p }); } }
        return;
      }
      if (p.st === ST.SPAWN) {
        p.t++;
        // (in on the ledge, standing still and safe until you do something, or for SAFE ticks at most)
        if ((p.t > 20 && (inp.x || inp.a)) || !p.safe) p.st = ST.FLY;
        else { p.ia = inp.a ? 1 : 0; return; }
      }
      if (p.st === ST.PIKE) { pikeTick(p, inp); return; }
      fly(p, inp, TOP);
      water(p);
    }
    function foeTick(f) {
      f.t++;
      const T = TIERS[f.tier];
      if (f.st === ST.SPAWN) { if (f.t >= SPAWN) { f.st = ST.FLY; f.t = 0; } return; }
      if (f.st === ST.FALL) {
        // knocked off: falling, till they land on a ledge or in the water
        f.vx *= 0.97; f.vy = Math.min(FALL, f.vy + GRAV * DT); f.gnd = -1;
        move(f);
        if (f.gnd >= 0) { f.st = ST.DAZED; f.t = 0; f.vx = 0; say({ e: 'land', o: f }); }
        else if (f.y >= WATER) { f.st = ST.OUT; say({ e: 'splash', o: f }); }
        return;
      }
      if (f.st === ST.DAZED) {
        if (f.t >= Math.max(150, DAZE - g.wave * 12)) { f.st = ST.CALL; f.t = 0; say({ e: 'whistle', o: f }); }
        return;
      }
      if (f.st === ST.CALL) {
        if (f.t >= CALL) {
          // a tougher bird swoops in, and off they go again
          f.tier = Math.min(TIERS.length - 1, f.tier + 1);
          Object.assign(f, { st: ST.FLY, t: 0, vy: -3, gnd: -1, tk: 0 });
          say({ e: 'remount', o: f });
        }
        return;
      }
      if (f.st === ST.PIKE) { pikeTick(f, { a: r() < 0.25 }); return; }
      const prey = () => nearest(f, g.players.filter((p) => mounted(p) && !p.safe));
      fly(f, steer(f, prey, T), T.top);
      water(f);
    }
    // the water, and the pike for anyone low over it
    function water(o) {
      const over = !LEDGES[0] || o.x < LEDGES[0].x0 - 0.2 || o.x > LEDGES[0].x1 + 0.2;
      if (o.y >= WATER && over) { lose(o, 'splash'); return; }
      if (g.wave >= PIKE_FROM && over && o.y > LOW && o.gnd < 0) {
        if (++o.lo >= PIKE_WAIT) { o.st = ST.PIKE; o.t = 0; o.esc = 0; o.lo = 0; o.vx = 0; o.vy = 0; say({ e: 'pike', o }); }
      } else o.lo = 0;
    }
    // held by the pike: pulled down, unless you flap free
    function pikeTick(o, inp) {
      o.t++;
      if (inp.a && !o.ia) o.esc++;
      o.ia = inp.a ? 1 : 0;
      o.y = Math.min(WATER, o.y + (WATER - LOW) / PIKE_PULL);
      if (o.esc >= PIKE_FREE) {
        Object.assign(o, { st: ST.FLY, t: 0, vy: -RISE, y: Math.min(o.y, LOW), lo: -40 });
        if (o.lives !== undefined) o.safe = 30;
        say({ e: 'free', o });
      } else if (o.t >= PIKE_PULL) lose(o, 'pike');
    }
    // a player loses a life (or a coworker's gone): how, for the sounds
    function lose(o, how) {
      if (kind(o) === 'f') { o.st = ST.OUT; say({ e: how === 'pike' ? 'eaten' : 'splash', o }); return; }
      o.lives--; o.lost++;
      Object.assign(o, { st: ST.GONE, t: 0, vx: 0, vy: 0, gnd: -1 });
      say({ e: how === 'pike' ? 'eaten' : how === 'splash' ? 'splash' : 'lost', o });
    }
    function points(p, n) {
      p.score += n;
      while (p.score >= p.next) { p.next += EXTRA; if (p.lives < MOST) { p.lives++; say({ e: 'life', o: p }); } }
    }
    // Two riders meet: whoever's higher by more than TIE wins, or they bounce apart.
    function bump(a, b) {
      const d = b.y - a.y;
      if (Math.abs(d) <= TIE) {
        const s = dxW(a.x, b.x) >= 0 ? 1 : -1;
        a.vx = -s * BOUNCE; b.vx = s * BOUNCE;
        a.vy = Math.min(a.vy, -1); b.vy = Math.min(b.vy, -1); a.gnd = b.gnd = -1;
        a.x = wrapX(a.x - s * 0.08); b.x = wrapX(b.x + s * 0.08);
        say({ e: 'clash', a, b });
        return;
      }
      const win = d > 0 ? a : b, loser = d > 0 ? b : a;
      if (kind(loser) === 'f') {
        Object.assign(loser, { st: ST.FALL, t: 0, vy: -2, gnd: -1, vx: win.vx * 0.3 });
        const pts = TIERS[loser.tier].pts;
        points(win, pts); win.kos++;
        say({ e: 'unseat', o: loser, by: win, pts });
      } else {
        if (kind(win) === 'p') { points(win, BUMP_PTS); win.bumps++; }
        lose(loser, 'bump');
        say({ e: 'unseat', o: loser, by: win, pts: kind(win) === 'p' ? BUMP_PTS : 0 });
      }
      win.vy = Math.min(win.vy, -1.5);
    }
    const touching = (a, b, k = 1) => Math.abs(dxW(a.x, b.x)) < BW * 2 * k && Math.abs(a.y - b.y) < BH * 0.8 * k;

    // the angry swan: in from the side, after whoever's nearest
    function swanTick() {
      const s = g.swan;
      if (!s) {
        if (g.clock >= g.swanAt && g.foes.some((f) => f.st !== ST.OUT)) {
          const left = r() < 0.5;
          g.swan = { x: left ? 0 : W - 0.01, y: 3 + r() * 5, vx: left ? SWAN_SPEED : -SWAN_SPEED, vy: 0, face: left ? 1 : -1, t: 0 };
          say({ e: 'swan' });
        }
        return;
      }
      s.t++;
      const prey = nearest(s, g.players.filter((p) => mounted(p) && !p.safe));
      if (prey) {
        const way = dxW(s.x, prey.x) >= 0 ? 1 : -1;
        if (s.t % 40 === 0) s.face = way; // (it turns round now and then, not on a sixpence)
        s.vy += Math.sign(prey.y - 0.2 - s.y) * 9 * DT;
      } else s.vy += Math.sign(6 - s.y) * 6 * DT;
      s.vx = s.face * SWAN_SPEED;
      s.vy = Math.max(-4, Math.min(4, s.vy));
      s.x = wrapX(s.x + s.vx * DT);
      s.y = Math.max(BH, Math.min(LOW - 0.5, s.y + s.vy * DT));
      for (const p of g.players) {
        if (!mounted(p) || p.safe || !touching(p, s, 1.1)) continue;
        // head on, facing it, your stick level with its head: you drive it off
        if (p.face === -s.face && Math.sign(dxW(p.x, s.x)) === p.face && Math.abs(p.y - s.y) < 0.35) {
          points(p, SWAN_PTS);
          say({ e: 'swanoff', by: p, pts: SWAN_PTS });
          g.swan = null; g.swanAt = g.clock + SWAN_AGAIN;
          return;
        }
        lose(p, 'swan');
        say({ e: 'swanhit', o: p });
      }
    }

    g.step = function (inputs) {
      g.events = [];
      if (g.phase === 'over') return;
      g.t++;
      if (g.phase === 'ready') {
        if (g.t === 1 && g.wave === 1) for (const p of g.players) if (p.st !== ST.OUT) placePlayer(p);
        if (g.t >= READY) { g.phase = 'play'; g.t = 0; }
      }
      if (g.phase === 'play') g.clock++;
      // everyone's tick
      g.players.forEach((p, i) => {
        let inp = (inputs && inputs[i]) || {};
        if (p.ai && mounted(p)) inp = steer(p, () => nearest(p, g.foes.filter((f) => f.st === ST.FLY || f.st === ST.DAZED || f.st === ST.CALL)) || g.swan, playerTier(p));
        else if (p.ai) inp = { x: 0, a: p.st === ST.SPAWN && p.t > 30 };
        playerTick(p, { x: Math.sign(inp.x || 0), a: !!inp.a, b: !!inp.b });
      });
      g.foes.forEach(foeTick);
      // the bumps: players with coworkers and each other (coworkers go through each other)
      const live = g.players.filter((p) => mounted(p) && !p.safe);
      for (let i = 0; i < live.length; i++) {
        const p = live[i];
        if (!mounted(p)) continue;
        for (const f of g.foes) {
          if (!mounted(p)) break;
          if (f.st === ST.FLY && touching(p, f)) bump(p, f);
          else if ((f.st === ST.DAZED || f.st === ST.CALL) && touching(p, f, 0.9)) {
            // a dazed coworker caught: more for each in a row
            const pts = TAG[Math.min(g.chain, TAG.length - 1)];
            g.chain++; points(p, pts); p.tags++; f.st = ST.OUT;
            say({ e: 'tag', o: f, by: p, pts });
          }
        }
        for (let j = i + 1; j < live.length; j++) if (mounted(p) && mounted(live[j]) && touching(p, live[j])) bump(p, live[j]);
      }
      if (g.phase === 'play') swanTick();
      g.foes = g.foes.filter((f) => f.st !== ST.OUT);
      // the wave: coworkers coming in, then cleared
      if (g.phase === 'play') {
        if (g.queue.length && --g.due <= 0) g.due = bringIn() ? 70 : 20;
        if (!g.queue.length && !g.foes.length) {
          g.phase = 'clear'; g.t = 0; g.swan = null;
          const survival = g.wave % 3 === 0;
          for (const p of g.players) if (survival && p.st !== ST.OUT && !p.lost) { points(p, SURVIVE); say({ e: 'survived', o: p, pts: SURVIVE }); }
          say({ e: 'clear', n: g.wave, survival });
        }
      } else if (g.phase === 'clear' && g.t >= CLEAR) nextWave();
      if (g.players.every((p) => p.st === ST.OUT)) { g.phase = 'over'; g.t = 0; say({ e: 'over' }); }
    };
    g.over = () => g.phase === 'over';
    g.places = () => g.players.slice().sort((a, b) => b.score - a.score || b.lives - a.lives || a.i - b.i);
    g.retire = (i) => { const p = g.players[i]; if (p) { p.st = ST.OUT; p.lives = 0; p.left = true; } };

    // save and load: as plain arrays of numbers
    const PF = ['x', 'y', 'vx', 'vy', 'face', 'gnd', 'st', 't', 'safe', 'fl', 'ia', 'ib', 'lo', 'esc', 'lives', 'score', 'kos', 'tags', 'bumps', 'next', 'lost', 'tk', 'gx', 'gy', 'hk', 'ix'];
    const FF = ['x', 'y', 'vx', 'vy', 'face', 'gnd', 'st', 't', 'safe', 'fl', 'ia', 'ib', 'lo', 'esc', 'tier', 'w', 'tk', 'gx', 'gy'];
    const SF = ['x', 'y', 'vx', 'vy', 'face', 't'];
    const PH = ['ready', 'play', 'clear', 'over'];
    g.save = () => [rand.s, g.wave, PH.indexOf(g.phase), g.t, g.clock, g.due, g.chain, g.swanAt, g.queue.slice(),
      g.players.map((p) => PF.map((k) => +p[k] || 0).concat(p.left ? 1 : 0)),
      g.foes.map((f) => FF.map((k) => +f[k] || 0)),
      g.swan ? SF.map((k) => g.swan[k]) : 0];
    g.load = (d) => {
      [rand.s, g.wave] = d; g.phase = PH[d[2]] || 'play'; [g.t, g.clock, g.due, g.chain, g.swanAt] = d.slice(3, 8);
      g.queue = d[8].slice();
      d[9].forEach((a, i) => { const p = g.players[i]; if (!p) return; PF.forEach((k, j) => { p[k] = a[j]; }); p.left = !!a[PF.length]; });
      g.foes = d[10].map((a) => { const f = rider({}); FF.forEach((k, j) => { f[k] = a[j]; }); return f; });
      g.swan = d[11] ? Object.fromEntries(SF.map((k, j) => [k, d[11][j]])) : null;
    };
    nextWave();
    return g;
  }

  // a fingerprint of this file's rules, the same in every copy that has the same rules
  let VERSION = 2166136261;
  for (const ch of String(engine).replace(/\r/g, '')) VERSION = Math.imul(VERSION ^ ch.charCodeAt(0), 16777619);
  VERSION = (VERSION >>> 0).toString(36);

  return { create, LEDGES, SPAWNS, TIERS, ST, W, H, BW, BH, TIE, WATER, LOW, LIVES, READY, SAFE, PIKE_FREE, SURVIVE, TAG, SWAN_PTS, BUMP_PTS, EXTRA, waveSize, VERSION };
})();

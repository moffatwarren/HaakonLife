// Sales Ski Trip: the sales team's day on the slopes, on every office computer. This is the rules:
// the hill, your skis, jumps and tricks, and the abominable snowman. Nothing in here draws or reads
// keys (SkiGame in js/game.js does that), so the same rules could run on the game server one day
// for a live race down the same hill, and server/test/ski.test.js plays them with no browser.
//
//   const g = SKI.create({ players: [{ name, ai, react, look }], seed })
//   g.step(inputs)   // one tick (a 60th of a second). inputs[i] is what player i did this tick, if
//                    // they aren't ai: { turn: -1, 0 or 1 (a press of Left or Right), down, up
//                    // (held), jump, toss (true on the tick A or B went down) }
//   g.over()         // whether everybody's been caught
//   g.near(x0, y0, x1, y1)  // everything on the hill in that box (in metres), for drawing
//   g.save()         // everything the run is, as plain data (for JSON), and
//   g.load(saved)    // back again
//   g.players, g.t (ticks since it started), g.phase ('ready', 'play' or 'over'),
//   g.events (what happened this tick, for the sounds and the words on the screen)
//
// How it plays: x is across the hill and y down it, both in metres. You point one of seven ways
// (d, -3 to 3): straight down (0) is quickest, a little across (1) nearly as quick, well across (2)
// slower, and side on (3) stops you. Left and Right turn you a step at a time and Down points you
// straight down again; held while you're already pointing that way, Down tucks you in for more
// speed. Up snowploughs. A hops, high enough to clear a rock or a stump, and a ramp throws you
// high and far: A in the air off a ramp is a trick, and landing in the middle of one is a crash.
// Deep snow slows you down and on ice you can't turn.
//
// The score: every metre you go down the hill is worth your multiplier (mult, x1 to x10), which
// goes up one for every CLEAN metres without a crash, every gate you go through and every trick
// you land. A crash puts it back to x1, and leaves you in the snow for a moment.
//
// The abominable snowman turns up behind you at MON_FROM metres and follows you down. It goes at
// a pace that only climbs (monSpeed), a little slower than you at first and in the end quicker
// than you can ever go, and it's never more than MAX_GAP behind, so there's no top score:
// everybody gets caught, and the better you ski, the later. A coffee is a burst of speed, and a doughnut, thrown
// back to it (B), keeps it busy for a few seconds.
//
// A player marked ai is played by the computer, for the tests: it looks for the straightest way
// down that's clear, every `react` ticks (1 is as sharp as it gets), seeing `look` metres ahead
// (so it's late to things the less it sees), tucks when it can, does tricks off the ramps and
// throws its doughnuts when the abominable snowman gets close.
//
//   SKI.KINDS     // what can be on the hill: how big it is (r), how high (h, if you can hit it)
//   SKI.TRICKS    // the tricks' names, in the order you do them
//   SKI.SALES     // the sales team, out on the hill with you
//   SKI.ANGLE     // which way each of the seven ways you can point is, from straight down
//   SKI.VERSION   // a fingerprint of this file
window.SKI = (function engine() {
  const READY = 120; // ticks at the top before you push off
  const TOP = 0.34; // metres a tick, pointing straight down
  const TUCK = 1.25, BRAKE = 0.3; // speed tucked in, and snowploughing, next to TOP
  const ANGLE = [0, 0.45, 0.95, Math.PI / 2], PACE = [1, 0.93, 0.72, 0]; // each way you can point, and its speed
  const ACC = 0.006, DEC = 0.01; // how quickly you get up to speed, and slow down
  const PR = 0.4; // how wide you are, from your middle
  const HOP = 22, HOP_H = 0.7; // a hop: ticks in the air, and how high
  const TRICK = 24; // ticks a trick takes
  const CRASH = 75, SAFE = 60; // ticks in the snow after a crash, and back up before you can crash again
  const CLEAN = 150, MULT_MAX = 10; // metres without a crash for the multiplier to go up one, and the most it goes to
  const BOOST = 240, BOOSTED = 1.3; // a coffee: ticks of it, and how much quicker
  const DONUTS = 3, EAT = 180; // the most doughnuts you can carry, and ticks it takes to eat one
  const MON_FROM = 600, START_GAP = 50, MAX_GAP = 60, REACH = 1; // the abominable snowman (see monSpeed)
  const TREES_MAX = 12; // the most trees in a chunk, once you're far enough down
  const CH = 24; // the hill is made a square of CH metres at a time (a chunk), as you come to it
  const START_LANE = 60; // metres straight down from the start with nothing in the way
  const LOOK = 22; // how far ahead the computer looks, if it isn't told (about what the screen shows)
  const KINDS = {
    pine: { r: 1.1, h: 7 }, bigpine: { r: 1.5, h: 10 }, birch: { r: 0.6, h: 6 },
    rock: { r: 0.8, h: 0.6 }, stump: { r: 0.55, h: 0.5 },
    snow: { rx: 3.6, ry: 1.8, area: true }, ice: { rx: 4.2, ry: 2, area: true },
    ramp: { w: 3.2 }, gate: { w: 5 },
    coffee: { r: 0.7, pick: true }, donut: { r: 0.7, pick: true },
    // (on the move: skiers, snowboarders, a toboggan and a moose)
    skier: { r: 0.55, h: 1.7, moves: true }, boarder: { r: 0.6, h: 1.7, moves: true },
    sled: { r: 0.8, h: 1.2, moves: true }, moose: { r: 1.3, h: 2.2, moves: true },
  };
  const TRICKS = ['THE COLD CALL', 'THE UPSELL', 'THE CLOSER', 'THE FOLLOW-UP', 'THE HANDSHAKE', 'THE PITCH', 'THE QUOTA', 'THE BIG ORDER'];
  const SALES = ['Mike H.', 'Howard', 'Tho', 'Wade', 'JP', 'STEPHEN', 'Mike Friesen', 'Mauro'];
  // The abominable snowman's pace at d metres down, in metres a tick: a little slower than you at
  // first, as quick as you can go tucked in after about ten kilometres, and quicker from there on.
  const monSpeed = (d) => {
    const k = Math.max(0, d - MON_FROM);
    return TOP * (0.84 + 0.22 * Math.min(1, k / 5000) + 0.04 * Math.max(0, k - 5000) / 1000);
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // seeded random numbers, carrying on from o.s
  function rng(o) {
    return () => {
      const s = o.s = (o.s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // the seed for one chunk of the hill, so it's the same every time you come to it
  const mix = (seed, cx, cy) => {
    let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(cx + 0x2545, 0xc2b2ae35) ^ Math.imul(cy + 0x7f4a, 0x27d4eb2f);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return (h ^ (h >>> 15)) >>> 0;
  };

  function create(opts) {
    let seed = (opts.seed >>> 0) || 1;
    const g = { t: 0, phase: 'ready', events: [], chunks: {}, movers: [], gone: {} };
    const say = (e) => g.events.push(e);

    // ---------- the hill ----------
    // What's in one chunk: the things that stay put, and (spawn) the ones on the move, which join
    // g.movers the first time it's made. Nothing in the first chunk, where you start, and it gets
    // busier the further down you go. A gate or a ramp has room kept round it, the ramp's for its
    // run-up and the landing.
    function chunk(cx, cy, spawn) {
      const out = [];
      if (cy < 1) return out;
      const r = rng({ s: mix(seed, cx, cy) }), D = cy * CH, x0 = cx * CH, y0 = cy * CH;
      const count = (rate) => Math.floor(rate) + (r() < rate % 1 ? 1 : 0);
      // [x0, y0, x1, y1] kept clear of trees and rocks: to start with, a lane straight down from the top
      const clear = D < START_LANE ? [[-5, 0, 5, START_LANE]] : [];
      const free = (x, y, rad) => clear.every(([a, b, c, d]) => x < a - rad || x > c + rad || y < b - rad || y > d + rad);
      const put = (k, x, y, more) => { const o = Object.assign({ id: cx + ':' + cy + ':' + out.length, k, x, y }, more); out.push(o); return o; };
      const at = () => [x0 + r() * CH, y0 + r() * CH];
      if (r() < 0.14) { const [x, y] = at(); put('gate', x, y); clear.push([x - 4, y - 6, x + 4, y + 6]); }
      if (r() < 0.12) { const x = x0 + 3 + r() * (CH - 6), y = y0 + 2 + r() * 6; put('ramp', x, y); clear.push([x - 3, y - 8, x + 3, y + 22]); }
      if (r() < 0.06) { const [x, y] = at(); put('coffee', x, y); clear.push([x - 1.5, y - 1.5, x + 1.5, y + 1.5]); }
      if (D > MON_FROM - 300 && r() < 0.035) { const [x, y] = at(); put('donut', x, y); clear.push([x - 1.5, y - 1.5, x + 1.5, y + 1.5]); }
      if (r() < 0.35) { const [x, y] = at(); if (free(x, y, 3)) put('snow', x, y); }
      if (D > 800 && r() < 0.25) { const [x, y] = at(); if (free(x, y, 3)) put('ice', x, y); }
      const place = (k, n) => {
        for (let i = 0; i < n; i++) {
          for (let tries = 0; tries < 4; tries++) {
            const [x, y] = at();
            if (!free(x, y, KINDS[k].r + 0.6)) continue;
            put(k, x, y);
            break;
          }
        }
      };
      const trees = count(Math.min(TREES_MAX, 2.5 + D / 450));
      for (let i = 0; i < trees; i++) { const p = r(); place(p < 0.6 ? 'pine' : p < 0.8 ? 'bigpine' : 'birch', 1); }
      const rocks = count(Math.min(4, 1 + D / 1500));
      for (let i = 0; i < rocks; i++) place(r() < 0.55 ? 'rock' : 'stump', 1);
      // the ones on the move (decided even when they're not wanted, so the rest comes out the same)
      const who = r(), what = r(), [mx, my] = at(), v = r(), a = r(), ph = r() * Math.PI * 2;
      const moose = r(), [ox, oy] = at(), ov = r();
      if (spawn && D > 100 && who < 0.16) {
        const name = SALES[Math.floor(what * 997) % SALES.length], kind = what < 0.55 ? 'skier' : what < 0.85 ? 'boarder' : 'sled';
        const look = { skier: [0.12, 0.08, 1.5, 2, 0.02], boarder: [0.16, 0.08, 3, 2, 0.013], sled: [0.18, 0.08, 0.3, 0.3, 0.01] }[kind];
        g.movers.push({ id: 'm' + cx + ':' + cy, k: kind, name, x: mx, y: my, x0: mx, vy: look[0] + v * look[1], amp: look[2] + a * look[3], w: look[4] * (0.8 + v * 0.4), ph, t: 0, hit: 0, dx: 0 });
      }
      if (spawn && D > 1500 && moose < 0.04) {
        const dir = ov < 0.5 ? -1 : 1;
        g.movers.push({ id: 'o' + cx + ':' + cy, k: 'moose', name: '', x: ox, y: oy, vx: dir * (0.025 + ov * 0.03), ph, t: 0, hit: 0, dx: dir });
      }
      return out;
    }
    const key = (cx, cy) => cx + ',' + cy;
    // make sure the hill's there round each player: from a chunk behind to two ahead
    function lay() {
      for (const p of g.players) {
        const pcx = Math.floor(p.x / CH), pcy = Math.floor(p.y / CH);
        for (let cy = pcy - 1; cy <= pcy + 2; cy++) for (let cx = pcx - 2; cx <= pcx + 2; cx++) {
          const k = key(cx, cy);
          if (!g.chunks[k]) g.chunks[k] = chunk(cx, cy, true);
        }
      }
    }
    // forget what everybody's left far behind
    function tidy() {
      const far = (x, y, up, down, side) => g.players.every((p) => y < p.y - up || y > p.y + down || Math.abs(x - p.x) > side);
      for (const k in g.chunks) {
        const [cx, cy] = k.split(',').map(Number);
        if (far((cx + 0.5) * CH, (cy + 0.5) * CH, CH * 2.5, CH * 4, CH * 4.5)) delete g.chunks[k];
      }
      g.movers = g.movers.filter((m) => !far(m.x, m.y, 40, 120, 80));
    }
    // everything in the box from x0, y0 to x1, y1 (that's still there)
    g.near = function (x0, y0, x1, y1) {
      const out = [];
      for (let cy = Math.floor(y0 / CH); cy <= Math.floor(y1 / CH); cy++) for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++) {
        for (const o of g.chunks[key(cx, cy)] || []) if (!g.gone[o.id] && o.x >= x0 && o.x <= x1 && o.y >= y0 && o.y <= y1) out.push(o);
      }
      for (const m of g.movers) if (m.x >= x0 && m.x <= x1 && m.y >= y0 && m.y <= y1) out.push(m);
      return out;
    };
    const kind = (o) => KINDS[o.k];
    // the deep snow or ice under someone, if any
    function terrain(p) {
      for (const o of g.near(p.x - 5, p.y - 3, p.x + 5, p.y + 3)) {
        const k = kind(o);
        if (k.area && ((p.x - o.x) / k.rx) ** 2 + ((p.y - o.y) / k.ry) ** 2 < 1) return o.k;
      }
      return '';
    }

    function moveMovers() {
      for (const m of g.movers) {
        m.t++;
        if (m.hit) m.hit--;
        if (m.k === 'moose') {
          // (it wanders across, and stops now and then for a look round)
          m.walking = Math.sin(m.ph + m.t * 0.012) > -0.35;
          if (m.walking) m.x += m.vx;
          continue;
        }
        const was = m.x;
        m.y += m.vy;
        m.x = m.x0 + m.amp * Math.sin(m.ph + m.t * m.w);
        m.dx = m.x - was;
      }
    }

    // ---------- you ----------
    g.players = opts.players.map((o, i) => ({
      name: o.name, ai: !!o.ai, react: Math.max(1, o.react || 1), look: o.look || LOOK,
      x: (i - (opts.players.length - 1) / 2) * 3, y: 0, d: 0, v: 0, z: 0,
      tuck: false, brake: false, ground: '', // (for drawing: tucked in, snowploughing, deep snow or ice)
      air: 0, airT: 0, hz: 0, big: false, trick: 0, done: 0, // a jump: how long, how far into it, how high, off a ramp, a trick, tricks done
      crash: 0, safe: 0, what: '', boost: 0, donuts: 0,
      mult: 1, clean: 0, points: 0, best: 0, // the score: multiplier, metres towards its next step, points, how far down
      gates: 0, tricks: 0, crashes: 0, trickN: -1,
      out: false, outAt: 0, passed: {},
      yeti: { on: false, x: 0, y: -MAX_GAP, eat: 0, v: 0, near: false },
      wait: 0, want: 0, // (ai)
    }));
    const score = (p) => Math.floor(p.points);
    g.score = score;

    function crash(p, i, what, who) {
      if (p.safe || p.crash) return false;
      Object.assign(p, { crash: CRASH, v: 0, air: 0, airT: 0, z: 0, big: false, trick: 0, done: 0, mult: 1, clean: 0, tuck: false, what });
      p.crashes++;
      say({ e: 'crash', p: i, what, who });
      return true;
    }
    function land(p, i) {
      const big = p.big;
      p.air = 0; p.airT = 0; p.z = 0; p.big = false;
      if (p.trick) { crash(p, i, 'wipeout'); return; }
      if (big && p.done) {
        p.tricks += p.done;
        p.mult = Math.min(MULT_MAX, p.mult + p.done);
        say({ e: 'land', p: i, n: p.done, mult: p.mult });
      } else say({ e: 'touch', p: i, big });
      p.done = 0;
    }
    function move(p, i, inp) {
      const fromX = p.x, fromY = p.y;
      if (p.crash) {
        if (!--p.crash) { p.safe = SAFE; p.d = 0; say({ e: 'up', p: i }); }
      } else {
        if (p.safe) p.safe--;
        const on = p.air ? '' : terrain(p);
        if (on !== p.ground && on) say({ e: on, p: i });
        p.ground = on;
        // steering (not on ice), and Down to point straight down
        const turn = on === 'ice' ? 0 : Math.sign(inp.turn || 0), lim = p.air ? 2 : 3;
        let d = clamp(p.d + turn, -lim, lim);
        if (inp.down && on !== 'ice') d = 0;
        if (d !== p.d) { p.d = d; say({ e: 'turn', p: i, d }); }
        p.tuck = !p.air && !!inp.down && p.d === 0 && on !== 'snow';
        p.brake = !p.air && !!inp.up;
        if (!p.air) {
          let want = TOP * (p.tuck ? TUCK : PACE[Math.abs(p.d)]);
          if (p.brake) want = Math.min(want, TOP * BRAKE);
          if (on === 'snow') want *= 0.5;
          if (on === 'ice') want *= 1.12;
          if (p.boost) want *= BOOSTED;
          p.v = p.v < want ? Math.min(want, p.v + ACC * (on === 'ice' ? 1.5 : 1)) : Math.max(want, p.v - DEC * (on === 'snow' ? 2 : 1) * (Math.abs(p.d) === 3 ? 2 : 1));
        }
        if (p.boost) p.boost--;
        // A: a hop, or a trick in the air off a ramp
        if (inp.jump) {
          if (!p.air) { Object.assign(p, { air: HOP, airT: 0, hz: HOP_H, big: false, done: 0 }); say({ e: 'hop', p: i }); }
          else if (p.big && !p.trick) {
            p.trick = TRICK; p.trickN = (p.trickN + 1) % TRICKS.length;
            say({ e: 'trick', p: i, n: p.trickN });
          }
        }
        const a = ANGLE[Math.abs(p.d)] * Math.sign(p.d);
        p.x += p.v * Math.sin(a); p.y += p.v * Math.cos(a);
        if (p.air) {
          p.airT++;
          if (p.trick && !--p.trick) p.done++;
          const k = p.airT / p.air;
          p.z = p.hz * 4 * k * (1 - k);
          if (p.airT >= p.air) land(p, i);
        }
      }
      // what you've run into, gone through or picked up on the way
      for (const o of g.near(p.x - 3, Math.min(fromY, p.y) - 3, p.x + 3, Math.max(fromY, p.y) + 3)) {
        const k = kind(o), dx = p.x - o.x, dy = p.y - o.y;
        if (k.h && p.z < k.h && dx * dx + dy * dy < (k.r + PR) ** 2) {
          if (crash(p, i, o.k, o.name)) { if (k.moves) o.hit = 40; }
        } else if (o.k === 'ramp' && !p.air && !p.crash && fromY < o.y && p.y >= o.y && Math.abs(p.x - o.x) < k.w / 2) {
          Object.assign(p, { air: Math.round(20 + p.v * 100), airT: 0, hz: 1.2 + p.v * 5, big: true, done: 0, trick: 0 });
          say({ e: 'launch', p: i });
        } else if (o.k === 'gate' && fromY < o.y && p.y >= o.y && Math.abs(fromX + (p.x - fromX) * (o.y - fromY) / (p.y - fromY) - o.x) < k.w / 2 && !p.passed[o.id]) {
          p.passed[o.id] = 1; p.gates++;
          p.mult = Math.min(MULT_MAX, p.mult + 1);
          say({ e: 'gate', p: i, mult: p.mult });
        } else if (k.pick && p.z < 1.5 && dx * dx + dy * dy < (k.r + PR + 0.2) ** 2) {
          if (o.k === 'donut' && p.donuts >= DONUTS) continue;
          g.gone[o.id] = 1;
          if (o.k === 'coffee') p.boost = BOOST; else p.donuts++;
          say({ e: o.k, p: i });
        }
      }
      // B: throw a doughnut back to the abominable snowman
      if (inp.toss) {
        if (!p.donuts) say({ e: 'nodonut', p: i });
        else if (!p.yeti.on) say({ e: 'notyet', p: i });
        else { p.donuts--; p.yeti.eat = EAT; say({ e: 'toss', p: i }); }
      }
      // the score: every metre further down than you've been is worth the multiplier
      if (p.y > p.best) {
        const dy = p.y - p.best;
        p.points += dy * p.mult; p.best = p.y;
        if (!p.crash && (p.clean += dy) >= CLEAN) {
          p.clean -= CLEAN;
          if (p.mult < MULT_MAX) { p.mult++; say({ e: 'clean', p: i, mult: p.mult }); }
        }
      }
    }
    // the abominable snowman after player p: it comes once you're MON_FROM down, and catches you
    // if it gets to you
    function chase(p, i) {
      const m = p.yeti;
      if (!m.on) {
        if (p.best < MON_FROM) return;
        Object.assign(m, { on: true, x: p.x, y: p.y - START_GAP });
        say({ e: 'roar', p: i });
      }
      const v = monSpeed(p.best);
      if (m.eat) { m.eat--; m.v = 0; } else {
        m.y += v; m.v = v;
        m.x += clamp(p.x - m.x, -v * 0.7, v * 0.7);
      }
      if (p.y - m.y > MAX_GAP) m.y = p.y - MAX_GAP;
      if (m.y > p.y) m.y = p.y;
      const gap = p.y - m.y;
      if (gap < 4 && !m.near) { m.near = true; say({ e: 'close', p: i }); } else if (gap > 8) m.near = false;
      if (gap < REACH && Math.abs(p.x - m.x) < REACH + PR) {
        Object.assign(p, { out: true, outAt: g.t, v: 0, air: 0, z: 0, trick: 0 });
        say({ e: 'caught', p: i, score: score(p), m: Math.floor(p.best) });
      }
    }

    // ---------- the computer skiing ----------
    // How far it can go pointing way h before running into something (up to p.look metres), taking
    // where the movers will be by then.
    function clearFor(p, h, things) {
      const LOOK = p.look;
      const a = ANGLE[Math.abs(h)] * Math.sign(h), sx = Math.sin(a), sy = Math.cos(a), v = Math.max(p.v, 0.2);
      if (!sy) return 0;
      for (let s = 0.5; s <= LOOK; s += 0.5) {
        const x = p.x + sx * s, y = p.y + sy * s, ticks = s / v;
        for (const o of things) {
          const k = kind(o), ox = o.k === 'moose' ? o.x + (o.walking ? o.vx * ticks : 0) : o.x, oy = k.moves && o.vy ? o.y + o.vy * ticks : o.y;
          if (k.area) { if (o.k === 'snow' && ((x - ox) / k.rx) ** 2 + ((y - oy) / k.ry) ** 2 < 1) return s * 0.9; continue; }
          if (!k.h) continue;
          const dx = x - ox, dy = y - oy, rr = k.r + PR + 0.35;
          if (dx * dx + dy * dy < rr * rr) return s;
        }
      }
      return LOOK + 1;
    }
    function aiInput(p) {
      if (p.crash) return {};
      const inp = {};
      if (p.air) {
        if (p.big && !p.trick && p.air - p.airT > TRICK + 1) inp.jump = true;
        return inp;
      }
      if (p.donuts && p.yeti.on && !p.yeti.eat && p.y - p.yeti.y < 6) inp.toss = true;
      if (--p.wait <= 0) {
        p.wait = p.react;
        const things = g.near(p.x - p.look, p.y - 2, p.x + p.look, p.y + p.look + 2);
        let best = 0, far = clearFor(p, 0, things);
        if (far <= p.look) {
          for (const h of p.d >= 0 ? [1, -1, 2, -2] : [-1, 1, -2, 2]) {
            const c = clearFor(p, h, things);
            if (c > far + 0.5) { far = c; best = h; }
          }
        }
        p.want = best;
      }
      if (p.want !== p.d) inp.turn = p.want > p.d ? 1 : -1;
      else if (p.want === 0) inp.down = true;
      return inp;
    }

    g.step = function (inputs) {
      g.events = [];
      g.t++;
      if (g.phase === 'over') return;
      lay();
      if (g.phase === 'ready') {
        if (g.t >= READY) { g.phase = 'play'; say({ e: 'go' }); }
        return;
      }
      moveMovers();
      g.players.forEach((p, i) => {
        if (p.out) return;
        move(p, i, p.ai ? aiInput(p) : (inputs && inputs[i]) || {});
        chase(p, i);
      });
      if (g.t % 30 === 0) tidy();
      if (g.players.every((p) => p.out)) { g.phase = 'over'; say({ e: 'over' }); }
    };
    g.over = () => g.phase === 'over';
    // (the hill itself comes from the seed: only which chunks are out, what's moving and what's gone)
    g.save = () => JSON.parse(JSON.stringify({ seed, t: g.t, phase: g.phase, chunks: Object.keys(g.chunks), movers: g.movers, gone: g.gone, players: g.players }));
    g.load = (d) => {
      seed = d.seed; g.t = d.t; g.phase = d.phase;
      g.chunks = {};
      for (const k of d.chunks) { const [cx, cy] = k.split(',').map(Number); g.chunks[k] = chunk(cx, cy, false); }
      g.movers = JSON.parse(JSON.stringify(d.movers)); g.gone = Object.assign({}, d.gone);
      d.players.forEach((p, i) => Object.assign(g.players[i], JSON.parse(JSON.stringify(p))));
    };
    lay();
    return g;
  }

  // a fingerprint of this file's rules, the same in every copy that has the same rules
  let VERSION = 2166136261;
  for (const ch of String(engine).replace(/\r/g, '')) VERSION = Math.imul(VERSION ^ ch.charCodeAt(0), 16777619);
  VERSION = (VERSION >>> 0).toString(36);

  return { create, KINDS, TRICKS, SALES, ANGLE, READY, TOP, TUCK, TRICK, CRASH, SAFE, HOP, CLEAN, MULT_MAX, DONUTS, EAT, BOOST, MON_FROM, MAX_GAP, monSpeed, VERSION };
})();

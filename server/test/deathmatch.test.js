// The Haakon After Hours deathmatch: its rules (js/afterhours.js, with dm: true) and the live match's
// lobby and match (server/tables/afterhours.js), without a server. That everywhere in the arena can be
// got to, that a shot goes where you aim it and cover stops it, crouching, being done for and coming
// back, things coming back after they're picked up, doors, winning, and that a saved match carries on
// the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as dm from '../tables/afterhours.js';
import { seeded } from '../rooms.js';

const A = dm.load();
const players = (n) => Array.from({ length: n }, (_, i) => ({ name: 'P' + i }));
// a match past the countdown, with n players
function match(n = 2, seed = 3) {
  const g = A.create({ dm: true, seed, players: players(n) });
  while (g.phase === 'ready') g.step([]);
  return g;
}
// n ticks with these inputs (the same each tick), and everything that happened in them
function run(g, n, ins = []) {
  const seen = [];
  for (let i = 0; i < n; i++) { g.step(ins); seen.push(...g.events); }
  return seen;
}
const cellOf = (g, x, y) => Math.floor(x) + Math.floor(y) * g.map.w;
// put player k at (x, y), on the floor there, facing ang and looking pitch up, standing still
function put(g, k, x, y, ang = 0, pitch = 0) {
  const p = g.players[k];
  Object.assign(p, { x, y, z: g.map.floor[cellOf(g, x, y)], ang, pitch, vx: 0, vy: 0, vz: 0 });
  return p;
}
// the middle of the first cell in the arena with this character
function find(ch) {
  const rows = A.ARENA.rows;
  for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(ch); if (x >= 0) return { x: x + 0.5, y: y + 0.5 }; }
  throw new Error('no ' + ch);
}
// a tick of player k firing, looking pitch up, and what happened (everyone else doing as ins says)
const fire = (g, k, pitch = 0, ins = []) => { ins = ins.slice(); ins[k] = { fire: true, pitch }; return run(g, 1, ins); };

test('the rules load from the site\'s files, and the server says which rules they are', () => {
  assert.ok(A, 'js/afterhours.js');
  assert.equal(dm.VERSION, A.VERSION, 'VERSION in server/tables/afterhours.js is js/afterhours.js\'s (node tools/check_games.mjs says what to set it to)');
});

test('the arena: every row as wide, everyone comes in on the floor, and everywhere can be got to from everywhere', () => {
  const rows = A.ARENA.rows;
  for (const r of rows) assert.equal(r.length, rows[0].length, 'every row as wide');
  const g = A.create({ dm: true, seed: 1, players: players(4) }), m = g.map;
  assert.ok(g.starts.length >= 6, 'plenty of places to come in');
  for (const s of g.starts) {
    const i = cellOf(g, s.x, s.y);
    assert.ok(!m.solid[i] && m.ceil[i] - m.floor[i] >= A.TALL && s.z === m.floor[i], 'a place to come in at ' + s.x + ', ' + s.y);
  }
  assert.equal(new Set(g.players.map((p) => p.x + ',' + p.y)).size, 4, 'four players, in four places');
  // walking: up a step no higher than STEP, down any drop, and anywhere tall enough to crawl into
  // (a door as it is open)
  const top = (i) => { const d = g.doors.find((o) => o.i === i); return d ? d.open : m.ceil[i]; };
  const reach = (from) => {
    const seen = new Uint8Array(m.w * m.h), q = [from];
    seen[from] = 1;
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      for (const nb of [c - 1, c + 1, c - m.w, c + m.w]) {
        if (seen[nb] || m.solid[nb] || m.floor[nb] - m.floor[c] > A.STEP + 1e-9 || top(nb) - Math.max(m.floor[nb], m.floor[c]) < A.CROUCH_H) continue;
        seen[nb] = 1; q.push(nb);
      }
    }
    return seen;
  };
  // every cell you could stand in (with room over you, at least crouching)
  const open = [];
  for (let i = 0; i < m.w * m.h; i++) if (!m.solid[i] && top(i) - m.floor[i] >= A.CROUCH_H && !g.doors.some((d) => d.i === i)) open.push(i);
  for (const s of g.starts) {
    const seen = reach(cellOf(g, s.x, s.y));
    // (the tops of the crates, the air handlers, the desks and the tables are too high to climb onto,
    // which is the point)
    const missed = open.filter((i) => !seen[i] && !['C', 'K', 'U', 'X', '=', '+'].includes(rows[Math.floor(i / m.w)][i % m.w]));
    assert.deepEqual(missed.map((i) => (i % m.w) + ',' + Math.floor(i / m.w)), [], 'everywhere reachable from ' + s.x + ', ' + s.y);
    for (const it of g.items) assert.ok(seen[cellOf(g, it.x, it.y)], it.kind + ' reachable');
  }
  // the duct only crouching, the mezzanine up stairs, and the dock up a step
  const duct = find('V'), mezz = find('M');
  assert.ok(m.ceil[cellOf(g, duct.x, duct.y)] < A.TALL && m.ceil[cellOf(g, duct.x, duct.y)] >= A.CROUCH_H, 'the duct is only tall enough to crawl through');
  assert.ok(m.floor[cellOf(g, mezz.x, mezz.y)] > 1, 'the mezzanine is up high');
  for (const k of ['rifle', 'blaster', 'scatter']) assert.ok(g.items.some((it) => it.kind === k), 'there\'s a ' + k);
});

test('stairs: room to walk up standing, and every staircase can be walked up', () => {
  const g = match(2), m = g.map, rows = A.ARENA.rows;
  const top = (i) => { const d = g.doors.find((o) => o.i === i); return d ? d.open : m.ceil[i]; };
  // from any cell you can stand up in to the next one you can stand up in, if it's a step you can walk
  // up, there's room for you standing across both (a low ceiling on one side doesn't catch your head)
  const tight = [];
  for (let c = 0; c < m.w * m.h; c++) {
    if (m.solid[c] || top(c) - m.floor[c] < A.TALL) continue;
    for (const nb of [c + 1, c + m.w]) {
      if (m.solid[nb] || top(nb) - m.floor[nb] < A.TALL || Math.abs(m.floor[nb] - m.floor[c]) > A.STEP + 1e-9) continue;
      if (Math.min(top(c), top(nb)) - Math.max(m.floor[c], m.floor[nb]) < A.TALL) tight.push((c % m.w) + ',' + Math.floor(c / m.w) + ' to ' + (nb % m.w) + ',' + Math.floor(nb / m.w));
    }
  }
  assert.deepEqual(tight, [], 'room to stand on every step');
  // walking straight up each staircase, from anywhere across its foot, gets you to the top
  const stairs = [
    { name: 'the hall\'s left stairs', x: [7.3, 8.7], y: 9.5, ang: -Math.PI / 2 },
    { name: 'the hall\'s right stairs', x: [27.3, 28.7], y: 9.5, ang: -Math.PI / 2 },
    { name: 'the offices\' stairwell', x: [1.3, 2.7], y: 9.5, ang: -Math.PI / 2 },
    { name: 'the steps up to the dock', x: 25.5, y: [14.3, 15.7], ang: 0 },
    { name: 'the steps up from the pump room', x: [31.3, 32.7], y: 22.5, ang: -Math.PI / 2 },
  ];
  for (const s of stairs) {
    for (let f = 0; f <= 1; f += 0.25) {
      const at = (v) => (Array.isArray(v) ? v[0] + (v[1] - v[0]) * f : v);
      const h = match(2), p = put(h, 0, at(s.x), at(s.y), s.ang);
      put(h, 1, 34.5, 24.5); // (out of the way)
      const was = p.z;
      run(h, 120, [{ move: 1 }]);
      const i = cellOf(h, p.x, p.y);
      assert.ok(p.z > was + 0.7 && p.z === h.map.floor[i], s.name + ' from ' + at(s.x) + ', ' + at(s.y) + ' (got to ' + p.z + ' at ' + rows[Math.floor(p.y)][Math.floor(p.x)] + ')');
    }
  }
});

test('the countdown: you can look about, but not go anywhere or shoot, until it\'s over', () => {
  const g = A.create({ dm: true, seed: 2, players: players(2) });
  const p = g.players[0], x = p.x, a = p.ang;
  const seen = run(g, A.DM.ready - 1, [{ move: 1, turn: 0.01, pitch: 0.2, fire: true }]);
  assert.equal(g.phase, 'ready');
  assert.ok(p.x === x && !seen.some((e) => e.e === 'fire'), 'nowhere, and no shots');
  assert.ok(Math.abs(p.ang - a - 0.01 * (A.DM.ready - 1)) < 1e-6 && p.pitch === 0.2, 'but looking about');
  assert.ok(run(g, 1).some((e) => e.e === 'go') && g.phase === 'play');
});

test('a shot goes where you aim it, up or down too, and hits the first one in the way for the same every time', () => {
  const g = match(3), [a, b, c] = g.players;
  put(g, 0, 8.5, 9.5, 0); put(g, 1, 14.5, 9.5); put(g, 2, 20.5, 9.5); // (along an open row of the hall)
  run(g, A.RAISE + 2);
  let seen = fire(g, 0);
  const hit = seen.find((e) => e.e === 'hit');
  assert.ok(hit && hit.on === 1 && hit.n === 17 && b.hp === 83 && c.hp === 100, 'the nearer one, for 17');
  assert.ok(seen.some((e) => e.e === 'tr' && e.on === 1 && Math.abs(e.x - (14.5 - A.HIT_R)) < 0.01), 'and the line it leaves ends at them');
  // aimed over their head, it misses; at their feet from further up, it hits
  run(g, 40);
  seen = fire(g, 0, 0.3);
  assert.ok(!seen.some((e) => e.e === 'hit') && a.pitch === 0.3, 'over their heads');
  run(g, 40);
  assert.ok(fire(g, 0, -Math.atan((A.EYE - 0.1) / 5.7)).some((e) => e.e === 'hit' && e.on === 1), 'at their feet');
});

test('cover: a crate hides you crouching but not standing, and nothing goes through a wall', () => {
  const g = match(2), [a, b] = g.players;
  // two crates between them (C, 0.6 high, the first in the arena and the one after it)
  const cr = find('C');
  put(g, 0, cr.x - 4, cr.y, 0); put(g, 1, cr.x + 1.8, cr.y);
  run(g, A.RAISE + 2);
  // standing, their head shows over it
  assert.ok(fire(g, 0, Math.atan((b.z + 0.75 - (a.z + A.EYE)) / 5.8)).some((e) => e.e === 'hit'), 'standing: hit over the crate');
  // crouching, they're hidden: wherever it's aimed, it goes into the crate or over them
  run(g, 20, [{}, { crouch: true }]);
  assert.equal(b.h, A.CROUCH_H);
  for (let k = -10; k <= 10; k++) {
    run(g, 40, [{}, { crouch: true }]);
    assert.ok(!fire(g, 0, Math.atan((b.z + 0.25 + k * 0.03 - (a.z + A.EYE)) / 5.8), [{}, { crouch: true }]).some((e) => e.e === 'hit'), 'crouching behind it: missed (' + k + ')');
  }
  // a wall: the hall's left one, with an office behind it
  put(g, 0, 8.5, 10.5, Math.PI); put(g, 1, 4.5, 10.5);
  run(g, 40);
  assert.ok(!fire(g, 0).some((e) => e.e === 'hit'), 'not through the wall');
});

test('crouching: shorter and slower, under low things only crouching, and up again only with room', () => {
  const g = match(2), p = g.players[0];
  put(g, 0, 8.5, 18.5, 0);
  run(g, 80, [{ move: 1 }]);
  const fast = Math.hypot(p.vx, p.vy);
  run(g, 80, [{ move: 1, crouch: true }]);
  assert.equal(p.h, A.CROUCH_H);
  assert.ok(Math.abs(Math.hypot(p.vx, p.vy) - fast * 0.5) < 0.002, 'half as fast');
  // the duct: standing, it stops you at its mouth; crouching, you go in, and can't stand up in it
  const duct = find('V');
  put(g, 0, duct.x - 1.5, duct.y, 0);
  run(g, 120, [{ move: 1 }]);
  assert.ok(p.x < duct.x - 0.5, 'standing: stopped at the duct');
  run(g, 120, [{ move: 1, crouch: true }]);
  assert.ok(p.x > duct.x + 2 && p.x < duct.x + 6, 'crouching: into the duct');
  run(g, 30, [{}]);
  assert.equal(p.stand, 0, 'no room to stand up in there');
  run(g, 400, [{ move: 1, crouch: true }]);
  run(g, 30, [{}]);
  assert.ok(p.stand === 1 && g.map.ceil[cellOf(g, p.x, p.y)] > A.TALL, 'and up again out the other end');
});

test('done for: the one who did it gets a knockout, and you come back in with what you start with, away from them', () => {
  const g = match(3), [a, b] = g.players;
  put(g, 0, 8.5, 9.5, 0); put(g, 1, 14.5, 9.5); put(g, 2, 2.5, 3.5);
  b.owned[2] = true; b.ammo.slugs = 10; b.mag[2] = 6; b.owned[4] = true; b.mag[4] = 3; b.ammo.bolts = 6; b.weapon = 2;
  run(g, A.RAISE + 2);
  let seen = [];
  for (let i = 0; i < 20 && !b.dead; i++) { seen = seen.concat(fire(g, 0)); seen = seen.concat(run(g, 16)); }
  assert.ok(b.dead && b.hp === 0 && a.kills === 1 && b.deaths === 1 && b.by === 0, 'done for, by player 0');
  assert.ok(seen.some((e) => e.e === 'kill' && e.p === 0 && e.on === 1 && e.w === 'pistol'));
  assert.equal(seen.filter((e) => e.e === 'hit').reduce((n, e) => n + e.n, 0), 100, 'it took exactly their 100 health');
  // nothing hits them while they're down, and they're not in anyone's way
  assert.ok(!fire(g, 0).some((e) => e.e === 'hit'));
  // fire comes too soon at first, then it brings them back in
  run(g, 10, [{}, { fire: true }]);
  assert.ok(b.dead, 'not straight away');
  run(g, A.DM.respawnMin, [{}, {}]);
  const back = run(g, 1, [{}, { fire: true }]);
  assert.ok(!b.dead && back.some((e) => e.e === 'spawn' && e.p === 1), 'back in on fire');
  const mag = A.DM_WEAPONS[1].mag;
  assert.deepEqual([...b.owned], [true, true, false, false, false], 'with the stapler and the pistol, and none of what they picked up');
  assert.deepEqual([b.hp, b.weapon, [...b.mag], { ...b.ammo }], [100, 1, [0, mag, 0, 0, 0], { darts: (A.DM.mags - 1) * mag, slugs: 0, bolts: 0 }], 'and the pistol\'s magazines, one in it');
  assert.equal(A.DM.mags, 2);
  assert.ok(Math.hypot(b.x - a.x, b.y - a.y) > 6, 'somewhere well away from player 0');
  // and if they never press anything, they're back anyway
  b.hp = 1;
  put(g, 1, 14.5, 9.5);
  run(g, 40); fire(g, 0);
  assert.ok(b.dead);
  run(g, A.DM.respawnMax + 1);
  assert.ok(!b.dead, 'back in after a while anyway');
});

test('what you pick up comes back after a while, and a weapon you don\'t have is yours and in your hands', () => {
  const g = match(2), p = g.players[0], sc = g.items.find((it) => it.kind === 'scatter');
  put(g, 0, sc.x - 1, sc.y, 0);
  let at = -1;
  for (let i = 0; i < 30 && at < 0; i++) if (run(g, 1, [{ move: 1 }]).some((e) => e.e === 'pickup' && e.kind === 'scatter')) at = g.t;
  assert.ok(at > 0 && sc.taken && p.owned[2]);
  run(g, 40);
  assert.equal(p.weapon, 2, 'the scattergun, up');
  for (let i = 0; i < A.DM.back.weapon && sc.taken; i++) run(g, 1);
  assert.ok(!sc.taken && g.t - at === A.DM.back.weapon, 'back after DM.back.weapon');
});

test('health comes back by itself a while after you were last hurt', () => {
  const g = match(2), b = g.players[1];
  put(g, 0, 8.5, 9.5, 0); put(g, 1, 14.5, 9.5);
  run(g, A.RAISE + 2);
  fire(g, 0);
  const hurt = g.t;
  assert.equal(b.hp, 83);
  while (g.t < hurt + A.DM.regen.wait - 1) run(g, 1);
  assert.equal(b.hp, 83, 'nothing back for a while');
  run(g, 1);
  assert.equal(b.hp, 84, 'then it starts coming back');
  run(g, A.DM.regen.every);
  assert.equal(b.hp, 85, 'a point at a time');
  // hurt again, it waits again
  run(g, 10);
  const before = b.hp;
  fire(g, 0);
  const was = b.hp;
  assert.equal(was, before - 17);
  run(g, A.DM.regen.wait - 1);
  assert.equal(b.hp, was, 'waiting again after another hit');
  run(g, 100 * A.DM.regen.every);
  assert.equal(b.hp, A.MAX_HP, 'all the way back, and no further');
});

test('bubble wrap is an overshield: it takes hits before your health, goes up to DM.shield, and wears off', () => {
  const g = match(2), b = g.players[1];
  assert.equal(g.items.filter((it) => it.kind === 'bubblewrap').length, 5, 'where the first aid kits and the coffee were');
  assert.ok(!g.items.some((it) => A.ITEMS[it.kind].hp), 'and nothing heals you');
  // (a tick on which it doesn't wear off next)
  const calm = () => { while ((g.t + 1) % A.DM.shieldFade === 0) run(g, 1); };
  const bw = g.items.find((it) => it.kind === 'bubblewrap');
  put(g, 1, bw.x, bw.y);
  let seen = run(g, 1);
  assert.ok(seen.some((e) => e.e === 'pickup' && e.p === 1 && e.kind === 'bubblewrap') && b.shield === 50 && bw.taken, 'picked up: 50');
  assert.equal(bw.back, g.t + A.DM.back.shield, 'and it comes back after DM.back.shield');
  Object.assign(bw, { taken: false, back: 0 }); b.shield = 80;
  run(g, 1);
  assert.ok(b.shield === A.DM.shield && bw.taken, 'up to DM.shield');
  Object.assign(bw, { taken: false, back: 0 }); calm();
  run(g, 1);
  assert.ok(!bw.taken, 'and not picked up at that');
  // shot: the overshield takes it, then the rest goes on your health
  put(g, 0, 8.5, 9.5, 0); put(g, 1, 14.5, 9.5);
  run(g, A.RAISE + 2);
  b.shield = 30; calm();
  seen = fire(g, 0);
  assert.ok(seen.some((e) => e.e === 'hit' && e.on === 1 && e.n === 17 && e.sh === 17) && b.shield === 13 && b.hp === 100, 'all on the overshield');
  run(g, 20); calm();
  const left = b.shield; // (13, less what's worn off since)
  seen = fire(g, 0);
  assert.ok(left > 0 && left < 17 && seen.some((e) => e.e === 'hit' && e.n === 17 && e.sh === left) && b.shield === 0 && b.hp === 100 - (17 - left), 'what\'s left on the overshield, and the rest on health');
  assert.ok(seen.some((e) => e.e === 'popped' && e.p === 0 && e.on === 1), 'and it\'s gone');
  run(g, 20);
  seen = fire(g, 0);
  assert.ok(seen.some((e) => e.e === 'hit' && e.n === 17 && e.sh === 0) && b.hp === 100 - (17 - left) - 17, 'then it\'s all health');
  // wearing off: a point every DM.shieldFade, down to none
  b.shield = 10;
  run(g, 10 * A.DM.shieldFade);
  assert.equal(b.shield, 0);
  run(g, 3 * A.DM.shieldFade);
  assert.equal(b.shield, 0, 'and no further');
  // and you come back in without one
  b.shield = 40; b.hp = 1; run(g, 1); fire(g, 0);
  assert.ok(!b.dead && b.shield < 40);
  while (!b.dead) { run(g, 20); fire(g, 0); }
  run(g, A.DM.respawnMax + 1);
  assert.ok(!b.dead && b.shield === 0 && b.hp === A.MAX_HP, 'back in with full health and no overshield');
});

test('a gun holds a magazine: it reloads by itself once it\'s empty, R reloads it sooner, and changing weapons stops it', () => {
  const g = match(2), p = g.players[0], P = A.DM_WEAPONS[1];
  put(g, 0, 8.5, 9.5, Math.PI); put(g, 1, 30.5, 22.5); // (facing the wall, nobody in the way)
  run(g, A.RAISE + 2);
  // a magazine's worth, then it's empty, and reloads by itself
  let fired = 0;
  for (let i = 0; i < P.mag; i++) { fired += fire(g, 0).filter((e) => e.e === 'fire').length; run(g, P.delay); }
  assert.deepEqual([fired, p.mag[1], p.ammo.darts], [P.mag, 0, P.mag], 'a magazine\'s worth, and one to go');
  const ev = run(g, 1, [{ fire: true }]);
  assert.ok(ev.some((e) => e.e === 'reload' && e.p === 0 && e.w === 'pistol') && p.wst === 'reload', 'empty: it reloads');
  assert.ok(!run(g, P.reload - 1, [{ fire: true }]).some((e) => e.e === 'fire'), 'no firing while it does');
  run(g, 1);
  assert.deepEqual([p.wst, p.mag[1], p.ammo.darts], ['ready', P.mag, 0], 'full again, from what you had');
  // R: a few shots in, the rest from what you carry
  p.ammo.darts = 20;
  for (let i = 0; i < 3; i++) { fire(g, 0); run(g, P.delay); }
  assert.ok(run(g, 1, [{ reload: true }]).some((e) => e.e === 'reload'), 'R reloads it');
  run(g, P.reload);
  assert.deepEqual([p.mag[1], p.ammo.darts], [P.mag, 17]);
  assert.ok(!run(g, 1, [{ reload: true }]).some((e) => e.e === 'reload'), 'not with it full');
  // changing weapons stops a reload, and the magazine's as it was
  fire(g, 0); run(g, P.delay);
  run(g, 1, [{ reload: true }]);
  run(g, 10, [{ weapon: 1 }]);
  assert.deepEqual([p.mag[1], p.ammo.darts, p.wst === 'reload'], [P.mag - 1, 17, false]);
  run(g, A.RAISE * 2 + 2);
  assert.equal(p.weapon, 0, 'the stapler, which never needs reloading');
  assert.ok(!run(g, 1, [{ reload: true }]).some((e) => e.e === 'reload'));
  // out of everything: the stapler
  run(g, 1, [{ weapon: 2 }]); run(g, A.RAISE * 2 + 2);
  p.mag[1] = 1; p.ammo.darts = 0;
  fire(g, 0); run(g, P.delay + A.RAISE * 2 + 4);
  assert.deepEqual([p.weapon, p.mag[1]], [0, 0], 'nothing left for the pistol');
  // a weapon you didn't have comes loaded, with the rest to carry
  const bl = g.items.find((it) => it.kind === 'blaster'), B = A.DM_WEAPONS[3];
  put(g, 0, bl.x, bl.y);
  run(g, 1);
  assert.deepEqual([p.owned[3], p.mag[3], p.ammo.darts], [true, B.mag, A.ITEMS.blaster.n - B.mag], 'the blaster, loaded');
});

test('doors open and shut when you use them, and stay how they\'re left', () => {
  const g = match(2), d = g.doors.find((o) => o.kind === 'door' && g.map.floor[o.i] === 0), m = g.map;
  const x = (d.i % m.w) + 0.5, y = Math.floor(d.i / m.w) + 0.5;
  // (from the open side of it)
  const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => !m.solid[d.i + dx + dy * m.w] && !g.doors.some((o) => o.i === d.i + dx + dy * m.w));
  put(g, 0, x + side[0], y + side[1], Math.atan2(-side[1], -side[0]));
  run(g, 1, [{ use: true }]);
  run(g, 200);
  assert.equal(d.st, 'open');
  run(g, 1000);
  assert.equal(d.st, 'open', 'still open');
  run(g, 1, [{ use: true }]);
  run(g, 200);
  assert.equal(d.st, 'shut');
});

test('the first to the goal wins, and so does whoever has the most when the time\'s up', () => {
  let g = match(2);
  g.players[1].kills = A.DM.goal - 1;
  put(g, 0, 14.5, 9.5); put(g, 1, 8.5, 9.5, 0);
  g.players[0].hp = 10;
  run(g, A.RAISE + 2);
  const seen = run(g, 1, [{}, { fire: true }]);
  assert.ok(g.phase === 'done' && g.win === 1 && seen.some((e) => e.e === 'win' && e.p === 1));
  assert.deepEqual(g.places(), [1, 0]);
  g = A.create({ dm: true, seed: 4, players: players(3), time: 600 });
  g.players[2].kills = 2; g.players[0].kills = 2; g.players[0].deaths = 1;
  run(g, A.DM.ready + 600);
  assert.ok(g.phase === 'done' && g.win === 2, 'the most knockouts, then the fewest times done for');
});

test('leaving: out of it for good, and with only one left, they\'ve won', () => {
  const g = match(3);
  g.retire(1);
  assert.ok(g.players[1].left && g.phase === 'play');
  g.retire(0);
  assert.ok(g.phase === 'done' && g.win === 2);
});

test('walk, toggle sprint, sprint-slide boost, crouch-bhop, ceiling bonk, and wall-jump', () => {
  const g = match(2), p = g.players[0], m = g.map;
  put(g, 0, 9.5, 9.5, 0); put(g, 1, 34.5, 24.5);
  // normal movement is walking pace
  run(g, 80, [{ move: 1 }]);
  const walkSp = Math.hypot(p.vx, p.vy);
  assert.ok(Math.abs(walkSp - A.DM_WALK * 0.944) < 0.004 && !p.sprint, 'normal pace is walking (' + walkSp + ')');
  // Shift activates sprint only while moving forward (W or W + A/D); pressing Shift again keeps it on;
  // stopping or moving purely sideways / backward ends sprint and returns to walking pace
  put(g, 0, 9.5, 9.5, 0);
  run(g, 1, [{ move: -1, sprint: true }]);
  assert.equal(p.sprint, false, 'cannot sprint backward');
  run(g, 1, [{ move: 0, strafe: 1, sprint: true }]);
  assert.equal(p.sprint, false, 'cannot sprint purely sideways');
  run(g, 1, [{ move: 1, strafe: 1, sprint: true }]);
  assert.equal(p.sprint, true, 'can sprint forward + strafe');
  run(g, 80, [{ move: 1 }]);
  const sprintSp = Math.hypot(p.vx, p.vy);
  assert.ok(p.sprint && sprintSp > walkSp * 1.4 && Math.abs(sprintSp - A.DM_SPRINT * 0.944) < 0.005, 'sprint speeds up (' + sprintSp + ')');
  run(g, 1, [{ move: 1, sprint: true }]);
  assert.equal(p.sprint, true, 'pressing Shift again keeps sprint active');
  run(g, 1, [{ move: 0, strafe: 1 }]);
  assert.equal(p.sprint, false, 'switching to pure strafe cancels sprint');
  run(g, 1, [{ move: 1, sprint: true }]);
  run(g, 5, [{ move: 0 }]);
  assert.equal(p.sprint, false, 'stopping resets sprint');
  run(g, 60, [{ move: 1 }]);
  assert.ok(!p.sprint && Math.abs(Math.hypot(p.vx, p.vy) - walkSp) < 0.004, 'moving again after stopping is back at walking pace');
  // walking + crouch does NOT slide
  put(g, 0, 9.5, 9.5, 0);
  run(g, 60, [{ move: 1 }]);
  let ev = run(g, 1, [{ move: 1, crouch: true }]);
  assert.ok(!ev.some((e) => e.e === 'slide') && !p.slide, 'walking + crouch does not slide');
  // sprinting + hold crouch triggers slide with initial speed burst > sprint
  put(g, 0, 9.5, 9.5, 0);
  run(g, 1, [{ move: 1, sprint: true }]);
  run(g, 60, [{ move: 1 }]);
  ev = run(g, 1, [{ move: 1, crouch: true }]);
  const slideSp = Math.hypot(p.vx, p.vy);
  assert.ok(ev.some((e) => e.e === 'slide') && p.slide && slideSp > sprintSp * 1.25 && slideSp <= A.BHOP_MAX + 1e-6, 'slide boosts speed (' + slideSp + ')');
  // bunnyhopping while sliding & holding crouch keeps speed high across hops
  let hops = 0, minHopSp = Infinity;
  for (let i = 0; i < 80; i++) {
    const e = run(g, 1, [{ move: 1, crouch: true, jump: i % 4 === 0 ? 2 : 0 }]);
    if (e.some((x) => x.e === 'jump')) { hops++; minHopSp = Math.min(minHopSp, Math.hypot(p.vx, p.vy)); }
    assert.ok(Math.hypot(p.vx, p.vy) <= A.BHOP_MAX + 1e-6, 'never exceeds BHOP_MAX');
  }
  assert.ok(hops >= 2 && minHopSp > A.DM_SPRINT, 'crouch-bhopping keeps slide momentum (' + minHopSp + ')');
  // wall-jump requires looking mostly at the wall: looking parallel to the west wall does NOT wall-jump
  run(g, 20, [{}]);
  put(g, 0, 7.26, 18.5, -Math.PI / 2); // right beside west wall, looking north (parallel)
  run(g, 1, [{ jump: 2 }]);
  run(g, 6, [{}]);
  ev = run(g, 1, [{ jump: 2 }]);
  assert.ok(!ev.some((e) => e.e === 'walljump'), 'no accidental wall-jump when looking parallel to a wall');
  // wall-jump: sprint + jump into a solid wall (hall west wall at col 6, player in col 7), looking at it, then press jump
  run(g, 30, [{}]);
  put(g, 0, 7.6, 18.5, Math.PI);
  run(g, 1, [{ move: 1, sprint: true }]);
  run(g, 10, [{ move: 1 }]);
  run(g, 1, [{ move: 1, jump: 2 }]);
  run(g, 6, [{ move: 1 }]); // airborne against west wall
  ev = run(g, 1, [{ jump: 2 }]);
  assert.ok(ev.some((e) => e.e === 'walljump' && e.p === 0) && p.vx > 0.05 && p.vz > 0.08, 'wall-jump launches high and away from wall with momentum');
  let wjPeak = p.z;
  for (let i = 0; i < 30; i++) { run(g, 1, [{}]); if (p.z > wjPeak) wjPeak = p.z; }
  assert.ok(wjPeak > 1.0, 'wall-jump soars high in the air (' + wjPeak + ')');
  // low ceiling (office, c = 1.25): bonks cleanly without clipping
  put(g, 0, 3.5, 10.5, 0);
  run(g, 1, [{ jump: 2 }]);
  for (let i = 0; i < 30; i++) {
    run(g, 1, [{}]);
    const c = cellOf(g, p.x, p.y);
    assert.ok(p.z + p.h <= m.ceil[c] + 1e-9, 'never clips into office ceiling');
  }
});

test('mantling: climbs the dock, air handlers, mezzanine gaps and desks (auto-crouching), but not X crates from the floor', () => {
  const g = match(2), p = g.players[0], m = g.map;
  put(g, 1, 34.5, 24.5);
  // loading dock (L, f = 0.75) from the hall floor (row 10, col 28 is '.', col 29 is 'L')
  run(g, A.RAISE + 2);
  put(g, 0, 28.7, 10.5, 0);
  let ev = run(g, 1, [{ move: 1, jump: 2 }]);
  assert.ok(ev.some((e) => e.e === 'mantle' && e.p === 0) && p.mT > 0, 'catches loading dock ledge');
  // no shooting mid-mantle
  assert.ok(!run(g, A.MANTLE_T - 2, [{ move: 1, fire: true }]).some((e) => e.e === 'fire'), 'no firing while mantling');
  run(g, 4, [{ move: 1 }]);
  assert.ok(Math.abs(p.z - 0.75) < 1e-6 && p.mT === 0, 'landed cleanly on the loading dock');
  // mezzanine gap (row 4 col 11 is M, f = 1.25; row 5 col 11 is floor, f = 0):
  // looking at a mantleable ledge WITHOUT holding forward (W released) + pressing jump -> wall-jumps!
  put(g, 0, 11.5, 5.3, -Math.PI / 2);
  run(g, 1, [{ move: 1, jump: 2 }]);
  run(g, 6, [{ move: 1 }]);
  ev = run(g, 1, [{ move: 0, jump: 2 }]);
  assert.ok(ev.some((e) => e.e === 'walljump') && !ev.some((e) => e.e === 'mantle') && p.vy > 0.05, 'wall-jump when looking at mantleable ledge without holding forward');
  // looking at a mantleable ledge WHILE holding forward (W) + pressing jump -> mantles!
  run(g, 40, [{}]);
  put(g, 0, 11.5, 5.3, -Math.PI / 2);
  run(g, 1, [{ move: 1, jump: 2 }]);
  run(g, 6, [{ move: 1 }]);
  ev = run(g, 1, [{ move: 1, jump: 2 }]).concat(run(g, 30, [{ move: 1 }]));
  assert.ok(ev.some((e) => e.e === 'mantle') && !ev.some((e) => e.e === 'walljump') && Math.abs(p.z - 1.25) < 1e-6, 'holding forward mantles even when pressing jump');
  // mezzanine crate X (row 4 col 9 is X, f = 1.85) cannot be mantled straight from the floor (row 5 col 9)
  put(g, 0, 9.5, 5.3, -Math.PI / 2);
  ev = run(g, 1, [{ move: 1, jump: 2 }]).concat(run(g, 40, [{ move: 1, jump: 1 }]));
  assert.ok(!ev.some((e) => e.e === 'mantle') && p.z < 1.25, 'cannot mantle X crate straight from the floor');
  // office desk (=, f = 0.45, c = 1.25) at row 12 col 1: mantling auto-crouches to fit under the 1.25 ceiling
  put(g, 0, 2.3, 12.5, Math.PI);
  ev = run(g, 1, [{ move: 1, jump: 2 }]).concat(run(g, 30, [{ move: 1 }]));
  assert.ok(ev.some((e) => e.e === 'mantle') && Math.abs(p.z - 0.45) < 1e-6 && p.z + p.h <= m.ceil[cellOf(g, p.x, p.y)] + 1e-9, 'desk mantle auto-crouches safely');
});

test('mid-fight weapon pickup loads it into inventory without yanking away your current gun', () => {
  const g = match(2), p = g.players[0], sc = g.items.find((it) => it.kind === 'scatter');
  put(g, 0, sc.x - 1, sc.y, 0); put(g, 1, 34.5, 24.5);
  run(g, A.RAISE + 2);
  fire(g, 0); // now p.refire > 0 (actively shooting)
  assert.ok(p.refire > 0);
  put(g, 0, sc.x, sc.y, 0);
  run(g, 1);
  assert.ok(sc.taken && p.owned[2] && p.mag[2] === A.DM_WEAPONS[2].mag, 'picked up and loaded');
  assert.equal(p.weapon, 1, 'kept pistol in hand mid-fight');
  assert.equal(p.pending, -1, 'did not force a swap');
});

test('a match saved and loaded into another carries on exactly the same', () => {
  const g = match(4, 9), rng = seeded(5);
  const inputs = () => g.players.map(() => ({ move: Math.round(rng() * 2 - 1), strafe: Math.round(rng() * 2 - 1), turn: (rng() - 0.5) * 0.6,
    pitch: (rng() - 0.5) * 0.6, fire: rng() < 0.4, use: rng() < 0.05, crouch: rng() < 0.25, sprint: rng() < 0.1, jump: rng() < 0.12 ? 2 : rng() < 0.2 ? 1 : 0, weapon: rng() < 0.03 ? 1 + Math.floor(rng() * 5) : 0 }));
  let ins = inputs();
  for (let i = 0; i < 3000 && g.phase === 'play'; i++) { if (i % 10 === 0) ins = inputs(); g.step(ins); }
  const h = A.create({ dm: true, seed: 77, players: players(4) });
  h.load(JSON.parse(JSON.stringify(g.save())));
  assert.deepEqual(h.save(), g.save());
  for (let i = 0; i < 1000; i++) { if (i % 10 === 0) ins = inputs(); g.step(ins); h.step(ins); }
  assert.deepEqual(h.save(), g.save(), 'the same 1000 ticks later');
});

test('however it\'s played, nobody ends up in a wall or off the floor, and it all adds up', () => {
  for (const seed of [1, 2, 3]) {
    const g = match(4, seed), rng = seeded(seed), m = g.map;
    let ins = [];
    for (let i = 0; i < 20000 && g.phase === 'play'; i++) {
      if (i % 12 === 0) ins = g.players.map(() => ({ move: Math.round(rng() * 2 - 1), strafe: Math.round(rng() * 2 - 1), turn: (rng() - 0.5) * 1.2,
        pitch: (rng() - 0.5) * 0.8, fire: rng() < 0.5, use: rng() < 0.05, crouch: rng() < 0.3, sprint: rng() < 0.12, jump: rng() < 0.14 ? 2 : rng() < 0.25 ? 1 : 0, cycle: rng() < 0.03 ? 1 : 0, reload: rng() < 0.02 }));
      g.step(ins);
      for (const p of g.players) {
        if (p.dead) continue;
        const i0 = cellOf(g, p.x, p.y);
        assert.ok(!m.solid[i0] && p.z >= m.floor[i0] - 1e-9 && p.z + p.h <= m.ceil[i0] + 1e-9 && Number.isFinite(p.x + p.y + p.z), 'somewhere you can be');
        assert.ok(Number.isInteger(p.hp) && p.hp > 0 && p.hp <= A.MAX_HP && Number.isInteger(p.shield) && p.shield >= 0 && p.shield <= A.DM.shield, 'health and overshield in range');
        assert.ok(p.mag.every((n, w) => Number.isInteger(n) && n >= 0 && n <= (A.DM_WEAPONS[w].mag || 0)) && Object.values(p.ammo).every((n) => n >= 0), 'magazines from empty to full');
      }
    }
    const kills = g.players.reduce((n, p) => n + p.kills, 0), deaths = g.players.reduce((n, p) => n + p.deaths, 0);
    assert.equal(kills, deaths, 'a knockout for every time someone was done for');
  }
});

// ---------- the live match ----------
const table = (seed = 1) => dm.create({ rng: seeded(seed) });
const until = (s, ok, max = 100000) => {
  for (let i = 0; i < max && !ok(s); i++) dm.tick(s);
  assert.ok(ok(s), 'it got there');
};

test('up to four sit down and the fifth is told it\'s full; the first there starts it, once someone else is there', () => {
  const s = table();
  assert.equal(dm.sit(s, 'a', 'Ann'), true);
  dm.input(s, 'a', { go: true });
  assert.equal(s.ph, 'lobby', 'not on your own');
  for (const id of ['b', 'c', 'd']) assert.equal(dm.sit(s, id, id.toUpperCase()), true);
  assert.equal(dm.sit(s, 'e', 'E'), 'full');
  assert.deepEqual(dm.brief(s), { size: 4, ph: 'lobby', a: -1, who: ['Ann', 'B', 'C', 'D'], open: 0 });
  dm.input(s, 'b', { go: true });
  assert.equal(s.ph, 'lobby', 'only the host');
  // the host leaves: whoever's been there longest is it now
  dm.stand(s, 'a');
  assert.equal(dm.view(s, 'c').host, 1);
  dm.input(s, 'b', { go: true });
  assert.equal(s.ph, 'play');
  assert.equal(s.g.players.length, 3);
});

test('joining a match that\'s on: into a free spot, in the place of someone who left or after everyone, until it\'s full, and not while the results are up', () => {
  const s = table();
  dm.sit(s, 'a', 'Ann'); dm.sit(s, 'b', 'Bob');
  dm.input(s, 'a', { go: true });
  until(s, (x) => x.g.phase === 'play');
  for (let i = 0; i < 30; i++) dm.tick(s);
  assert.deepEqual(dm.brief(s), { size: 4, ph: 'play', a: 0, who: ['Ann', 'Bob'], open: 2 }, 'on the sheet, with two spots open');
  s.g.players[0].kills = 2;
  // Cy joins: after everyone, away from them, with nothing to their name and what everyone comes in with
  assert.equal(dm.sit(s, 'c', 'Cy'), true);
  const g = s.g, cy = g.players[2];
  assert.ok(g.players.length === 3 && cy.name === 'Cy' && cy.kills === 0 && cy.deaths === 0 && !cy.dead && !cy.left && cy.hp === A.MAX_HP);
  assert.deepEqual([...cy.owned], [true, true, false, false, false]);
  assert.ok([0, 1].every((j) => Math.hypot(g.players[j].x - cy.x, g.players[j].y - cy.y) > 2), 'away from the others');
  assert.equal(g.players[0].kills, 2, 'and everyone else\'s score is as it was');
  let v = dm.view(s, 'c');
  assert.ok(v.ph === 'play' && v.at === 2 && v.who[2].n === 'Cy' && v.who[2].id === 'c');
  dm.tick(s);
  assert.ok(dm.view(s, 'a').ev.some((e) => e.e === 'join' && e.p === 2), 'everyone hears they joined');
  // their input goes in
  const x0 = cy.x, y0 = cy.y;
  dm.input(s, 'c', { q: 1, i: Array(20).fill([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]) });
  for (let i = 0; i < 15; i++) dm.tick(s);
  assert.ok(Math.hypot(cy.x - x0, cy.y - y0) > 0.3, 'and they get going');
  // Bob leaves, and Dee takes his place in the match; Eve comes after everyone; then it's full
  dm.stand(s, 'b');
  dm.tick(s);
  const ev = dm.view(s, 'a').ev;
  assert.equal(ev.filter((e) => e.e === 'left').length, 1, 'leaving is heard once');
  assert.equal(dm.sit(s, 'd', 'Dee'), true);
  assert.ok(g.players.length === 3 && g.players[1].name === 'Dee' && !g.players[1].left && g.players[1].kills === 0, 'in Bob\'s place');
  assert.equal(dm.view(s, 'd').at, 1);
  assert.equal(dm.sit(s, 'e', 'Eve'), true);
  assert.equal(g.players.length, 4);
  assert.equal(dm.sit(s, 'f', 'Fay'), 'full');
  assert.equal(dm.brief(s).open, 0);
  // a browser gets the same match from a view, with everyone in it
  v = dm.view(s, 'e');
  const b = A.create({ dm: true, arena: v.a, players: v.who.map((w) => ({ name: w.n })) });
  b.load(v.sv);
  assert.ok(b.players.length === 4 && b.players.every((p, j) => Math.abs(p.x - g.players[j].x) < 1e-3 && p.name === g.players[j].name));
  // with only Ann left it's over, and while the results are up, nobody can join
  for (const id of ['c', 'd', 'e']) dm.stand(s, id);
  assert.equal(s.ph, 'over');
  assert.equal(dm.sit(s, 'f', 'Fay'), 'busy', 'not while the results are up');
  assert.equal(dm.brief(s).open, 0);
  until(s, (x) => x.ph === 'lobby');
  assert.equal(dm.sit(s, 'f', 'Fay'), true, 'and then it\'s the lobby');
});

test('people coming and going in a match, however it goes: never more than four, and everyone seated is playing', () => {
  for (const seed of [1, 2, 3]) {
    const s = table(seed), rng = seeded(seed + 10), ids = 'abcdefgh'.split('');
    dm.sit(s, 'a', 'A'); dm.sit(s, 'b', 'B');
    dm.input(s, 'a', { go: true });
    let q = {};
    for (let i = 0; i < 3000 && s.ph === 'play'; i++) {
      const id = ids[Math.floor(rng() * ids.length)];
      if (rng() < 0.01) dm.sit(s, id, id.toUpperCase());
      if (rng() < 0.004 && s.slots.filter(Boolean).length > 2) dm.stand(s, id);
      for (const who of dm.seated(s)) {
        q[who] = (q[who] || 0) + 1;
        dm.input(s, who, { q: q[who], i: [[Math.round(rng() * 2 - 1), Math.round(rng() * 2 - 1), (rng() - 0.5) * 0.2, 0, rng() < 0.3 ? 1 : 0, 0, rng() < 0.2 ? 1 : 0, 0, 0, 0, 0, 0]] });
      }
      dm.tick(s);
      if (s.ph !== 'play') break;
      const g = s.g, seated = dm.seated(s);
      assert.ok(g.players.length <= 4 && seated.length <= 4);
      assert.deepEqual(seated.slice().sort(), s.ids.filter(Boolean).sort(), 'everyone seated is in the match, and only them');
      s.ids.forEach((id, j) => assert.equal(!id, !!g.players[j].left, 'the ones who left are out of it'));
      for (const id of seated) assert.equal(dm.view(s, id).who[dm.view(s, id).at].id, id);
    }
  }
});

test('in a match: what you did a tick at a time, and a view with the whole match for a browser to run ahead with', () => {
  const s = table();
  dm.sit(s, 'a', 'Ann'); dm.sit(s, 'b', 'Bob');
  dm.input(s, 'a', { go: true });
  let v = dm.view(s, 'b');
  assert.ok(v.ph === 'play' && v.at === 1 && v.av === A.VERSION && Array.isArray(v.sv.ps) && v.who[0].n === 'Ann');
  until(s, (x) => x.g.phase === 'play');
  const p = s.g.players[0], x = p.x, a = p.ang;
  // a turn and a step forward, a tick at a time, and then nothing more sent: the turn's once, the
  // walking goes on
  dm.input(s, 'a', { q: 1, i: [[1, 0, 0.1, 0, 0, 0, 0, 0, 0], [1, 0, 0.1, 0, 0, 0, 0, 0, 0]] });
  dm.input(s, 'a', { q: 1, i: [[1, 0, 0.1, 0, 0, 0, 0, 0, 0]] }); // (a repeat: ignored)
  for (let i = 0; i < 20; i++) dm.tick(s);
  assert.ok(Math.abs(p.ang - a - 0.2) < 1e-9 || Math.abs(p.ang - a - 0.2 + Math.PI * 2) < 1e-9, 'turned twice');
  assert.ok(Math.hypot(p.x - x, p.y - s.g.players[0].y) > 0 && p.im === 1, 'walking on');
  v = dm.view(s, 'a');
  assert.equal(v.aq, 2);
  // made-up input does nothing bad
  for (const d of [null, 5, { q: 'x', i: [] }, { q: 3, i: [null, 'x', [NaN, 9, 'a', {}, 1, 1, 1, 99, 7]] }]) dm.input(s, 'a', d);
  for (let i = 0; i < 10; i++) dm.tick(s);
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.ang) && Math.abs(p.pitch) <= A.DM_PITCH);
  // a browser can load the view and get the same match
  const g = A.create({ dm: true, players: players(2) });
  g.load(dm.view(s, 'a').sv);
  assert.ok(Math.abs(g.players[0].x - p.x) < 1e-3 && g.phase === s.g.phase);
});

test('leaving partway: with only one left it\'s over, the results go up, and then it\'s the lobby again', () => {
  const s = table();
  dm.sit(s, 'a', 'Ann'); dm.sit(s, 'b', 'Bob'); dm.sit(s, 'c', 'Cy');
  dm.input(s, 'a', { go: true });
  until(s, (x) => x.g.phase === 'play');
  s.g.players[2].kills = 3;
  dm.stand(s, 'b');
  assert.equal(s.ph, 'play');
  dm.tick(s);
  assert.ok(dm.view(s, 'a').ev.some((e) => e.e === 'left' && e.p === 1), 'everyone hears they left');
  dm.stand(s, 'a');
  assert.equal(s.ph, 'over');
  assert.deepEqual(s.last.map((r) => [r.k, r.n, r.kills, r.left]), [[2, 'Cy', 3, false], [0, 'Ann', 0, true], [1, 'Bob', 0, true]]);
  until(s, (x) => x.ph === 'lobby');
  assert.deepEqual(dm.view(s, 'c').slots.filter(Boolean).map((q) => q.n), ['Cy']);
  assert.equal(dm.view(s, 'c').host, 2);
});

test('server lag compensation, fast mouse flicks, and scroll-down jumps work end-to-end', () => {
  const s = table();
  dm.sit(s, 'a', 'Ann'); dm.sit(s, 'b', 'Bob');
  dm.input(s, 'a', { go: true });
  until(s, (x) => x.g.phase === 'play');
  // put Ann facing east at Bob; wait for weapon raise, then record server tick
  put(s.g, 0, 8.5, 9.5, 0); put(s.g, 1, 14.5, 9.5, Math.PI);
  for (let i = 0; i < 8; i++) dm.tick(s); // 16 match ticks -> weapon ready, history recorded
  const seen = s.n - 1;
  // Bob sidesteps south out of Ann's line of fire over the next 6 ticks (3 server ticks)
  put(s.g, 1, 14.5, 11.2, Math.PI);
  for (let i = 0; i < 3; i++) dm.tick(s);
  // Ann fires claiming she saw tick `seen` (when Bob was at y = 9.5): lag comp registers the hit!
  dm.input(s, 'a', { q: 1, s: seen, i: [[0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]] });
  dm.tick(s);
  assert.ok(dm.view(s, 'a').ev.some((e) => e.e === 'hit' && e.p === 0 && e.on === 1), 'lag-compensated shot hits');
  // Fast flick (pi/2 in a single tick) and scroll-down jump (jump = 2) both apply cleanly
  const a0 = s.g.players[0].ang;
  dm.input(s, 'a', { q: 2, i: [[0, 0, Math.PI / 2, 0, 0, 0, 0, 0, 0, 0, 2]] });
  dm.tick(s);
  const diff = Math.abs(Math.atan2(Math.sin(s.g.players[0].ang - a0 - Math.PI / 2), Math.cos(s.g.players[0].ang - a0 - Math.PI / 2)));
  assert.ok(diff < 1e-6, 'fast 90-degree flick applied in one tick');
  assert.ok(s.g.players[0].z > 0, 'scroll-down jump lifted player off the floor');
});

test('THE SHIPPING BAY: bigger 3-4 player arena is well-formed, reachable, climbable, and fuzz-safe', () => {
  const ar = A.ARENAS[1], rows = ar.rows;
  assert.equal(ar.name, 'THE SHIPPING BAY');
  assert.ok(rows[0].length > A.ARENA.rows[0].length && rows.length > A.ARENA.rows.length, 'bigger than THE SHOP FLOOR');
  for (const r of rows) assert.equal(r.length, rows[0].length, 'every row as wide');
  const g = A.create({ dm: true, arena: 1, seed: 2, players: players(4) }), m = g.map;
  assert.ok(g.starts.length >= 10, 'plenty of spawn points for 4 players');
  for (const s of g.starts) {
    const i = cellOf(g, s.x, s.y);
    assert.ok(!m.solid[i] && m.ceil[i] - m.floor[i] >= A.TALL && s.z === m.floor[i], 'clean spawn at ' + s.x + ', ' + s.y);
  }
  const top = (i) => { const d = g.doors.find((o) => o.i === i); return d ? d.open : m.ceil[i]; };
  // standing headroom across every walkable step
  const tight = [];
  for (let c = 0; c < m.w * m.h; c++) {
    if (m.solid[c] || top(c) - m.floor[c] < A.TALL) continue;
    for (const nb of [c + 1, c + m.w]) {
      if (nb >= m.w * m.h || m.solid[nb] || top(nb) - m.floor[nb] < A.TALL || Math.abs(m.floor[nb] - m.floor[c]) > A.STEP + 1e-9) continue;
      if (Math.min(top(c), top(nb)) - Math.max(m.floor[c], m.floor[nb]) < A.TALL) tight.push((c % m.w) + ',' + Math.floor(c / m.w));
    }
  }
  assert.deepEqual(tight, [], 'room to stand on every step');
  // every non-prop cell & every item reachable from every spawn
  const reach = (from) => {
    const seen = new Uint8Array(m.w * m.h), q = [from];
    seen[from] = 1;
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      for (const nb of [c - 1, c + 1, c - m.w, c + m.w]) {
        if (seen[nb] || m.solid[nb] || m.floor[nb] - m.floor[c] > A.STEP + 1e-9 || top(nb) - Math.max(m.floor[nb], m.floor[c]) < A.CROUCH_H) continue;
        seen[nb] = 1; q.push(nb);
      }
    }
    return seen;
  };
  const open = [];
  for (let i = 0; i < m.w * m.h; i++) if (!m.solid[i] && top(i) - m.floor[i] >= A.CROUCH_H && !g.doors.some((d) => d.i === i)) open.push(i);
  for (const s of g.starts) {
    const seen = reach(cellOf(g, s.x, s.y));
    const missed = open.filter((i) => !seen[i] && !['C', 'K', 'U', 'X', '=', '+'].includes(rows[Math.floor(i / m.w)][i % m.w]));
    assert.deepEqual(missed, [], 'everywhere reachable from ' + s.x + ', ' + s.y);
    for (const it of g.items) assert.ok(seen[cellOf(g, it.x, it.y)], it.kind + ' reachable');
  }
  for (const k of ['rifle', 'blaster', 'scatter', 'bubblewrap']) assert.ok(g.items.filter((it) => it.kind === k).length >= 2, 'at least two ' + k);
  // walk straight up every major staircase
  const stairs = [
    { name: 'NW stairwell', x: 1.5, y: 9.5, ang: -Math.PI / 2, gain: 0.9 },
    { name: 'north hall left stairs', x: 7.5, y: 9.5, ang: -Math.PI / 2, gain: 0.9 },
    { name: 'north hall right stairs', x: 39.5, y: 9.5, ang: -Math.PI / 2, gain: 0.9 },
    { name: 'central island west ramp', x: 16.5, y: 14.5, ang: 0, gain: 0.9 },
    { name: 'central island east ramp', x: 31.5, y: 14.5, ang: Math.PI, gain: 0.9 },
    { name: 'south balcony left stairs', x: 16.5, y: 22.5, ang: Math.PI / 2, gain: 0.9 },
    { name: 'south balcony right stairs', x: 30.5, y: 22.5, ang: Math.PI / 2, gain: 0.9 },
    { name: 'east dock steps', x: 39.5, y: 12.5, ang: 0, gain: 0.6 },
    { name: 'SE pump room steps', x: 42.5, y: 27.5, ang: -Math.PI / 2, gain: 0.6 },
  ];
  for (const st of stairs) {
    const h = A.create({ dm: true, arena: 1, seed: 3, players: players(2) });
    while (h.phase === 'ready') h.step([]);
    const p = put(h, 0, st.x, st.y, st.ang); put(h, 1, 2.5, 29.5);
    const was = p.z;
    run(h, 120, [{ move: 1 }]);
    assert.ok(p.z >= was + st.gain && p.z === h.map.floor[cellOf(h, p.x, p.y)], st.name + ' climbed to ' + p.z);
  }
  // 10,000-tick fuzz with sprint, slide, crouch-bhop, wall-jump and mantle on THE SHIPPING BAY
  while (g.phase === 'ready') g.step([]);
  const rng = seeded(11);
  let ins = [];
  for (let i = 0; i < 10000 && g.phase === 'play'; i++) {
    if (i % 10 === 0) ins = g.players.map(() => ({ move: Math.round(rng() * 2 - 1), strafe: Math.round(rng() * 2 - 1), turn: (rng() - 0.5) * 1.2,
      pitch: (rng() - 0.5) * 0.8, fire: rng() < 0.4, use: rng() < 0.05, crouch: rng() < 0.3, sprint: rng() < 0.15, jump: rng() < 0.15 ? 2 : rng() < 0.25 ? 1 : 0 }));
    g.step(ins);
    for (const p of g.players) {
      if (p.dead) continue;
      const i0 = cellOf(g, p.x, p.y);
      assert.ok(!m.solid[i0] && p.z >= m.floor[i0] - 1e-9 && p.z + p.h <= m.ceil[i0] + 1e-9 && Number.isFinite(p.x + p.y + p.z), 'valid position on SHIPPING BAY');
    }
  }
});

test('server automatically selects THE SHOP FLOOR for 2 players and THE SHIPPING BAY for 3 or 4 players', () => {
  const s = table();
  dm.sit(s, 'a', 'Ann'); dm.sit(s, 'b', 'Bob');
  assert.equal(dm.view(s, 'a').a, 0, '2 players in lobby -> THE SHOP FLOOR (0)');
  dm.sit(s, 'c', 'Cy');
  assert.equal(dm.view(s, 'a').a, 1, '3 players in lobby -> THE SHIPPING BAY (1)');
  dm.stand(s, 'c');
  assert.equal(dm.view(s, 'a').a, 0, 'back down to 2 -> THE SHOP FLOOR (0)');
  // start with 2 -> arena 0
  dm.input(s, 'a', { go: true });
  assert.equal(s.arena, 0);
  assert.equal(dm.view(s, 'a').a, 0);
  // start a fresh lobby with 3 -> arena 1, and a client loads it cleanly
  const s2 = table(2);
  dm.sit(s2, 'a', 'Ann'); dm.sit(s2, 'b', 'Bob'); dm.sit(s2, 'c', 'Cy');
  dm.input(s2, 'a', { go: true });
  assert.equal(s2.arena, 1);
  assert.equal(s2.g.arena, 1);
  const v = dm.view(s2, 'a');
  assert.equal(v.a, 1);
  const client = A.create({ dm: true, arena: v.a, players: players(3) });
  client.load(v.sv);
  assert.equal(client.map.w, A.ARENAS[1].rows[0].length);
  // 4 players -> also arena 1
  const s3 = table(3);
  for (const id of ['a', 'b', 'c', 'd']) dm.sit(s3, id, id.toUpperCase());
  assert.equal(dm.view(s3, 'a').a, 1);
  dm.input(s3, 'a', { go: true });
  assert.equal(s3.arena, 1);
});

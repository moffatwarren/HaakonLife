// Haakon After Hours' rules (js/afterhours.js), played with no browser: that every level can be got
// round and finished (every room reachable, nothing standing in a wall, every key where you can get
// it), that walls, steps and doors stop you as they should, that the weapons, the monsters, what you
// pick up, secrets and switches do what they say, that a saved game carries on the same, and that a
// long spell of random play never breaks anything.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const box = { window: {} };
vm.createContext(box);
vm.runInContext(readFileSync(new URL('../../js/afterhours.js', import.meta.url), 'utf8'), box);
const A = box.window.AFTERHOURS;

// n ticks of the same input (nothing, if not said), and everything that happened in them
function run(g, n, input = {}) {
  const seen = [];
  for (let i = 0; i < n; i++) { g.step([input]); seen.push(...g.events); }
  return seen;
}
const has = (seen, e) => seen.some((x) => x.e === e);
// a level with nothing in it to get in the way: no monsters, and you at x, y facing ang
function empty(level = 0, x, y, ang = 0) {
  const g = A.create({ level, seed: 7 });
  g.mons = [];
  if (x !== undefined) place(g, x, y, ang);
  return g;
}
function place(g, x, y, ang = 0) {
  const p = g.players[0];
  Object.assign(p, { x, y, ang, vx: 0, vy: 0, vz: 0 });
  const m = g.map, i = Math.floor(x) + Math.floor(y) * m.w;
  p.z = m.floor[i];
  return p;
}
// the first cell (x, y) in the level with this character
function find(level, ch) {
  const rows = A.LEVELS[level].rows;
  for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(ch); if (x >= 0) return { x, y }; }
  throw new Error('no ' + ch);
}
// Where you can walk to from the start, with every door open: up a step no higher than STEP, down any,
// never under a ceiling too low for you.
function reachable(g) {
  const m = g.map, n = m.w * m.h, seen = new Uint8Array(n), p = g.players[0];
  const top = (i) => (m.spec[i] && m.spec[i].door ? m.spec[i].open : m.ceil[i]);
  const start = Math.floor(p.x) + Math.floor(p.y) * m.w, q = [start];
  seen[start] = 1;
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    for (const nb of [c - 1, c + 1, c - m.w, c + m.w]) {
      if (seen[nb] || m.solid[nb]) continue;
      if (m.floor[nb] - m.floor[c] > A.STEP) continue;
      if (top(nb) - m.floor[nb] < A.TALL) continue;
      seen[nb] = 1; q.push(nb);
    }
  }
  return seen;
}

test('the rules load from the site\'s file', () => {
  assert.ok(A, 'js/afterhours.js');
  assert.equal(typeof A.VERSION, 'string');
  assert.ok(A.LEVELS.length >= 1);
});

test('every level can be got round: every room reachable, everything on the floor where you can get to it', () => {
  A.LEVELS.forEach((L, level) => {
    const g = A.create({ level, seed: 1 }), m = g.map, seen = reachable(g);
    const cell = (o) => Math.floor(o.x) + Math.floor(o.y) * m.w;
    // every open cell you could stand in is one you can get to (the raised tables and desks aside)
    for (let i = 0; i < m.w * m.h; i++) {
      if (m.solid[i] || seen[i]) continue;
      const top = m.spec[i].door ? m.spec[i].open : m.ceil[i];
      if (top - m.floor[i] < A.TALL) continue;
      const nbs = [i - 1, i + 1, i - m.w, i + m.w].filter((nb) => !m.solid[nb] && seen[nb]);
      const raised = nbs.length && nbs.every((nb) => m.floor[i] - m.floor[nb] > A.STEP);
      assert.ok(raised || !nbs.length && [i - 1, i + 1, i - m.w, i + m.w].every((nb) => m.solid[nb] || m.floor[nb] === m.floor[i] && !seen[nb]),
        L.name + ': cell ' + (i % m.w) + ', ' + Math.floor(i / m.w) + ' can\'t be reached');
    }
    for (const it of g.items) assert.ok(seen[cell(it)], L.name + ': the ' + it.kind + ' at ' + it.x + ', ' + it.y + ' can\'t be reached');
    for (const mo of g.mons) {
      assert.ok(!m.solid[cell(mo)], L.name + ': a ' + mo.kind + ' in a wall');
      assert.ok(m.ceil[cell(mo)] - m.floor[cell(mo)] >= mo.h, L.name + ': a ' + mo.kind + ' with no room to stand');
      assert.ok(seen[cell(mo)], L.name + ': a ' + mo.kind + ' at ' + mo.x + ', ' + mo.y + ' you can\'t get to');
    }
    // the exit, and a switch, a walk-over trigger or a boss to beat for every door only a tag opens
    const exits = [], switches = [], triggers = new Set();
    if (L.boss) {
      assert.ok(g.mons.some((mo) => A.KINDS[mo.kind].boss), L.name + ': no boss to beat');
      triggers.add(L.boss.tag);
    }
    for (let i = 0; i < m.w * m.h; i++) {
      const sp = m.spec[i];
      if (!sp) continue;
      if (sp.trig && seen[i]) triggers.add(sp.trig);
      if (!m.solid[i] || !(sp.exit || sp.tag)) continue;
      // (something you can stand in front of)
      assert.ok([i - 1, i + 1, i - m.w, i + m.w].some((nb) => seen[nb]), L.name + ': a switch you can\'t get to');
      (sp.exit ? exits : switches).push(sp);
    }
    assert.ok(exits.length, L.name + ': no way out');
    for (const d of g.doors) {
      if (d.kind === 'tag') assert.ok(switches.some((sp) => sp.tag === d.tag) || triggers.has(d.tag), L.name + ': nothing opens tag ' + d.tag);
      if (['red', 'blue', 'yellow'].includes(d.kind)) assert.ok(g.items.some((it) => it.kind === d.kind + 'fob'), L.name + ': no ' + d.kind + ' fob');
    }
    assert.ok(g.stats.ofSecrets >= 3 && g.stats.ofKills > 10);
    // Real bounding-box physics check: no ceiling/step straddle traps, every door passable, and every
    // item (including every fob) physically reachable and pickupable around all solid decor.
    const pg = A.create({ level, seed: 1 }), pm = pg.map;
    pg.mons = [];
    for (const d of pg.doors) { d.h = d.open; d.st = 'open'; pm.ceil[d.i] = d.open; }
    for (let y = 0; y < pm.h; y++) for (let x = 0; x < pm.w; x++) {
      const c = x + y * pm.w;
      if (pm.solid[c] || pm.ceil[c] - pm.floor[c] < A.TALL) continue;
      for (const nb of [c + 1, c + pm.w]) {
        if (nb >= pm.w * pm.h || pm.solid[nb] || pm.ceil[nb] - pm.floor[nb] < A.TALL) continue;
        if (Math.abs(pm.floor[c] - pm.floor[nb]) > A.STEP + 1e-6) continue;
        assert.ok(Math.min(pm.ceil[c], pm.ceil[nb]) - Math.max(pm.floor[c], pm.floor[nb]) >= A.TALL - 1e-6,
          L.name + ': step/ceiling headroom trap between ' + x + ',' + y + ' and ' + (nb % pm.w) + ',' + Math.floor(nb / pm.w));
      }
    }
    const S = 4, W = pm.w * S, H = pm.h * S, pSeen = new Uint8Array(W * H), zMap = new Float32Array(W * H);
    const solidDecor = pg.decor.filter((d) => A.DECOR[d.kind].solid);
    function canStand(gx, gy, fromZ) {
      const x = (gx + 0.5) / S, y = (gy + 0.5) / S, r = A.R;
      let uf = -Infinity, uc = Infinity;
      for (let cy = Math.floor(y - r); cy <= Math.floor(y + r - 1e-9); cy++)
        for (let cx = Math.floor(x - r); cx <= Math.floor(x + r - 1e-9); cx++) {
          if (cx < 0 || cy < 0 || cx >= pm.w || cy >= pm.h) return null;
          const i = cx + cy * pm.w;
          if (pm.solid[i]) return null;
          if (pm.floor[i] > uf) uf = pm.floor[i];
          if (pm.ceil[i] < uc) uc = pm.ceil[i];
        }
      if (fromZ !== null && uf - fromZ > A.STEP + 1e-9) return null;
      if (uc - Math.max(uf, fromZ !== null ? fromZ : uf) < A.TALL - 1e-9) return null;
      for (const t of solidDecor) {
        if (Math.abs(t.x - x) < t.r + r && Math.abs(t.y - y) < t.r + r && uf < t.z + t.h && t.z < uf + A.TALL) return null;
      }
      return uf;
    }
    const pp = pg.players[0], sx = Math.floor(pp.x * S), sy = Math.floor(pp.y * S);
    const pq = [[sx, sy]]; pSeen[sx + sy * W] = 1; zMap[sx + sy * W] = pp.z;
    for (let h = 0; h < pq.length; h++) {
      const [gx, gy] = pq[h], z = zMap[gx + gy * W];
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nx = gx + dx, ny = gy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || pSeen[nx + ny * W]) continue;
        const nz = canStand(nx, ny, z);
        if (nz === null) continue;
        pSeen[nx + ny * W] = 1; zMap[nx + ny * W] = nz; pq.push([nx, ny]);
      }
    }
    for (const it of pg.items) {
      let ok = false;
      for (let gy = Math.max(0, Math.floor((it.y - 0.6) * S)); gy <= Math.min(H - 1, Math.ceil((it.y + 0.6) * S)) && !ok; gy++)
        for (let gx = Math.max(0, Math.floor((it.x - 0.6) * S)); gx <= Math.min(W - 1, Math.ceil((it.x + 0.6) * S)) && !ok; gx++) {
          if (!pSeen[gx + gy * W]) continue;
          const px = (gx + 0.5) / S, py = (gy + 0.5) / S;
          if (Math.abs(it.x - px) <= A.R + 0.25 && Math.abs(it.y - py) <= A.R + 0.25 && Math.abs(it.z - zMap[gx + gy * W]) <= 0.5) ok = true;
        }
      assert.ok(ok, L.name + ': cannot physically walk up and pick up ' + it.kind + ' at ' + it.x + ', ' + it.y);
    }
    for (const d of pg.doors) {
      const x = d.i % pm.w, y = Math.floor(d.i / pm.w);
      let ok = false;
      for (let dy = 1; dy < S - 1; dy++) for (let dx = 1; dx < S - 1; dx++) if (pSeen[(x * S + dx) + (y * S + dy) * W]) ok = true;
      assert.ok(ok, L.name + ': door ' + d.kind + ' at ' + x + ', ' + y + ' is physically blocked');
    }
  });
});

test('you walk where you push, and walls stop you', () => {
  // the boardroom, by the console, facing down the table
  const g = empty(), p = g.players[0], x0 = p.x;
  run(g, 30, { move: 1 });
  assert.ok(p.x < x0 - 0.5, 'walked forward (west): ' + x0 + ' to ' + p.x);
  // a quarter turn right of west is north
  run(g, 1, { turn: 0.4 }); run(g, 3, { turn: Math.PI / 2 - 0.4 - 0 });
  assert.ok(Math.abs(p.ang - Math.PI * 1.5) < 0.5, 'turned to face north: ' + p.ang);
  const g2 = empty(0, 14.5, 3.5, Math.PI); // facing the boardroom's left wall (col 12)
  run(g2, 120, { move: 1 });
  assert.ok(g2.players[0].x >= 13 + A.R - 1e-6, 'stopped at the wall: ' + g2.players[0].x);
  run(g2, 60, { move: -1 });
  assert.ok(g2.players[0].x > 14, 'and back off it');
});

test('you can\'t climb onto the boardroom table, but you can walk up the stairs and down into the lobby', () => {
  const g = empty(0, 18.5, 3.5, Math.PI / 2); // above the table, facing it (south)
  run(g, 90, { move: 1 });
  assert.ok(g.players[0].y < 5 - A.R + 1e-6 && g.players[0].z === 0, 'the table stops you');
  // the stairwell: from the bottom, south up the stairs to the landing
  const s = empty(0, 3.5, 12.5, Math.PI / 2);
  run(s, 240, { move: 1 });
  assert.ok(s.players[0].y > 21, 'up the stairs: ' + s.players[0].y);
  assert.ok(Math.abs(s.players[0].z - 1.5) < 1e-6, 'on the landing: ' + s.players[0].z);
  // reception: south down the steps into the lobby's pit
  const r = empty(0, 10.5, 18.5, Math.PI / 2);
  let low = 0;
  for (let i = 0; i < 80; i++) { run(r, 1, { move: 1 }); low = Math.min(low, r.players[0].z); }
  assert.ok(Math.abs(low + 0.5) < 1e-6, 'down in the pit: ' + low);
  assert.ok(r.players[0].z === -0.25 || r.players[0].z === 0, 'and up the other side');
});

test('doors open when you use them, shut by themselves, and don\'t shut on you', () => {
  const D = find(0, 'D'); // the boardroom's door
  const g = empty(0, D.x + 0.5, D.y - 0.7, Math.PI / 2), m = g.map, i = D.x + D.y * m.w;
  assert.equal(m.ceil[i], m.floor[i], 'shut to start with');
  const seen = run(g, 1, { use: true });
  assert.ok(has(seen, 'door'));
  run(g, 60);
  assert.ok(m.ceil[i] >= 1, 'open');
  // stand in the doorway: it can't shut
  place(g, D.x + 0.5, D.y + 0.5, Math.PI / 2);
  run(g, 400);
  assert.ok(m.ceil[i] > A.TALL, 'still open over you');
  // step out: it shuts
  place(g, D.x + 0.5, D.y + 1.8, Math.PI / 2);
  run(g, 400);
  assert.equal(m.ceil[i], m.floor[i], 'shut again');
});

test('the red door needs the red fob, and the stairwell door opens only from the server room\'s switch', () => {
  const R = find(0, 'R'), Z = find(0, 'Z'), W = find(0, 'W'), E = find(0, 'E');
  const g = empty(0, R.x - 0.6, R.y + 0.5, 0), m = g.map, p = g.players[0];
  let seen = run(g, 1, { use: true });
  assert.ok(seen.some((e) => e.e === 'say' && /red/.test(e.msg)), 'locked');
  run(g, 60);
  assert.equal(m.ceil[R.x + R.y * m.w], 0, 'still shut');
  p.fobs.red = true;
  run(g, 1, { use: true }); run(g, 60);
  assert.ok(m.ceil[R.x + R.y * m.w] >= 1, 'open with the fob');
  // the stairwell door: using it says it's locked
  place(g, Z.x + 1.6, Z.y + 0.5, Math.PI);
  seen = run(g, 1, { use: true }); run(g, 60);
  assert.ok(seen.some((e) => e.e === 'say' && /switch/.test(e.msg)));
  assert.equal(m.ceil[Z.x + Z.y * m.w], 0);
  // the switch, on the server room's right wall
  place(g, W.x - 0.6, W.y + 0.5, 0);
  seen = run(g, 1, { use: true }); run(g, 60);
  assert.ok(has(seen, 'switch'));
  assert.ok(m.ceil[Z.x + Z.y * m.w] >= 1, 'the stairwell door opened');
  run(g, 600);
  assert.ok(m.ceil[Z.x + Z.y * m.w] >= 1, 'and it stays open');
  // and the way out, at the top of the stairs
  place(g, E.x + 0.5, E.y - 0.6, Math.PI / 2);
  seen = run(g, 1, { use: true });
  assert.ok(has(seen, 'exit'));
  assert.equal(g.phase, 'done');
  assert.ok(g.bonus && g.bonus.time > 0 && g.bonus.health === 1000, 'a bonus for the time and your health');
});

test('the dart pistol puts down a dust bunny, uses darts, and the stapler takes over when they\'re gone', () => {
  const g = A.create({ level: 0, seed: 3 }), p = g.players[0];
  g.mons = g.mons.filter((mo) => mo.kind === 'bunny').slice(0, 1);
  const b = g.mons[0];
  // a bunny four cells in front of you down the hallway, not moving yet
  place(g, 12.5, 11.5, 0);
  Object.assign(b, { x: 16.5, y: 11.5, st: 'idle' });
  run(g, A.RAISE + 2); // (the pistol coming up)
  const darts = p.ammo.darts;
  let seen = [];
  for (let i = 0; i < 200 && b.st !== 'die' && b.st !== 'dead'; i++) { g.step([{ fire: true }]); seen.push(...g.events); b.cool = 999; }
  assert.ok(b.st === 'die' || b.st === 'dead', 'down');
  assert.ok(has(seen, 'kill') && has(seen, 'hit'));
  assert.ok(p.ammo.darts < darts && p.ammo.darts >= darts - 4, 'a few darts: ' + (darts - p.ammo.darts));
  assert.equal(g.stats.kills, 1);
  assert.equal(g.score(), A.KINDS.bunny.score);
  // shooting the wall makes a puff, not a hit
  p.ang = Math.PI / 2;
  seen = run(g, 25, { fire: true });
  assert.ok(has(seen, 'puff') && !has(seen, 'hit'));
  // out of darts: the stapler comes up
  p.ammo.darts = 0;
  run(g, 60, { fire: true });
  assert.equal(p.weapon, 0);
});

test('the scattergun: picking it up switches to it, and it fires a spread', () => {
  const w = find(0, 'w');
  const g = empty(0, w.x + 1.5, w.y + 0.5, Math.PI), p = g.players[0];
  run(g, 40, { move: 1 });
  assert.ok(p.owned[2] && p.ammo.slugs === 8, 'picked up, with slugs');
  run(g, 40);
  assert.equal(p.weapon, 2, 'and switched to');
  const seen = run(g, 1, { fire: true });
  assert.equal(seen.filter((e) => e.e === 'puff' || e.e === 'hit').length, 7, 'seven at once');
  assert.equal(p.ammo.slugs, 7);
  // switching by number and by cycling
  run(g, 60, {}); run(g, 1, { weapon: 2 }); run(g, 30);
  assert.equal(p.weapon, 1);
  run(g, 1, { cycle: 1 }); run(g, 30);
  assert.equal(p.weapon, 2);
});

test('what you pick up: coffee heals, but not past 100, doughnuts and hard hats go to 200, and each counts once', () => {
  const g = empty(), p = g.players[0];
  const at = (kind) => g.items.find((it) => it.kind === kind && !it.taken);
  p.hp = 95;
  const c = at('coffee');
  place(g, c.x, c.y); run(g, 1);
  assert.equal(p.hp, 100); assert.ok(c.taken);
  const c2 = at('coffee');
  place(g, c2.x, c2.y); run(g, 1);
  assert.ok(!c2.taken, 'left where it is, at 100');
  const n = at('donut');
  place(g, n.x, n.y); run(g, 1);
  assert.equal(p.hp, 105);
  const a = at('hardhat');
  place(g, a.x, a.y); run(g, 1);
  assert.equal(p.armour, 5);
  assert.equal(g.stats.items, 3);
});

test('armour takes a third of a hit, and you can be done for', () => {
  const g = A.create({ level: 0, seed: 2 }), p = g.players[0];
  p.armour = 100; p.armourClass = 1;
  g.mons = [];
  g.shots.push({ id: 999, kind: 'spore', x: p.x - 0.5, y: p.y, z: p.z + 0.4, vx: 0.09, vy: 0, vz: 0, life: 100, from: 0 });
  const seen = run(g, 20);
  assert.ok(has(seen, 'hurt'));
  const took = 100 - p.hp, saved = 100 - p.armour;
  assert.ok(took > 0 && saved === Math.floor((took + saved) / 3), took + ' and ' + saved);
  p.hp = 1; p.armour = 0;
  g.shots.push({ id: 998, kind: 'paper', x: p.x - 0.5, y: p.y, z: p.z + 0.4, vx: 0.13, vy: 0, vz: 0, life: 100, from: 0 });
  run(g, 20);
  assert.ok(p.dead); assert.equal(g.phase, 'dead');
});

test('monsters wait until they see you, then come after you and attack', () => {
  const g = A.create({ level: 0, seed: 4 }), p = g.players[0];
  // just the bunny in the hallway, and you at the far end of it
  g.mons = g.mons.filter((mo) => mo.kind === 'bunny' && Math.floor(mo.y) === 11 && mo.x < 20);
  const b = g.mons[0];
  place(g, 35.5, 11.5, 0); // facing away
  run(g, 60);
  assert.equal(b.st, 'chase', 'it saw you down the hallway');
  const d0 = Math.hypot(b.x - p.x, b.y - p.y);
  const seen = run(g, 600);
  assert.ok(Math.hypot(b.x - p.x, b.y - p.y) < d0 - 10, 'it came after you');
  assert.ok(has(seen, 'bite') && p.hp < 100, 'and bit you');
  // a printer round a corner stays put until it sees you, and then fires paper
  const g2 = A.create({ level: 0, seed: 4 });
  g2.mons = g2.mons.filter((mo) => mo.kind === 'printer' && mo.x > 44);
  const pr = g2.mons[0], prX = pr.x;
  place(g2, 47.5, 12.5, Math.PI / 2); // in the hallway outside the copy room
  run(g2, 120);
  assert.equal(pr.st, 'idle', 'can\'t see you through the wall');
  place(g2, 46.5, 16.5, 0);
  const s2 = run(g2, 400);
  assert.ok(has(s2, 'throw'), 'paper');
  assert.equal(pr.x, prX, 'and it never moved');
});

test('monsters walk down steps as well as up them, standing on the floor all the way', () => {
  const g = A.create({ level: 0, seed: 3 }), m = g.map, p = g.players[0];
  // the highest floor under a monster, as it stands
  const floorUnder = (o) => {
    let f = -Infinity;
    for (let cy = Math.floor(o.y - o.r); cy <= Math.floor(o.y + o.r - 1e-9); cy++)
      for (let cx = Math.floor(o.x - o.r); cx <= Math.floor(o.x + o.r - 1e-9); cx++) f = Math.max(f, m.floor[cx + cy * m.w]);
    return f;
  };
  // a dust bunny on the landing at the top of the stairwell, coming for you at the bottom
  const b = g.mons.find((mo) => mo.kind === 'bunny');
  g.mons = [b];
  Object.assign(b, { x: 3.5, y: 22.5, z: 1.5, st: 'chase', sees: true, react: 0, cool: 0 });
  place(g, 3.5, 11.5, Math.PI / 2);
  let lowest = b.z;
  for (let i = 0; i < 600; i++) {
    run(g, 1);
    assert.ok(Math.abs(b.z - floorUnder(b)) < 1e-9, 'on the floor at ' + b.x.toFixed(2) + ', ' + b.y.toFixed(2) + ': ' + b.z + ', not ' + floorUnder(b));
    lowest = Math.min(lowest, b.z);
  }
  assert.ok(b.y < 15 && lowest === 0, 'down the stairs to you: ' + b.y.toFixed(2) + ', ' + lowest);
  assert.ok(p.hp < 100, 'and it can reach you to bite');
});

test('a monster hears a shot from somewhere it could walk to you from, but not through a shut door', () => {
  const g = A.create({ level: 0, seed: 5 });
  // you in the fitness room (doors shut), and the hallway's bunnies can't see you
  const p = place(g, 8.5, 7.5, Math.PI);
  g.mons = g.mons.filter((mo) => Math.floor(mo.y) === 11 || Math.floor(mo.y) === 12);
  run(g, A.RAISE + 2);
  run(g, 1, { fire: true }); run(g, 2);
  assert.ok(g.mons.every((mo) => mo.st === 'idle'), 'nobody heard');
  place(g, 8.5, 9.3, Math.PI / 2);
  run(g, 1, { use: true }); run(g, 60);
  p.wt = 0;
  run(g, 1, { fire: true });
  // (everybody within earshot: the chair at the far end of the hallway is too far off)
  const near = g.mons.filter((mo) => mo.x < 30);
  assert.ok(near.length >= 3 && near.every((mo) => mo.st !== 'idle'), 'everybody heard, with the door open');
  assert.ok(g.mons.some((mo) => mo.x > 30 && mo.st === 'idle'), 'but not from too far away');
});

test('blue fob opens reception\'s security office, switch opens shortcut + ambush, and copy room trigger springs closet', () => {
  const B = find(0, 'B'), W = find(0, 'W'), O = find(0, 'O'), Q = find(0, 'Q'), C = find(0, 'C'), T = find(0, '?');
  const g = empty(0, B.x - 0.6, B.y + 0.5, 0), m = g.map, p = g.players[0];
  let seen = run(g, 1, { use: true });
  assert.ok(seen.some((e) => e.e === 'say' && /blue/.test(e.msg)), 'blue door locked');
  p.fobs.blue = true;
  run(g, 1, { use: true }); run(g, 60);
  assert.ok(m.ceil[B.x + B.y * m.w] >= 1, 'blue door open with blue fob');
  // walk-over trigger in the copy room springs the ambush closet C
  assert.equal(m.ceil[C.x + C.y * m.w], 0, 'ambush closet shut');
  place(g, T.x + 0.5, T.y + 0.5, 0);
  run(g, 60);
  assert.ok(m.ceil[C.x + C.y * m.w] >= 1, 'ambush closet opened');
  // server room switch opens both the service shortcut O and server ambush rack Q
  place(g, W.x - 0.6, W.y + 0.5, 0);
  run(g, 1, { use: true }); run(g, 60);
  assert.ok(m.ceil[O.x + O.y * m.w] >= 1, 'service shortcut opened');
  assert.ok(m.ceil[Q.x + Q.y * m.w] >= 1, 'server ambush opened');
});

test('finishing the boardroom takes you up to the 2nd floor, with what you were carrying but not the fobs', () => {
  const E = find(0, 'E');
  const g = A.create({ level: 0, seed: 5 }), p = g.players[0];
  g.mons = [];
  Object.assign(p, { hp: 77, armour: 40, armourClass: 1 });
  Object.assign(p.ammo, { darts: 33, slugs: 9 });
  p.owned[2] = true; p.fobs.red = true;
  // the switch at the top of the stairs ends the boardroom
  place(g, E.x + 0.5, E.y - 0.6, Math.PI / 2);
  const seen = run(g, 1, { use: true });
  assert.ok(has(seen, 'exit') && g.phase === 'done');
  const points = g.score();
  assert.ok(g.bonus && points > 0);
  assert.equal(g.next(), true);
  assert.equal(g.level, 1);
  assert.equal(A.LEVELS[g.level].name, 'THE 2ND FLOOR');
  assert.equal(g.phase, 'play');
  assert.equal(g.score(), points, 'the points go up with you');
  assert.deepEqual([p.hp, p.armour, p.ammo.darts, p.ammo.slugs, p.owned[2]], [77, 40, 33, 9, true]);
  assert.equal(p.weapon, 2, 'the scattergun, ready');
  assert.ok(!p.fobs.red && !p.fobs.blue && !p.fobs.yellow, 'the fobs stay downstairs');
  const P = find(1, 'P');
  assert.ok(Math.floor(p.x) === P.x && Math.floor(p.y) === P.y, 'at the top of the stairs');
  assert.equal(g.next(), false, 'and that\'s the last floor');
});

test('the 2nd floor: the blue fob opens the haunted office, the yellow fob the electrical room, and its switch the way to the elevator', () => {
  const g = empty(1), m = g.map, p = g.players[0];
  const at = (ch) => find(1, ch), cell = (c) => c.x + c.y * m.w;
  const B = at('B'), I = at('I'), W = at('W'), S = at('%'), blue = at('j'), yellow = at('y');
  // the blue door, from the corridor below it: locked, until you have the blue fob from the copy room
  place(g, B.x + 0.5, B.y + 1.5, -Math.PI / 2);
  let seen = run(g, 1, { use: true });
  assert.ok(seen.some((e) => e.e === 'say' && /blue security fob/.test(e.msg)), 'the blue door\'s locked');
  place(g, blue.x + 0.5, blue.y + 0.5);
  run(g, 1);
  assert.ok(p.fobs.blue, 'the blue fob');
  place(g, B.x + 0.5, B.y + 1.5, -Math.PI / 2);
  run(g, 1, { use: true }); run(g, 60);
  assert.ok(m.ceil[cell(B)] >= 1, 'the haunted office is open');
  // going for the yellow fob opens the racks along the top, with what's in them
  const racks = g.doors.filter((d) => d.kind === 'tag' && d.tag === 2);
  assert.equal(racks.length, 6);
  assert.ok(racks.every((d) => d.st === 'shut'));
  place(g, yellow.x + 0.5, yellow.y + 1.5, -Math.PI / 2);
  seen = run(g, 30, { move: 1 });
  assert.ok(p.fobs.yellow, 'the yellow fob');
  assert.ok(seen.some((e) => e.e === 'say' && /racks/.test(e.msg)));
  run(g, 60);
  assert.ok(racks.every((d) => d.st === 'open'), 'the racks are open');
  // the shutter to the elevator lobby won't go up while the power's off
  place(g, S.x - 0.5, S.y + 0.5, 0);
  seen = run(g, 1, { use: true });
  assert.ok(seen.some((e) => e.e === 'say' && /no power/.test(e.msg)));
  // the yellow door, from the corridor below it, then the switch in the electrical room
  place(g, I.x + 0.5, I.y + 1.5, -Math.PI / 2);
  run(g, 1, { use: true }); run(g, 60);
  assert.ok(m.ceil[cell(I)] >= 1, 'the electrical room is open');
  place(g, W.x + 1.5, W.y + 0.5, Math.PI);
  seen = run(g, 1, { use: true });
  assert.ok(seen.some((e) => e.e === 'say' && /power/.test(e.msg)));
  run(g, 60);
  const shutters = g.doors.filter((d) => d.kind === 'tag' && d.tag === 1);
  assert.equal(shutters.length, 2);
  assert.ok(shutters.every((d) => d.st === 'open'), 'the shutter\'s up');
  // (and past it, the elevator hall and the boss: see below)
});

// THE 2ND FLOOR with only its boss in it, and you able to take whatever it throws
function bossFloor(seed) {
  const g = A.create({ level: 1, seed });
  g.mons = g.mons.filter((mo) => A.KINDS[mo.kind].boss);
  g.players[0].hp = 100000;
  return { g, p: g.players[0], boss: g.mons[0], K: A.KINDS[g.mons[0].kind] };
}

test('the end of the 2nd floor: walking into the elevator hall brings up the vending machine, and beating it brings your elevator', () => {
  const { g, p, boss, K } = bossFloor(3);
  assert.equal(boss.kind, 'vending');
  const broken = g.doors.filter((d) => d.tag === 3), yours = g.doors.filter((d) => d.tag === 4);
  assert.equal(broken.length, 2);
  assert.equal(yours.length, 2);
  // in from the lobby: the broken elevator opens, with a ding, and it comes out after you
  const T = find(1, '(');
  place(g, T.x - 0.5, T.y + 2.5, 0);
  // (and that's somewhere to try again from, saved as the screen does, the tick it happens)
  let seen = [], checkpoint = null;
  for (let i = 0; i < 20; i++) {
    g.step([{ move: 1 }]);
    seen.push(...g.events);
    if (has(g.events, 'checkpoint')) checkpoint = g.save();
  }
  assert.ok(seen.some((e) => e.e === 'say' && e.ding && /broken elevator/.test(e.msg)));
  assert.equal(seen.filter((e) => e.e === 'checkpoint').length, 1, 'once only');
  assert.ok(checkpoint);
  assert.equal(boss.st, 'idle', 'still in the elevator');
  run(g, 90);
  assert.ok(broken.every((d) => d.st === 'open'));
  assert.notEqual(boss.st, 'idle', 'it\'s seen you');
  // it throws cans of pop, three at a time
  let fan = 0;
  for (let i = 0; i < 1200 && !fan; i++) {
    g.step([{}]);
    if (g.events.some((e) => e.e === 'throw' && e.kind === 'can')) fan = g.shots.filter((s) => s.kind === 'can').length;
  }
  assert.equal(fan, 3);
  // your elevator won't come while it's loose
  const B = find(1, '$');
  place(g, B.x - 0.6, B.y + 0.5, 0);
  seen = run(g, 1, { use: true });
  assert.ok(seen.some((e) => e.e === 'say' && /won't come/.test(e.msg)));
  assert.ok(yours.every((d) => d.st === 'shut'));
  // one dart from beaten: it's done for, and your elevator's here
  Object.assign(boss, { x: 70.5, y: 22.5, st: 'chase', hp: 1 });
  place(g, 65.5, 22.5, 0);
  seen = run(g, 30, { fire: true });
  assert.ok(seen.some((e) => e.e === 'kill' && e.kind === 'vending'));
  assert.ok(seen.some((e) => e.e === 'say' && e.ding && /elevator's here/.test(e.msg)));
  assert.ok(g.score() >= K.score);
  run(g, 90);
  assert.ok(yours.every((d) => d.st === 'open'));
  // and in it, its buttons take you down: the end of the floor
  const E = find(1, 'E');
  place(g, B.x - 0.6, B.y + 0.5, 0);
  run(g, 40, { move: 1 });
  assert.ok(Math.floor(p.x) > B.x, 'into the elevator');
  place(g, E.x - 0.6, E.y + 0.5, 0);
  seen = run(g, 1, { use: true });
  assert.ok(has(seen, 'exit') && g.phase === 'done');
  // trying again from the checkpoint: back in the hall, with it still to beat, and no second ding
  g.load(JSON.parse(JSON.stringify(checkpoint)));
  const again = g.mons.find((mo) => mo.kind === 'vending');
  assert.equal(g.phase, 'play');
  assert.equal(again.hp, K.hp);
  const me = g.players[0];
  assert.ok(Math.abs(me.x - T.x) < 2, 'at the way in');
  assert.ok(g.doors.filter((d) => d.tag === 4).every((d) => d.st === 'shut'));
  seen = run(g, 120, { move: 1 });
  assert.ok(!seen.some((e) => e.e === 'checkpoint' || (e.e === 'say' && /broken elevator/.test(e.msg))));
  assert.ok(g.doors.filter((d) => d.tag === 3).every((d) => d.st === 'open'));
});

test('the vending machine charges you and knocks you back, and running into something leaves it seeing stars', () => {
  const { g, p, boss, K } = bossFloor(4);
  // in line with you, across the hall
  Object.assign(boss, { x: 66.5, y: 22.5, st: 'windup', t: 0, react: 0, cool: 0 });
  place(g, 71.5, 22.5, Math.PI);
  let seen = run(g, K.rear + 40);
  assert.ok(has(seen, 'charge') && has(seen, 'smack'), 'it charged into you');
  assert.ok(p.hp < 100000);
  assert.ok(p.x > 72, 'and knocked you back');
  // with a pillar between you, it runs into the pillar, and is dazed for a while
  Object.assign(boss, { x: 65.5, y: 17.5, st: 'windup', t: 0, cool: 0 });
  place(g, 70.5, 17.5, Math.PI);
  seen = run(g, K.rear + 30);
  assert.ok(has(seen, 'bonk'));
  assert.equal(boss.st, 'dazed');
  run(g, K.daze);
  assert.notEqual(boss.st, 'dazed');
});

test('down to half, the vending machine gets mad: more cans at once, and more often', () => {
  const { g, boss, K } = bossFloor(6);
  Object.assign(boss, { x: 70.5, y: 22.5, st: 'chase', react: 0, cool: 0, hp: K.hp * K.mad + 4 });
  place(g, 65.5, 22.5, 0);
  // a dart takes it past half
  run(g, A.RAISE + 2);
  const seen = run(g, 1, { fire: true });
  assert.ok(seen.some((e) => e.e === 'mad' && /rage/.test(e.msg)));
  // its throws: five at a time, three times running, half as long apart
  Object.assign(boss, { st: 'aim', t: 0 });
  const thrown = [], at = [];
  for (let i = 0; i < K.windup + 3 * K.every; i++) {
    const before = new Set(g.shots.map((s) => s.id));
    g.step([{}]);
    const n = g.shots.filter((s) => !before.has(s.id)).length;
    if (n) { thrown.push(n); at.push(g.t); }
  }
  assert.deepEqual(thrown, [5, 5, 5]);
  assert.equal(at[1] - at[0], K.every >> 1);
});

test('the 2nd floor\'s secrets: the loose boxes, Joe\'s Lego shelf and the panel under the stairs', () => {
  const g = empty(1), p = g.players[0];
  for (const [door, dx, dy, ang] of [['Y', 0.5, 1.6, -Math.PI / 2], ['M', -0.6, 0.5, 0], ['}', 0.5, 1.6, -Math.PI / 2]]) {
    const d = find(1, door);
    place(g, d.x + dx, d.y + dy, ang);
    run(g, 1, { use: true }); run(g, 60);
    const seen = run(g, 50, { move: 1 });
    assert.ok(has(seen, 'secret'), 'behind ' + door);
  }
  assert.equal(g.stats.secrets, 3);
  assert.equal(g.stats.ofSecrets, 3);
  // (under the stairs is down at the bottom of them, and low)
  assert.ok(p.z < -0.9);
});

test('pressurized fire extinguishers explode when shot, blast nearby monsters, and chain-detonate', () => {
  const g = A.create({ level: 0, seed: 9 });
  // the pair of adjacent extinguishers in the server room (same x, 1 cell apart in y)
  const pair = g.decor.filter((d) => d.kind === 'tank' && d.y > 27 && d.y < 30);
  assert.equal(pair.length, 2, 'two adjacent tanks in the server room');
  const tx = pair[0].x, ty = Math.max(pair[0].y, pair[1].y);
  // put a bunny beside the tanks and shoot the nearer tank from the open south aisle
  g.mons = g.mons.slice(0, 1);
  Object.assign(g.mons[0], { x: tx + 1.0, y: ty, z: 0, hp: 20, st: 'idle' });
  place(g, tx, ty + 2.0, -Math.PI / 2);
  run(g, A.RAISE + 2);
  const seen = run(g, 80, { fire: true });
  assert.equal(seen.filter((e) => e.e === 'boom').length, 2, 'both tanks chained');
  assert.ok(pair.every((d) => d.st === 'gone'), 'reduced to non-solid remains');
  assert.ok(g.mons[0].st === 'die' || g.mons[0].st === 'dead', 'nearby monster blasted');
});

test('windows and cubicles block walking, and the stairwell balcony overlooks reception', () => {
  const g = empty(0, 15.5, 9.5, Math.PI / 2); // boardroom window row 10
  run(g, 60, { move: 1 });
  assert.ok(g.players[0].y < 10 - A.R + 1e-6, 'window sill blocks walking');
  assert.ok(g.sight(15.5, 9.5, 0.64, 15.5, 11.5, 0.55), 'can see and shoot through the window');
  // stairwell landing overlooking reception atrium through V
  assert.ok(g.sight(5.5, 22.5, 1.5 + A.EYE, 12.5, 22.5, 1.0), 'balcony overlooks reception');
  // balcony parapet stops you from stepping out into reception
  place(g, 5.5, 22.5, 0);
  run(g, 60, { move: 1 });
  assert.ok(g.players[0].x < 6 - A.R + 1e-6, 'balcony parapet blocks walking');
});

test('hitscan shoots over tables and cubicles at tall enemies while short dust bunnies stay behind cover', () => {
  const g = A.create({ level: 0, seed: 6 });
  // across the boardroom table (rows 5-6, height 0.45): you at north side (18.5, 4.5), office chair on south side (18.5, 7.5)
  const chair = g.mons.find((mo) => mo.kind === 'chair');
  const bunny = g.mons.find((mo) => mo.kind === 'bunny');
  g.mons = [chair];
  Object.assign(chair, { x: 18.5, y: 7.4, z: 0, hp: 50, st: 'idle' });
  place(g, 18.5, 4.5, Math.PI / 2);
  run(g, A.RAISE + 2);
  let seen = run(g, 1, { fire: true });
  assert.ok(has(seen, 'hit') && chair.hp < 50, 'office chair hit over the boardroom table');
  // a short dust bunny right behind a 0.52 cubicle partition (col 34) stays protected
  g.mons = [bunny];
  Object.assign(bunny, { x: 35.5, y: 16.5, z: 0, hp: 20, st: 'idle' });
  place(g, 33.5, 16.5, 0);
  g.players[0].wt = 0; g.players[0].refire = 0;
  seen = run(g, 1, { fire: true });
  assert.ok(!has(seen, 'hit') && bunny.hp === 20, 'short bunny hidden behind cubicle partition');
});

test('a secret counts once, and finding them all scores', () => {
  const X = find(0, 'X');
  const g = empty(0, X.x - 0.7, X.y + 0.5, 0);
  run(g, 1, { use: true }); run(g, 60);
  let seen = run(g, 60, { move: 1 });
  assert.ok(has(seen, 'secret'), 'behind the fridge');
  seen = run(g, 30, { move: -1 }).concat(run(g, 30, { move: 1 }));
  assert.ok(!has(seen, 'secret'), 'only the once');
  assert.equal(g.stats.secrets, 1);
  assert.ok(g.score() >= 1000);
});

test('a saved game carries on just the same', () => {
  A.LEVELS.forEach((L, level) => {
    const g = A.create({ level, seed: 11 });
    const inputs = (i) => ({ move: Math.sin(i / 40), strafe: Math.cos(i / 70) * 0.5, turn: Math.sin(i / 25) * 0.05, fire: i % 90 < 30, use: i % 120 === 0 });
    for (let i = 0; i < 900; i++) g.step([inputs(i)]);
    const saved = JSON.parse(JSON.stringify(g.save()));
    const h = A.create({ level: 0, seed: 99 });
    h.load(saved);
    for (let i = 900; i < 2400; i++) { g.step([inputs(i)]); h.step([inputs(i)]); }
    assert.deepEqual(JSON.parse(JSON.stringify(h.save())), JSON.parse(JSON.stringify(g.save())), L.name);
  });
});

test('random play for a long while never breaks anything: nobody ends up in a wall or nowhere', () => {
  for (let k = 0; k < 4 * A.LEVELS.length; k++) {
    const level = k >> 2, seed = (k & 3) + 1, g = A.create({ level, seed });
    const m = g.map;
    let r = seed * 7919;
    const rand = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    let input = {};
    for (let i = 0; i < 12000 && g.phase === 'play'; i++) {
      if (i % 20 === 0) input = { move: rand() * 2 - 1, strafe: rand() * 2 - 1, turn: (rand() - 0.5) * 0.2, fire: rand() < 0.4, use: rand() < 0.2, weapon: rand() < 0.05 ? 1 + Math.floor(rand() * 3) : 0, cycle: rand() < 0.05 ? 1 : 0 };
      g.step([input]);
      if (i % 50) continue;
      for (const o of [...g.players, ...g.mons]) {
        assert.ok(Number.isFinite(o.x) && Number.isFinite(o.y) && Number.isFinite(o.z), 'a number');
        const c = Math.floor(o.x) + Math.floor(o.y) * m.w;
        assert.ok(!m.solid[c], (o.kind || 'you') + ' in a wall at ' + o.x + ', ' + o.y);
      }
    }
    // the players never get hurt for nothing, and the stats add up
    assert.ok(g.stats.kills <= g.stats.ofKills && g.stats.items <= g.stats.ofItems);
  }
});

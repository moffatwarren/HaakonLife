// Sales Ski Trip's rules (js/ski.js), played by the computer with no browser: that the abominable
// snowman catches everybody in the end, however well they ski (so there's no top score), that
// sharper skiing scores more, that a crash costs you the multiplier, that tricks and doughnuts do what
// they say, and that a saved run carries on the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const box = { window: {} };
vm.createContext(box);
vm.runInContext(readFileSync(new URL('../../js/ski.js', import.meta.url), 'utf8'), box);
const S = box.window.SKI;

// one run to the end with the computer skiing: what it scored, how far it got and what happened
function run(skier, seed) {
  const g = S.create({ players: [Object.assign({ name: 'Bot', ai: true }, skier)], seed });
  const events = [];
  while (!g.over() && g.t < 60 * 60 * 20) {
    g.step([]);
    for (const e of g.events) events.push(Object.assign({ t: g.t, at: g.players[0].best }, e));
  }
  const p = g.players[0];
  return { g, p, score: g.score(p), m: p.best, events };
}
const average = (skier, n = 8) => {
  let score = 0;
  for (let seed = 1; seed <= n; seed++) score += run(skier, seed).score;
  return score / n;
};
// a run that's started, with player 0 put down just above whatever `pick` finds on the hill
function standAbove(seed, pick, gap = 1.5) {
  const g = S.create({ players: [{ name: 'You' }], seed });
  while (g.phase === 'ready') g.step([]);
  const p = g.players[0];
  // (walk the hill down a chunk at a time until there's one)
  for (let y = 30; y < 3000; y += 20) {
    Object.assign(p, { y, best: y, x: 0 });
    g.step([{}]);
    const o = g.near(-40, y, 40, y + 40).find(pick);
    if (!o) continue;
    Object.assign(p, { x: o.x, y: o.y - gap, best: o.y - gap, d: 0, v: S.TOP, safe: 0, crash: 0, air: 0, z: 0 });
    return { g, p, o };
  }
  throw new Error('nothing like that on the hill');
}

test('the rules load from the site\'s file', () => {
  assert.ok(S, 'js/ski.js');
  assert.equal(typeof S.VERSION, 'string');
  assert.ok(S.monSpeed(S.MON_FROM) < S.TOP, 'the abominable snowman starts out slower than you');
  assert.ok(S.monSpeed(20000) > S.TOP * S.TUCK, 'and ends up quicker than you can ever go');
});

test('the abominable snowman catches everybody in the end, even skiing as sharp as it gets, so nobody reaches a top score', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const { g, m, score, events } = run({ react: 1, look: 22 }, seed);
    assert.ok(g.over(), 'seed ' + seed + ': caught');
    assert.ok(g.t < 60 * 60 * 10, 'seed ' + seed + ': within ten minutes (' + Math.round(g.t / 60) + 's)');
    assert.ok(m > 2000, 'seed ' + seed + ': after a good long way (' + Math.round(m) + 'm)');
    assert.ok(score < 10000000 / 50, 'seed ' + seed + ': nowhere near the most the database takes (' + score + ')');
    assert.equal(events.filter((e) => e.e === 'caught').length, 1);
  }
});

test('nothing chases you for the first stretch', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const { events } = run({ react: 20, look: 5 }, seed);
    const roar = events.find((e) => e.e === 'roar');
    assert.ok(roar, 'seed ' + seed + ': it turned up');
    assert.ok(roar.at >= S.MON_FROM, 'seed ' + seed + ': not before ' + S.MON_FROM + 'm (' + Math.round(roar.at) + ')');
    assert.ok(events.find((e) => e.e === 'caught').t > roar.t);
  }
});

test('the sharper you ski, the more you score', () => {
  const sharp = average({ react: 2, look: 22 }), fair = average({ react: 10, look: 9 }), poor = average({ react: 16, look: 6 });
  assert.ok(sharp > fair && fair > poor, 'sharp ' + sharp + ', fair ' + fair + ', poor ' + poor);
  assert.ok(poor > 1000, 'even a poor skier gets somewhere (' + poor + ')');
});

test('a crash takes the multiplier back to x1, and every clean stretch puts it up one', () => {
  let crashes = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const g = S.create({ players: [{ name: 'Bot', ai: true, react: 16, look: 6 }], seed }), p = g.players[0];
    let lastMult = 1;
    while (!g.over()) {
      g.step([]);
      for (const e of g.events) {
        if (e.e === 'crash') { crashes++; assert.equal(p.mult, 1, 'back to x1'); assert.equal(p.clean, 0); }
        if (e.e === 'clean') assert.equal(e.mult, lastMult + 1, 'up one');
      }
      assert.ok(p.mult >= 1 && p.mult <= S.MULT_MAX);
      lastMult = p.mult;
    }
  }
  assert.ok(crashes > 0, 'there were crashes to check');
});

test('you run into trees, and hop over rocks', () => {
  const tree = standAbove(5, (o) => o.k === 'pine');
  let crashed = null;
  for (let i = 0; i < 30 && !crashed; i++) { tree.g.step([{}]); crashed = tree.g.events.find((e) => e.e === 'crash'); }
  assert.equal(crashed && crashed.what, 'pine', 'into the tree');
  assert.ok(tree.p.crash > 0 && tree.p.v === 0, 'and down in the snow');

  const rock = standAbove(5, (o) => o.k === 'rock', 1.4);
  rock.g.step([{ jump: true }]);
  let hit = false;
  for (let i = 0; i < 30; i++) { rock.g.step([{}]); hit = hit || rock.g.events.some((e) => e.e === 'crash'); }
  assert.ok(!hit, 'a hop clears a rock');
});

test('a ramp throws you up for tricks: land them and the multiplier goes up, land in one and it\'s a crash', () => {
  // two tricks, one straight after the other
  const a = standAbove(7, (o) => o.k === 'ramp');
  let landed = null, launched = false;
  for (let i = 0; i < 200 && !landed; i++) {
    a.g.step([{ jump: a.p.air > 0 && a.p.big && !a.p.trick && a.p.air - a.p.airT > S.TRICK + 1, down: !a.p.air }]);
    launched = launched || a.g.events.some((e) => e.e === 'launch');
    landed = a.g.events.find((e) => e.e === 'land' || e.e === 'crash');
  }
  assert.ok(launched, 'off the ramp');
  assert.equal(landed.e, 'land', 'landed: ' + JSON.stringify(landed));
  assert.equal(landed.n, 2, 'two tricks');
  assert.equal(a.p.mult, 3, 'x1 and two tricks');
  // a trick started too late to finish
  const b = standAbove(7, (o) => o.k === 'ramp');
  let end = null;
  for (let i = 0; i < 200 && !end; i++) {
    b.g.step([{ jump: b.p.air > 0 && b.p.big && b.p.air - b.p.airT === 5 }]);
    end = b.g.events.find((e) => e.e === 'land' || e.e === 'crash' || e.e === 'touch');
  }
  assert.equal(end.e, 'crash');
  assert.equal(end.what, 'wipeout');
});

test('a doughnut keeps the abominable snowman busy, and you can\'t throw one you haven\'t got', () => {
  const g = S.create({ players: [{ name: 'You' }], seed: 3 }), p = g.players[0];
  while (g.phase === 'ready') g.step([]);
  g.step([{ toss: true }]);
  assert.ok(g.events.some((e) => e.e === 'nodonut'));
  p.donuts = 1;
  g.step([{ toss: true }]);
  assert.ok(g.events.some((e) => e.e === 'notyet'), 'not before it\'s here');
  assert.equal(p.donuts, 1, 'so you keep it');
  Object.assign(p, { y: S.MON_FROM + 1, best: S.MON_FROM + 1, safe: 1e9 });
  g.step([{}]);
  assert.ok(p.yeti.on);
  g.step([{ toss: true }]);
  assert.equal(p.donuts, 0);
  const y = p.yeti.y;
  for (let i = 0; i < S.EAT - 2; i++) g.step([{}]);
  assert.ok(p.yeti.y <= y + 0.01 || p.y - p.yeti.y >= S.MAX_GAP - 0.01, 'it stays put while it eats');
});

test('the same seed is the same hill, and a saved run carries on just as it would have', () => {
  const a = S.create({ players: [{ name: 'A' }], seed: 42 }), b = S.create({ players: [{ name: 'B' }], seed: 42 });
  const look = (g) => JSON.stringify(g.near(-60, -30, 60, 80).map((o) => [o.k, o.x, o.y]));
  assert.equal(look(a), look(b));
  assert.notEqual(look(a), look(S.create({ players: [{ name: 'C' }], seed: 43 })));
  const g = S.create({ players: [{ name: 'Bot', ai: true, react: 6, look: 14 }], seed: 42 });
  for (let i = 0; i < 3000; i++) g.step([]);
  const saved = JSON.parse(JSON.stringify(g.save()));
  const h = S.create({ players: [{ name: 'Bot', ai: true, react: 6, look: 14 }], seed: 1 });
  h.load(saved);
  while (!g.over()) { g.step([]); h.step([]); }
  assert.ok(h.over());
  assert.deepEqual(h.save(), g.save());
});

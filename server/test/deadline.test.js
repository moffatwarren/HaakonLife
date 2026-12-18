// Deadline's rules (js/deadline.js), played by the computer with no browser: that every pattern of
// walls can be got through on every day (the sharpest player there is never gets caught), that the
// walls get quicker for ever so everybody else does in the end (there's no top score), that a wall
// beside you stops you and one in front of you catches you, and that a saved game carries on the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const box = { window: {} };
vm.createContext(box);
vm.runInContext(readFileSync(new URL('../../js/deadline.js', import.meta.url), 'utf8'), box);
const D = box.window.DEADLINE;

// one game with the computer playing, to the end or to max ticks: how long it lasted (seconds) and
// which patterns came
function run(player, seed, max = 60 * 600) {
  const g = D.create({ players: [Object.assign({ name: 'Bot', ai: true }, player)], seed });
  const seen = new Set();
  while (!g.over() && g.t < max) { g.step([]); seen.add(g.pattern); }
  return { g, p: g.players[0], s: g.score(g.players[0]) / 100, seen };
}
const average = (player, n = 8) => {
  let s = 0;
  for (let seed = 1; seed <= n; seed++) s += run(player, seed).s;
  return s / n;
};
// a game with nothing coming but the walls given
function bare(walls) {
  const g = D.create({ players: [{ name: 'You' }], seed: 1 });
  g.walls = walls.map((w, i) => Object.assign({ id: 1000 + i }, w));
  g.tail = 1e9; // (so no more come)
  return g;
}

test('the rules load from the site\'s file', () => {
  assert.ok(D, 'js/deadline.js');
  assert.equal(typeof D.VERSION, 'string');
  assert.equal(D.DAYS[0].name, 'MONDAY');
});

test('doing nothing, the first walls catch you in a few seconds', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const g = D.create({ players: [{ name: 'You' }], seed });
    while (!g.over()) g.step([{}]);
    const s = g.score(g.players[0]) / 100;
    assert.ok(s > 1 && s < 8, 'seed ' + seed + ': caught at ' + s + ' s');
  }
});

test('every pattern can be got through on every day: the sharpest player isn\'t caught in 2 minutes 30', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 6; seed++) {
    const r = run({ react: 1 }, seed, 60 * 150);
    r.seen.forEach((n) => seen.add(n));
    assert.equal(r.p.out, false, 'seed ' + seed + ': caught at ' + r.s + ' s, on ' + D.DAYS[r.g.day].name + ' (' + r.g.pattern + ')');
  }
  for (const name of Object.keys(D.PATTERNS)) assert.ok(seen.has(name), 'the ' + name + ' pattern never came');
});

test('everybody else is caught in the end, and the sharper you are, the longer you last', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const r = run({ react: 10, look: 180 }, seed);
    assert.equal(r.p.out, true, 'seed ' + seed + ': still going after 10 minutes');
  }
  const quick = average({ react: 12, look: 170 }), slow = average({ react: 24, look: 130 });
  assert.ok(quick > slow, 'quick ' + quick + ' s, slow ' + slow + ' s');
  assert.ok(slow > 10, 'a slow player is caught on Monday (' + slow + ' s)');
});

test('the days come round, and after the last the walls keep getting quicker', () => {
  const g = D.create({ players: [{ name: 'Bot', ai: true, react: 1 }], seed: 2 });
  const days = [];
  while (g.t < 60 * 125) { g.step([]); for (const e of g.events) if (e.e === 'day') days.push([e.n, g.t]); }
  assert.deepEqual(days.map(([n]) => n), [1, 2, 3, 4, 5, 6, 7]);
  days.forEach(([n, t]) => assert.equal(t, D.DAYS[n].at * 60));
  for (let i = 1; i < D.DAYS.length; i++) assert.ok(D.DAYS[i].v > D.DAYS[i - 1].v);
  const last = D.DAYS[D.DAYS.length - 1].at * 60;
  assert.ok(D.speedAt(last + 60 * 600) > D.speedAt(last + 60 * 60) + 0.5);
});

test('a wall on the next side stops you without catching you', () => {
  const g = bare([{ s: 1, r: D.R - 4, len: 200 }]);
  const p = g.players[0];
  assert.equal(D.sideOf(p.a), 0);
  const bumps = [];
  for (let i = 0; i < 30; i++) { g.step([{ turn: 1 }]); bumps.push(...g.events.filter((e) => e.e === 'bump')); }
  assert.equal(p.out, false);
  assert.equal(D.sideOf(p.a), 0, 'went through the wall');
  assert.ok(p.a > D.SIDE - 0.01, 'stopped short of the wall, at ' + p.a);
  assert.equal(bumps.length, 1, 'one bump for leaning on it');
  // and the other way is open
  for (let i = 0; i < 12; i++) g.step([{ turn: -1 }]);
  assert.equal(p.out, false);
});

test('a wall coming in on your side catches you', () => {
  const g = bare([{ s: 0, r: D.R + D.H + 1, len: 20 }]);
  let caught = false;
  for (let i = 0; i < 5 && !caught; i++) { g.step([{}]); caught = g.events.some((e) => e.e === 'caught'); }
  assert.ok(caught);
  assert.ok(g.over());
});

test('the same seed brings the same walls, and a saved game carries on the same', () => {
  const a = D.create({ players: [{ name: 'Bot', ai: true, react: 6 }], seed: 9 });
  const b = D.create({ players: [{ name: 'Bot', ai: true, react: 6 }], seed: 9 });
  for (let i = 0; i < 900; i++) { a.step([]); b.step([]); }
  assert.deepEqual(a.save(), b.save());
  const c = D.create({ players: [{ name: 'Bot', ai: true, react: 6 }], seed: 1 });
  c.load(JSON.parse(JSON.stringify(a.save())));
  for (let i = 0; i < 900; i++) { a.step([]); c.step([]); }
  assert.deepEqual(c.save(), a.save());
});

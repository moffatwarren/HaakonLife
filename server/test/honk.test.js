// Haakon Honk's rules (js/honk.js), and the live game's lobby and play, without a server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as honk from '../tables/honk.js';
import { seeded } from '../rooms.js';

const H = honk.load();
const { ST } = H;
const table = (seed = 1) => honk.create({ rng: seeded(seed) });
const until = (s, ok, max = 60000) => {
  for (let i = 0; i < max && !ok(s); i++) honk.tick(s);
  assert.ok(ok(s), 'it got there');
};
function begin(s) {
  for (const id of honk.seated(s)) honk.input(s, id, { go: true });
  until(s, (x) => x.ph === 'play');
}
// a game past the wave's name, with nobody doing anything
function game(players = [{ name: 'A' }], seed = 1) {
  const g = H.create({ seed, players });
  while (g.phase === 'ready') g.step([]);
  return g;
}
// a game with just the coworkers given (and no more coming), player 0 flying at x, y
function bare(foes, x = 10, y = 6, wave = 1) {
  const g = game();
  g.wave = wave;
  g.queue = []; g.foes = [];
  for (const f of foes) g.foes.push(Object.assign({ x: 10, y: 6, vx: 0, vy: 0, face: -1, gnd: -1, st: ST.FLY, t: 0, safe: 0, fl: 99, ia: 0, ib: 0, lo: 0, esc: 0, tier: 0, w: 1, tk: 999, gx: -1, gy: 6 }, f));
  Object.assign(g.players[0], { x, y, vx: 0, vy: 0, st: ST.FLY, safe: 0, gnd: -1 });
  return g;
}
const step = (g, inp = {}, n = 1) => { const ev = []; for (let i = 0; i < n; i++) { g.step([inp]); ev.push(...g.events); } return ev; };

test('the rules load from the site\'s files, and the server says which rules they are', () => {
  assert.ok(H, 'js/honk.js');
  assert.equal(honk.VERSION, H.VERSION, 'VERSION in server/tables/honk.js is js/honk.js\'s (node tools/check_games.mjs says what to set it to)');
});

test('everyone starts on the island, safe for a while, and stays put until they do something', () => {
  const g = game([{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }]);
  for (const p of g.players) {
    assert.equal(p.st, ST.SPAWN);
    assert.equal(p.gnd, 0, 'on the island');
    assert.ok(p.safe > 0);
  }
  const was = g.players.map((p) => p.x);
  step(g, {}, 100);
  assert.ok(g.players.every((p) => p.st === ST.SPAWN), 'still coming in');
  step(g, {}, 100);
  assert.ok(g.players.every((p, j) => p.st === ST.FLY && !p.safe && p.x === was[j] && p.y === H.LEDGES[0].y), 'nobody wanders off, but nobody stays safe for ever');
});

test('a flap lifts you, falling brings you down, and holding A keeps flapping', () => {
  const g = bare([], 10, 7);
  step(g, { a: true });
  assert.ok(g.players[0].vy < 0, 'a flap: going up');
  const y0 = g.players[0].y;
  step(g, {}, 60);
  assert.ok(g.players[0].y > y0, 'and then down again');
  const h = bare([], 10, 7);
  const flaps = step(h, { a: true }, 60).filter((e) => e.e === 'flap').length;
  assert.ok(flaps >= 4 && flaps <= 6, 'about every 13 ticks held (' + flaps + ')');
  const t = bare([], 10, 7);
  let n = 0;
  for (let i = 0; i < 60; i++) n += step(t, { a: i % 6 < 1 }).filter((e) => e.e === 'flap').length;
  assert.equal(n, 10, 'every press a flap');
});

test('steering, and off one side of the lake you\'re on at the other', () => {
  const g = bare([], 19.6, 4);
  for (let i = 0; i < 60; i++) step(g, { x: 1, a: i % 8 === 0 });
  const p = g.players[0];
  assert.equal(p.face, 1);
  assert.ok(p.x < 5, 'round to the left side: ' + p.x);
  for (let i = 0; i < 90; i++) step(g, { x: -1, a: i % 8 === 0 });
  assert.equal(p.face, -1);
});

test('you land on a ledge, run along it, and a ledge from below bounces you down', () => {
  const g = bare([], 10, 7.6);
  step(g, {}, 40);
  const p = g.players[0];
  assert.equal(p.gnd, 3, 'on the middle ledge');
  assert.equal(p.y, H.LEDGES[3].y);
  step(g, { x: 1 }, 30);
  assert.ok(p.vx > 3 && p.gnd === 3, 'running');
  const u = bare([], 10, 10.4);
  u.players[0].vy = -7;
  step(u, {}, 12);
  assert.ok(u.players[0].y - H.BH >= H.LEDGES[3].y + H.LEDGES[3].h - 0.01, 'kept under it');
  assert.ok(u.players[0].vy > 0, 'and sent back down');
});

test('in a bump the higher one knocks the other off; level, you bounce apart', () => {
  const g = bare([{ x: 10.3, y: 6.6 }], 10, 6);
  const ev = step(g);
  const u = ev.find((e) => e.e === 'unseat');
  assert.ok(u && u.o === g.foes[0] && u.by === g.players[0], 'you, higher, knock the gull off');
  assert.equal(g.players[0].score, H.TIERS[0].pts);
  assert.equal(g.foes[0].st, ST.FALL);
  const b = bare([{ x: 10.3, y: 5.4 }], 10, 6);
  step(b);
  assert.equal(b.players[0].st, ST.GONE, 'lower, you\'re the one knocked off');
  assert.equal(b.players[0].lives, H.LIVES - 1);
  const t = bare([{ x: 10.3, y: 6.05 }], 10, 6);
  const tv = step(t);
  assert.ok(tv.some((e) => e.e === 'clash'), 'level: a clash');
  assert.ok(t.players[0].vx < 0 && t.foes[0].vx > 0, 'and apart');
  assert.equal(t.players[0].st, ST.FLY);
});

test('a dazed coworker caught is worth more each time in a row; left alone they come back on a tougher bird', () => {
  const g = bare([{ x: 3, y: 5, st: ST.DAZED, gnd: 4 }, { x: 10, y: 8.25, st: ST.DAZED, gnd: 3 }, { x: 16, y: 5, st: ST.DAZED, gnd: 5, t: -10000 }], 3, 5);
  g.players[0].gnd = 4;
  let ev = step(g);
  assert.equal(ev.find((e) => e.e === 'tag').pts, H.TAG[0]);
  Object.assign(g.players[0], { x: 10, y: 8.25, gnd: 3 });
  ev = step(g);
  assert.equal(ev.find((e) => e.e === 'tag').pts, H.TAG[1], 'more for the second');
  assert.equal(g.players[0].tags, 2);
  // the one left alone
  const f = g.foes.find((x) => x.st === ST.DAZED);
  f.t = 10000;
  const w = step(g, {}, 3);
  assert.ok(w.some((e) => e.e === 'whistle'));
  const r = step(g, {}, 80);
  assert.ok(r.some((e) => e.e === 'remount'));
  assert.equal(f.st, ST.FLY);
  assert.equal(f.tier, 1, 'on a crow now');
});

test('the water takes a life; from the second wave the pike bites low flyers, and flapping gets you free', () => {
  const g = bare([{ x: 10, y: 2 }], 2, 14.4, 1);
  step(g, {}, 20);
  assert.equal(g.players[0].st, ST.GONE, 'in the water');
  const p1 = bare([{ x: 10, y: 2 }], 2, 13, 1);
  const quiet = step(p1, { a: false }, 30);
  assert.ok(!quiet.some((e) => e.e === 'pike'), 'no pike on the first wave');
  const p2 = bare([{ x: 10, y: 2 }], 2, 13.2, 2);
  p2.foes[0].x = 10;
  let ev = [];
  for (let i = 0; i < 80 && p2.players[0].st !== ST.PIKE; i++) { ev = ev.concat(step(p2)); p2.players[0].vy = 0; p2.players[0].y = 13.2; }
  assert.equal(p2.players[0].st, ST.PIKE, 'bitten');
  for (let i = 0; i < 20; i++) ev = ev.concat(step(p2, { a: i % 2 === 0 }));
  assert.ok(ev.some((e) => e.e === 'free'));
  assert.equal(p2.players[0].st, ST.FLY);
  const p3 = bare([{ x: 10, y: 2 }], 2, 13.2, 2);
  Object.assign(p3.players[0], { st: ST.PIKE, t: 0, esc: 0 });
  const gone = step(p3, {}, 100);
  assert.ok(gone.some((e) => e.e === 'eaten'), 'too slow: under');
  assert.equal(p3.players[0].lives, H.LIVES - 1);
});

test('the angry swan comes for a slow wave: head on, level with it, you drive it off; otherwise it knocks you off', () => {
  const g = bare([{ x: 2, y: 2, st: ST.DAZED, gnd: 4, t: -1e6 }], 10, 6);
  g.clock = 45 * 60 - 1;
  const ev = step(g, {}, 2);
  assert.ok(ev.some((e) => e.e === 'swan') && g.swan, 'it comes');
  Object.assign(g.swan, { x: 11, y: 6, face: -1 });
  Object.assign(g.players[0], { x: 10.3, y: 6, face: 1, vy: 0 });
  const hit = step(g);
  assert.ok(hit.some((e) => e.e === 'swanoff'), 'driven off');
  assert.equal(g.swan, null);
  assert.ok(g.players[0].score >= H.SWAN_PTS);
  const b = bare([{ x: 2, y: 2, st: ST.DAZED, gnd: 4, t: -1e6 }], 10, 6);
  b.clock = 45 * 60 - 1; step(b, {}, 2);
  Object.assign(b.swan, { x: 10.6, y: 6.2, face: -1 });
  Object.assign(b.players[0], { x: 10.3, y: 6, face: -1 });
  step(b);
  assert.equal(b.players[0].st, ST.GONE, 'from behind: knocked off');
});

test('a survival wave pays everyone who didn\'t lose a goose in it, and every 20,000 points is another goose', () => {
  const g = bare([], 10, 6, 3);
  g.players.push(Object.assign({}, g.players[0], { i: 1, x: 3, y: 3, lost: 1, score: 0 })); // (well away from you)
  const ev = step(g, {}, 2);
  const c = ev.find((e) => e.e === 'clear');
  assert.ok(c && c.survival);
  assert.equal(g.players[0].score, H.SURVIVE);
  assert.equal(g.players[1].score, 0);
  const x = bare([{ x: 10.3, y: 6.6, tier: 2 }], 10, 6);
  x.players[0].score = H.EXTRA - 1000;
  const lv = step(x);
  assert.ok(lv.some((e) => e.e === 'life'));
  assert.equal(x.players[0].lives, H.LIVES + 1);
});

test('a game saved and loaded into another carries on exactly the same', () => {
  const players = [{ name: 'A', ai: true, skill: 0.8 }, { name: 'B', ai: true, skill: 0.4 }];
  const a = H.create({ seed: 5, players }), b = H.create({ seed: 99, players });
  for (let i = 0; i < 1500; i++) a.step([]);
  b.load(JSON.parse(JSON.stringify(a.save())));
  for (let i = 0; i < 1500; i++) { a.step([]); b.step([]); }
  assert.equal(JSON.stringify(b.save()), JSON.stringify(a.save()));
});

test('the computer plays: a good player clears waves, nobody lasts for ever, and doing nothing loses every goose', () => {
  let waves = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const g = H.create({ seed, players: [{ name: 'A', ai: true, skill: 0.9 }] });
    while (!g.over() && g.wave < 40) g.step([]);
    assert.ok(g.over(), 'the game ends');
    waves += g.wave;
  }
  assert.ok(waves / 6 >= 2.5, 'a good player gets a few waves in (' + waves / 6 + ')');
  const idle = H.create({ seed: 3, players: [{ name: 'idle' }] });
  let n = 0;
  while (!idle.over() && n < 60 * 60 * 5) { idle.step([{ a: n % 400 < 2 }]); n++; }
  assert.ok(idle.over(), 'out of geese');
});

test('however it\'s played, everyone stays on the screen and out of the ledges', () => {
  for (let seed = 1; seed <= 4; seed++) {
    let r = seed * 7;
    const rand = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    const g = H.create({ seed, players: [{ name: 'A' }, { name: 'B' }] });
    for (let i = 0; i < 6000 && !g.over(); i++) {
      g.step([0, 1].map(() => ({ x: Math.floor(rand() * 3) - 1, a: rand() < 0.3, b: rand() < 0.02 })));
      for (const o of g.players.concat(g.foes)) {
        if (o.st === ST.GONE || o.st === ST.OUT) continue;
        assert.ok(Number.isFinite(o.x) && Number.isFinite(o.y) && o.x >= 0 && o.x < H.W && o.y <= H.H + 1, 'on the screen');
        for (const L of H.LEDGES.slice(1)) {
          const inside = [o.x, o.x - H.W, o.x + H.W].some((x) => x > L.x0 + 0.3 && x < L.x1 - 0.3) && o.y > L.y + 0.15 && o.y - H.BH < L.y + L.h - 0.15;
          assert.ok(!inside, 'inside a ledge at ' + o.x.toFixed(2) + ', ' + o.y.toFixed(2));
        }
      }
    }
  }
});

test('up to four sit down and the fifth is told it\'s full', () => {
  const s = table();
  for (const id of ['a', 'b', 'c', 'd']) assert.equal(honk.sit(s, id, id), true);
  assert.equal(honk.sit(s, 'e', 'e'), 'full');
  assert.equal(honk.sit(s, 'a', 'a'), true, 'sitting again where you already are is fine');
  for (const d of [null, 'go', { go: 'yes' }, { q: 1, i: [[1, 1, 1]] }]) honk.input(s, 'a', d);
  assert.equal(s.slots[0].r, false);
  honk.stand(s, 'a');
  assert.equal(honk.brief(s).open, 1);
});

test('nobody plays alone: two who\'ve pressed start go after a few seconds, four straight away', () => {
  const s = table();
  honk.sit(s, 'a', 'Ann');
  honk.input(s, 'a', { go: true });
  for (let i = 0; i < 400; i++) honk.tick(s);
  assert.equal(s.ph, 'lobby', 'one on their own waits');
  honk.sit(s, 'b', 'Bob');
  honk.input(s, 'b', { go: true });
  honk.tick(s);
  assert.ok(honk.view(s, 'a').cd > 0, 'a few seconds for anyone else');
  begin(s);
  assert.equal(s.g.players.length, 2);
  assert.ok(s.g.players.every((p) => !p.ai));
  assert.equal(honk.sit(s, 'c', 'Cat'), 'busy', 'nobody joins a game that\'s on');
  const t = table();
  for (const id of ['a', 'b', 'c', 'd']) { honk.sit(t, id, id); honk.input(t, id, { go: true }); }
  honk.tick(t);
  assert.equal(t.ph, 'play', 'with all four, straight away');
});

test('in a game: what you did a tick at a time, and a view with the whole game for a browser to run ahead with', () => {
  const s = table();
  honk.sit(s, 'a', 'Ann'); honk.sit(s, 'b', 'Bob');
  begin(s);
  honk.input(s, 'a', { q: 1, i: [[1, 1, 0], [1, 1, 0], ['x', null, 0], [7, 1, 1]] });
  honk.input(s, 'a', { q: 'x', i: [[1, 1, 1]] });
  honk.input(s, 'a', { q: 1, i: 'x' });
  honk.tick(s);
  const v = honk.view(s, 'a');
  assert.equal(v.ph, 'play');
  assert.equal(v.at, 0);
  assert.equal(v.hv, H.VERSION);
  assert.equal(v.aq, 2, 'two ticks of it taken, one a game tick');
  assert.deepEqual(s.hold[0].Q.map((e) => e.x), [0, 0], 'anything that isn\'t -1, 0 or 1 is nothing');
  const h = H.create({ players: v.who.map((w) => ({ name: w.n })) });
  h.load(v.sv);
  h.players.forEach((p, j) => assert.ok(Math.abs(p.x - s.g.players[j].x) < 0.01 && Math.abs(p.y - s.g.players[j].y) < 0.01));
  assert.equal(h.foes.length, s.g.foes.length);
  assert.equal(honk.view(s, 'nobody').at, -1);
  assert.equal(honk.brief(s).open, 0, 'nobody can join it');
});

test('leaving partway: you\'re out, and with nobody left it\'s back to the lobby', () => {
  const s = table();
  for (const id of ['a', 'b', 'c']) honk.sit(s, id, id);
  begin(s);
  honk.stand(s, 'b');
  assert.equal(s.g.players[1].st, ST.OUT);
  assert.equal(honk.view(s, 'a').who[1].id, null);
  honk.away(s, 'a', true);
  assert.deepEqual([s.hold[0].a, s.hold[0].x], [false, 0], 'a dropped connection lets go of everything');
  honk.stand(s, 'a'); honk.stand(s, 'c');
  assert.equal(s.ph, 'lobby');
  assert.equal(honk.sit(s, 'd', 'Dan'), true, 'open for the next');
});

test('a game to the end: the results, most points first, then the lobby again', () => {
  const s = table(3);
  honk.sit(s, 'a', 'Ann'); honk.sit(s, 'b', 'Bob');
  begin(s);
  // (nobody does anything, so the coworkers get everybody in the end)
  until(s, (x) => x.ph === 'over', 60 * 60 * 30);
  assert.equal(s.last.length, 2);
  assert.ok(s.last[0].score >= s.last[1].score);
  until(s, (x) => x.ph === 'lobby');
  assert.deepEqual(s.slots.filter(Boolean).map((q) => q.r), [false, false], 'back in the lobby, not ready yet');
});

// Haakon Pinball's rules (js/pinball.js), played with no browser: that a game always ends, that in a
// lot of play the ball never gets through a wall or goes wrong, that a saved game carries on the same,
// and that what's on the table does what it should: the skill shot, the duct ramp, the loop, the work
// order hole and the jobs it gives, promotions, RUSH ORDER and OVERTIME, the WARRANTY and the TILT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const box = { window: {} };
vm.createContext(box);
vm.runInContext(readFileSync(new URL('../../js/pinball.js', import.meta.url), 'utf8'), box);
const P = box.window.PINBALL, T = P.TABLE;

// pull the plunger back for `pull` ticks and let go, then wait for the ball to be in play
function plunge(g, pull = 24) {
  for (let i = 0; i < pull; i++) g.step({ plunge: true });
  for (let i = 0; i < 240 && g.phase === 'plunge'; i++) g.step({});
}
// the one ball on the table now at x, y, going vx, vy
function put(g, x, y, vx, vy) {
  g.balls = [{ id: 90 + g.t, x, y, vx, vy, on: 'field', s: 0, sv: 0, still: 0 }];
  g.phase = 'play';
}
// a game with its first ball in play, then just a ball at x, y going vx, vy
function shot(x, y, vx, vy) {
  const g = P.create({ seed: 5 });
  plunge(g);
  put(g, x, y, vx, vy);
  return g;
}
// n ticks with the same keys held (none, if not said), and everything that happened in them
function run(g, n, input = {}) {
  const seen = [];
  for (let i = 0; i < n; i++) { g.step(input); seen.push(...g.events); }
  return seen;
}
const has = (seen, e) => seen.some((x) => x.e === e);
// ticks for n ticks of the ball moving at the table's own speed (everything moves at P.SPEED of it)
const moving = (n) => Math.round(n / P.SPEED);
// shots that make it: up the duct ramp, and up either orbit and round the top
const RAMP = [242, 272, 0, -1300], LOOP_LEFT = [24, 262, 0, -1500], LOOP_RIGHT = [290, 250, 0, -1500];
const DRAIN = [157, 470, 0, 400];
// where the middle of a ball on the table can be: inside the walls by its radius (with a little to spare)
const inside = (b) => (b.y >= T.arc.y ? b.x > 8 + P.R - 2 && b.x < 328 - P.R + 2 : Math.hypot(b.x - T.arc.x, b.y - T.arc.y) < T.arc.r - P.R + 2);

// A player who flips when a ball comes down over a flipper (but not every time) and holds it up a
// moment, rests between flips, and plunges a different amount every ball.
function bot(seed) {
  const g = P.create({ seed });
  let r = ((seed * 7919) % 1000) / 1000, pull = 0;
  const rnd = () => (r = ((r * 9301 + 49297) % 233280) / 233280);
  const hold = [0, 0], rest = [0, 0];
  g.play = () => {
    const input = { left: false, right: false, plunge: false };
    if (g.phase === 'plunge') {
      if (!pull) pull = Math.round(P.PULL * (0.3 + rnd() * 0.7));
      if (pull > 1) { input.plunge = true; pull--; } else pull = 0;
    }
    T.flippers.forEach((f, side) => {
      const near = g.balls.some((b) => b.on === 'field' && b.y > 395 && b.y < 450 && Math.abs(b.x - (f.x + (side ? -30 : 30))) < 30 && b.vy > -50);
      if (rest[side]) rest[side]--;
      else if (near && !hold[side] && rnd() < 0.5) hold[side] = 10 + Math.floor(rnd() * 8);
      if (hold[side]) { if (!--hold[side]) rest[side] = 25; input[side ? 'right' : 'left'] = true; }
    });
    g.step(input);
  };
  return g;
}

test('the rules load from the site\'s file', () => {
  assert.ok(P, 'js/pinball.js');
  assert.equal(typeof P.VERSION, 'string');
  assert.equal(P.BALLS, 3);
  assert.equal(P.RANKS.length, 10);
  assert.equal(P.RANKS[0], 'CO-OP STUDENT');
  assert.equal(P.RANKS[9], 'PRESIDENT');
  for (const j of P.JOBS) assert.equal(j.need.length, 4, j.id + ': how much there is to do, for each round of jobs');
  assert.equal(T.flippers.length, 2);
  assert.equal(T.bumpers.length, 3);
  assert.equal(T.targets.length, 4);
});

test('three balls and the game\'s over, even if you never touch the flippers', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const g = P.create({ seed });
    while (!g.over() && g.t < 60 * 60 * 10) { if (g.phase === 'plunge') plunge(g); else g.step({}); }
    assert.ok(g.over(), 'seed ' + seed + ': over');
    assert.equal(g.ball, P.BALLS);
    assert.ok(Number.isFinite(g.score) && g.score >= 0);
  }
});

test('in a lot of play the ball never gets through a wall or goes wrong, and every game ends', () => {
  const all = { jobs: 0, ramps: 0, loops: 0, fans: 0, targets: 0, spins: 0, lanes: 0 };
  for (let seed = 1; seed <= 8; seed++) {
    const g = bot(seed);
    while (!g.over() && g.t < 60 * 60 * 30) {
      g.play();
      for (const b of g.balls) {
        assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.vx) && Number.isFinite(b.vy), 'seed ' + seed + ' tick ' + g.t + ': a number');
        if (b.on === 'field' && b.y < T.h) assert.ok(inside(b), 'seed ' + seed + ' tick ' + g.t + ': in the table at ' + b.x.toFixed(1) + ', ' + b.y.toFixed(1));
      }
    }
    // (a ball stuck for good would keep the game going for ever)
    assert.ok(g.over(), 'seed ' + seed + ': over in half an hour');
    assert.ok(g.score > 0);
    for (const k in all) all[k] += g.stats[k];
  }
  // and someone playing like that does everything on the table now and then
  for (const k in all) assert.ok(all[k] > 0, k + ': ' + all[k]);
});

test('a saved game carries on just the same', () => {
  const g = bot(4);
  for (let i = 0; i < 1500; i++) g.play();
  const g2 = P.create({ seed: 999 });
  g2.load(JSON.parse(JSON.stringify(g.save())));
  for (let i = 0; i < 1500; i++) {
    const t = g.t, input = { left: t % 70 < 12, right: t % 90 < 12, plunge: t % 80 < 30, nudge: t % 400 === 0 };
    g.step(input); g2.step(input);
    assert.deepEqual(g2.events, g.events, 'tick ' + t);
  }
  assert.deepEqual(g2.save(), g.save());
});

test('the skill shot: a short pull drops the ball into the lanes at the top', () => {
  const g = P.create({ seed: 11 });
  plunge(g, 22);
  const seen = run(g, moving(240));
  assert.ok(has(seen, 'skill'), 'a skill shot');
  assert.ok(g.score >= 25000);
});

test('the duct ramp takes a ball up and round and down into the right inlane, and a weak shot rolls back', () => {
  let g = shot(...RAMP);
  let seen = run(g, moving(300));
  assert.ok(has(seen, 'rampIn') && has(seen, 'ramp'), 'up and over');
  assert.ok(has(seen, 'inlane'));
  assert.equal(g.stats.ramps, 1);
  g = shot(242, 272, 0, -600);
  seen = run(g, moving(300));
  assert.ok(has(seen, 'rampIn') && has(seen, 'rampBack') && !has(seen, 'ramp'), 'back down');
});

test('the loop: up either orbit, round the top and down the other', () => {
  for (const s of [LOOP_LEFT, LOOP_RIGHT]) {
    const g = shot(...s), seen = run(g, moving(300));
    assert.ok(has(seen, 'loop'), 'from x ' + s[0]);
    assert.equal(g.stats.loops, 1);
  }
});

// Into the work order hole for a job, flicking the flippers until it's the one asked for, and
// waiting for the hole to let go of the ball.
function takeJob(g, id) {
  put(g, 76, 190, 0, 50);
  for (let i = 0; i < moving(60) && !g.pick; i++) g.step({});
  assert.ok(g.pick, 'the hole holds the ball while you pick');
  for (let i = 0; i < 12 && P.JOBS[g.offer].id !== id; i++) { g.step({ right: true }); g.step({}); }
  assert.equal(P.JOBS[g.offer].id, id, 'the flippers flick through the jobs');
  for (let i = 0; i < 400 && !g.job; i++) g.step({});
  assert.equal(g.job && g.job.id, id);
}

test('the work order hole gives you a job, the flippers pick which, and too slow and it\'s gone', () => {
  const g = shot(76, 190, 0, 50);
  for (let i = 0; i < moving(60) && !g.pick; i++) g.step({});
  assert.ok(g.pick && !g.job);
  const first = g.offer;
  g.step({ right: true }); g.step({});
  assert.notEqual(g.offer, first);
  g.step({ left: true }); g.step({});
  assert.equal(g.offer, first);
  for (let i = 0; i < 400 && !g.job; i++) g.step({});
  assert.equal(g.job.id, P.JOBS[first].id);
  assert.equal(g.job.need, P.JOBS[first].need[0]);
  g.job.t = 3; // (as if its minute had nearly gone)
  const seen = run(g, 5);
  assert.ok(has(seen, 'jobFail'));
  assert.equal(g.job, null);
  assert.equal(g.rank, 0);
});

test('jobs done in time are promotions, the second lights OVERTIME and the third is a RUSH ORDER', () => {
  const g = P.create({ seed: 5 });
  plunge(g);
  // SUPPLY LOOP: one loop
  takeJob(g, 'loop');
  let before = g.score;
  put(g, ...LOOP_LEFT);
  let seen = run(g, moving(300));
  assert.ok(has(seen, 'jobDone') && has(seen, 'rank'));
  assert.equal(g.rank, 1);
  assert.ok(g.score - before >= 50000 + 20000, 'the job and the loop');
  // RUN THE DUCT: up the ramp twice, which lights OVERTIME on the loop
  takeJob(g, 'duct');
  put(g, ...RAMP); run(g, moving(300));
  assert.equal(g.rank, 1);
  put(g, ...RAMP); seen = run(g, moving(300));
  assert.equal(g.rank, 2);
  assert.ok(has(seen, 'extraLit') && g.extraLit);
  put(g, ...LOOP_RIGHT); seen = run(g, moving(120)); // (round the loop, and not yet down the drain and on to the extra ball)
  assert.ok(has(seen, 'extra'));
  assert.equal(g.extra, 1);
  // SHIP IT: the duct, the loop and the work order, in that order, makes it a RUSH ORDER
  takeJob(g, 'ship');
  put(g, ...LOOP_LEFT); run(g, moving(300));
  assert.equal(g.job.have, 0, 'the loop before the duct doesn\'t count');
  put(g, ...RAMP); run(g, moving(300));
  put(g, ...LOOP_LEFT); run(g, moving(300));
  assert.equal(g.job.have, 2);
  put(g, 76, 190, 0, 50);
  seen = run(g, moving(60));
  assert.ok(has(seen, 'multiball'), 'RUSH ORDER');
  assert.equal(g.rank, 3);
  assert.ok(g.mb && g.jackpot === 100000);
  seen = seen.concat(run(g, moving(100))); // (the first may go before the hole's even let go, and any later is a WARRANTY's)
  assert.equal(seen.filter((e) => e.e === 'plunge').length, 2, 'two more balls, sent up the lane');
  assert.ok(g.balls.length >= 2);
  // the jackpot's on the duct
  before = g.score;
  g.balls.push({ id: 500, x: RAMP[0], y: RAMP[1], vx: 0, vy: RAMP[3], on: 'field', s: 0, sv: 0, still: 0 });
  seen = run(g, moving(300));
  assert.ok(has(seen, 'jackpot'));
  assert.ok(g.score - before >= 100000);
});

test('the WARRANTY gives back the first ball that drains in its first ten seconds, and only that one', () => {
  const g = P.create({ seed: 2 });
  plunge(g);
  assert.ok(g.warranty > 0);
  g.balls[0] = Object.assign(g.balls[0], { x: DRAIN[0], y: DRAIN[1], vx: DRAIN[2], vy: DRAIN[3] });
  let seen = run(g, moving(30));
  assert.ok(has(seen, 'save'));
  assert.equal(g.ball, 1);
  assert.equal(g.phase, 'plunge');
  plunge(g);
  assert.equal(g.warranty, 0, 'once a ball');
  g.balls[0] = Object.assign(g.balls[0], { x: DRAIN[0], y: DRAIN[1], vx: DRAIN[2], vy: DRAIN[3] });
  seen = run(g, moving(30));
  assert.ok(has(seen, 'drain') && has(seen, 'bonus'));
  run(g, moving(200));
  assert.equal(g.ball, 2);
});

test('three shoves close together and it\'s TILT: the flippers go dead and nothing scores', () => {
  const g = P.create({ seed: 3 });
  plunge(g);
  let seen = run(g, 1, { nudge: true }).concat(run(g, 1)).concat(run(g, 1, { nudge: true }));
  assert.ok(has(seen, 'danger') && !g.tilted);
  seen = run(g, 1, { nudge: true });
  assert.ok(has(seen, 'tilt') && g.tilted);
  const f = T.flippers[0];
  run(g, 20, { left: true });
  assert.equal(g.flippers[0].a, f.rest, 'the flipper stays down');
  const score = g.score;
  put(g, T.bumpers[0].x, T.bumpers[0].y - 30, 0, 300);
  run(g, moving(60));
  assert.equal(g.score, score, 'the fans don\'t score');
  put(g, ...DRAIN);
  seen = run(g, moving(30));
  const bonus = seen.find((e) => e.e === 'bonus');
  assert.ok(bonus && bonus.pts === 0, 'and the ball\'s bonus is lost');
});

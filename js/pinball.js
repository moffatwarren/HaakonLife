// Haakon Pinball: the pinball machine in the lunch room. This is the table and its rules: the walls,
// the flippers and everything the ball hits, the jobs that get you promoted, and the score. Nothing
// in here draws or reads keys (PinballGame in js/game.js does that), so server/test/pinball.test.js
// plays it with no browser, and it could run on the game server one day.
//
//   const g = PINBALL.create({ seed })
//   g.step(input)    // one tick (a 60th of a second). input: { left, right, plunge }, true while
//                    // each is held down (the two flippers and the plunger), and nudge, true on the
//                    // tick it was pressed (a shove of the table)
//   g.over()         // whether the game's over (the last ball gone)
//   g.save()         // everything the game is, as plain arrays and numbers (for JSON), and
//   g.load(saved)    // back again
//   g.balls          // the balls on the table: x, y, and `on` ('lane' in the shooter lane, 'field',
//                    // 'ramp' up the duct, at s along it, or 'hole' in the work order hole)
//   g.flippers       // each one's angle (a, in radians) and how fast it's turning (w)
//   g.score, g.ball (which of your BALLS this is), g.extra (balls to come back), g.rank, g.job,
//   g.phase ('plunge', 'play', 'bonus' or 'over'), g.msg (what the display says just now),
//   g.warranty (ticks of ball save left), g.events (what happened this tick, for the sounds and lights)
//
// How it plays: hold the plunger (Down) and let go to send the ball up the shooter lane, round the top
// of the table and down into it. The flippers keep it up, and there's a career at Haakon to make: sink
// the ball in the WORK ORDER hole to pick a job (the flippers flick through them while it's held
// there), then do what the job says before the time runs out, and you're promoted. Ten ranks, from
// CO-OP STUDENT to PRESIDENT. Every third job is a RUSH ORDER, three balls at once with a jackpot on the
// duct, and the second and fifth light OVERTIME (an extra ball) on the loop.
//
// The rest is what's on most tables: three FAN bumpers, the A-I-R lanes over them (all three put the
// bonus up a times, and the flippers move which are lit), four FILTER drop targets (all four light the
// BACKDRAFT kickback in the left outlane), the DAMPER spinner in the left orbit, the DUCT ramp on the
// right, and a loop round the top from either orbit. A skill shot for plunging into a lane (three
// times as much for the flashing one), a WARRANTY (ball save) for the first ten seconds of every ball,
// and a TILT if you shove too much.
//
// Everything is in the screen's real pixels (the table is TABLE.w x TABLE.h), with time in ticks for
// the rules and seconds for the movement (speeds in pixels a second). The movement's seconds are the
// table's own: SPEED says how much of one goes by in a real second.
//
//   PINBALL.TABLE    // the table: every wall, post, bumper and lane, for drawing it
//   PINBALL.RANKS    // the ten ranks, from the bottom
//   PINBALL.JOBS     // the jobs: what each one is, and how much of it there is to do
//   PINBALL.VERSION  // a fingerprint of this file
window.PINBALL = (function engine() {
  const BALLS = 3; // balls in a game
  const R = 7; // a ball's radius
  const SUB = 10; // steps of movement a tick at full speed, so nothing quick goes through anything thin
  const DT = 1 / 60 / SUB; // how long a step is, in the table's own seconds
  // how fast it all moves: at 1 the ball fell to the flippers in under a second, which was hard to
  // follow. Less takes fewer steps a tick (at 0.75, 7 and 8 in turn), each the same as ever, so every
  // shot still goes just where it did, only slower
  const SPEED = 0.75;
  const MOVING = (n) => Math.round(n / SPEED); // ticks for something the ball has to get to, at that speed
  const G = 900; // how fast the ball rolls down the table (pixels a second, a second)
  const RAMP_G = 1.7; // and up the duct ramp, which is steeper
  const MAXV = 2700; // the fastest a ball goes
  const ROLL = 0.05; // speed lost rolling, a share of it a second
  const W_UP = 38, W_DOWN = 18, W_ACC = 2200; // flippers' top speed going up and back down (radians a second), and how quick they get there
  const E_FLIP = 0.3, E_WALL = 0.45, E_RUBBER = 0.72; // how bouncy each is
  const BUMP_KICK = 900, SLING_KICK = 720, KICKBACK = 1250; // what the bumpers, slingshots and kickback give it
  const PULL = 66; // ticks to pull the plunger all the way back
  // the ball's speed off the plunger, barely pulled and pulled all the way: about a third of the way
  // back drops it into the A-I-R lanes (the skill shot), and much more sends it right round the top
  const LAUNCH = [780, 1250];
  const SAVE = 600; // ticks of WARRANTY (ball save) at the start of every ball, and of a RUSH ORDER
  const HOLD = 45; // ticks the work order hole holds the ball, when you're not picking a job
  const PICK = 240, PICK_AGAIN = 150; // ticks to pick a job (and at least that many left after a change)
  const BANK_BACK = 360; // ticks before the filters pop back up, once all four are down (the way to the fans is open till then)
  const JOB_T = [3600, 4200, 4800, 5400]; // ticks to do a job, by tier (see tier)
  const BONUS_T = 150; // ticks of counting up the bonus between balls
  const STILL = 240; // ticks a ball can sit still before the table gives it a nudge
  // the tilt: a shove puts the meter up 1, and it goes back down by 1 every 8 seconds, so two shoves
  // close together are a warning and three within about four seconds tilt it
  const TILT_AT = 2.5, TILT_WARN = 1.5, TILT_EASE = 1 / 480;

  // ---------- the table ----------
  // The playfield runs from x 8 to 306, the middle at X0, with the shooter lane down the right
  // (306 to 328) and an arc over the top of everything. M mirrors a left-hand x to the right.
  const TABLE = (function table() {
    const t = { w: 336, h: 480, x0: 157, r: R, walls: [], posts: [], bumpers: [], slings: [], targets: [] };
    const M = (x) => 314 - x;
    const seg = (ax, ay, bx, by, o) => t.walls.push(Object.assign({ ax, ay, bx, by, r: 0, e: E_WALL, kind: 'guide' }, o));
    const line = (pts, o) => { for (let i = 1; i < pts.length; i++) seg(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], o); };
    const post = (x, y, r, o) => t.posts.push(Object.assign({ x, y, r, e: E_RUBBER }, o));
    // the outside: the arc over the top, the walls down both sides
    t.arc = { x: 168, y: 168, r: 160 };
    const arc = [];
    for (let i = 0; i <= 48; i++) { const a = Math.PI + Math.PI * i / 48; arc.push([t.arc.x + Math.cos(a) * t.arc.r, t.arc.y + Math.sin(a) * t.arc.r]); }
    line(arc, { kind: 'rail' });
    seg(8, 168, 8, 500, { kind: 'rail' });
    seg(328, 168, 328, 500, { kind: 'rail' });
    // the shooter lane: its inner wall, the plunger at the bottom and the one-way gate at the top
    // (the ball goes up through it, and one coming back down rolls off it to the left)
    t.lane = { x1: 306, x2: 328, y: 461, top: 150 };
    seg(306, 500, 306, 150, { kind: 'guide', r: 1 });
    t.gate = { ax: 306, ay: 150, bx: 328, by: 138 };
    seg(306, 150, 328, 138, { kind: 'gate', one: [-0.479, -0.878] });
    // the two orbits up the sides, each with a lane guide, and a bend at the bottom that sends a ball
    // coming down one into the inlane, rather than straight on into the outlane under it
    t.orbits = [];
    for (const side of [0, 1]) {
      const X = side ? M : (x) => x;
      t.orbits.push({ x1: side ? 274 : 8, x2: side ? 306 : 40, y: 232 });
      seg(X(40), 186, X(40), 268, { r: 3 });
      line([[X(8), 262], [X(12), 282], [X(18), 300], [X(25), 318]], { kind: 'bend', r: 1 });
    }
    // the inlanes and outlanes, the slingshots over the flippers, and the flippers
    t.inlanes = [{ x1: 28, x2: 62, y: 356 }, { x1: M(62), x2: M(28), y: 356 }];
    t.outlanes = [{ x1: 8, x2: 28, y: 380 }, { x1: M(28), x2: 306, y: 380 }];
    t.kickback = { x1: 8, x2: 28, y: 440 };
    t.flippers = [];
    for (const side of [0, 1]) {
      const X = side ? M : (x) => x;
      // (the inlane's guide runs into the flipper's round end so it just touches it, with the guide's
      // edge running on into the flipper's, so a ball rolls on down and never sits in a notch there)
      const sx = X(28), sy = 384, px = X(99), py = 430, gr = 2, d = Math.hypot(px - sx, py - sy);
      const a = Math.atan2(py - sy, px - sx) + (side ? 1 : -1) * Math.asin((9 - gr) / d), k = Math.sqrt(d * d - (9 - gr) * (9 - gr));
      post(X(28), 346, 4);
      line([[sx, 346], [sx, sy], [sx + Math.cos(a) * k, sy + Math.sin(a) * k]], { r: gr });
      const A = [X(62), 332], B = [X(62), 372], C = [X(88), 390];
      const dx = C[0] - A[0], dy = C[1] - A[1], L = Math.hypot(dx, dy);
      t.slings.push({ a: A, b: B, c: C, side, n: side ? [-dy / L, dx / L] : [dy / L, -dx / L] }); // (n: out of its face)
      seg(A[0], A[1], B[0], B[1], { r: 3, e: E_RUBBER, kind: 'rubber' });
      seg(B[0], B[1], C[0], C[1], { r: 3, e: E_RUBBER, kind: 'rubber' });
      seg(A[0], A[1], C[0], C[1], { r: 3, e: E_RUBBER, kind: 'sling', sling: side });
      const rest = 0.489, up = -0.454;
      t.flippers.push({ x: X(99), y: 430, len: 50, r1: 9, r2: 5, rest: side ? Math.PI - rest : rest, up: side ? Math.PI - up : up, side });
    }
    // the A-I-R lanes at the top, and the three FAN bumpers under them
    t.lanes = [];
    for (const x of [109, 141, 173, 205]) { seg(x, 54, x, 84, { r: 3 }); }
    for (let i = 0; i < 3; i++) t.lanes.push({ x1: 109 + i * 32, x2: 141 + i * 32, y: 74 });
    for (const [x, y] of [[125, 128], [189, 128], [157, 170]]) t.bumpers.push({ x, y, r: 16 });
    // the four FILTER drop targets across the middle
    for (let i = 0; i < 4; i++) {
      const x = t.x0 - 36 + i * 24;
      t.targets.push({ ax: x - 9, ay: 250, bx: x + 9, by: 250, r: 2, e: E_WALL, x, y: 250 });
    }
    // the WORK ORDER hole, and which way it kicks the ball back out
    t.hole = { x: 76, y: 200, r: 8, out: [0.34, 0.94] };
    // the DAMPER spinner, across the left orbit
    t.spinner = { x1: 8, x2: 40, y: 232 };
    // the DUCT ramp: a box on the playfield with its mouth at the bottom, and the way the ball goes once
    // it's in, up and round and back down the right orbit into the right inlane
    t.ramp = { x1: 228, x2: 256, top: 228, mouth: 258 };
    seg(228, 262, 228, 228, { r: 3, kind: 'ramp' });
    seg(256, 262, 256, 228, { r: 3, kind: 'ramp' });
    seg(228, 228, 256, 228, { r: 3, kind: 'ramp' });
    t.ramp.path = smooth([[242, 258], [242, 200], [246, 150], [252, 112], [260, 90], [276, 80], [289, 92], [293, 120],
      [293, 200], [292, 270], [285, 316], [272, 344]]);
    return t;
  })();
  // A smooth curve through the points, as points about 2 pixels apart, with how far along each one is
  function smooth(pts) {
    const out = [];
    const P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
    for (let i = 0; i < pts.length - 1; i++) {
      const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
      const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2));
      for (let k = 0; k < n; k++) {
        const u = k / n, u2 = u * u, u3 = u2 * u;
        const c = (a, b, cc, d) => 0.5 * (2 * b + (cc - a) * u + (2 * a - 5 * b + 4 * cc - d) * u2 + (3 * b - a - 3 * cc + d) * u3);
        out.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    out.push(pts[pts.length - 1].slice());
    let s = 0;
    return out.map((p, i) => { if (i) s += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]); return { x: p[0], y: p[1], s }; });
  }
  const PATH = TABLE.ramp.path, PATH_LEN = PATH[PATH.length - 1].s;
  // where along the ramp s is: x, y and which way it runs there (tx, ty)
  function along(s) {
    let lo = 0, hi = PATH.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (PATH[m].s <= s) lo = m; else hi = m; }
    const a = PATH[lo], b = PATH[hi], d = b.s - a.s || 1, k = Math.max(0, Math.min(1, (s - a.s) / d));
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, tx: (b.x - a.x) / d, ty: (b.y - a.y) / d };
  }

  // ---------- the ranks and the jobs ----------
  const RANKS = ['CO-OP STUDENT', 'APPRENTICE', 'TECHNICIAN', 'DRAFTER', 'DESIGNER', 'ENGINEER', 'PROJECT MANAGER', 'PLANT MANAGER', 'VICE PRESIDENT', 'PRESIDENT'];
  // Each job: its name on the display, what to do (with the count to go in it), what counts towards it,
  // and how many, by tier (see tier: every third job done, the jobs get bigger)
  const JOBS = [
    { id: 'fans', name: 'BALANCE THE FANS', what: 'Hit the fans', need: [10, 15, 20, 25] },
    { id: 'filters', name: 'CHANGE THE FILTERS', what: 'Knock down filters', need: [4, 6, 8, 10] },
    { id: 'duct', name: 'RUN THE DUCT', what: 'Shoot the duct ramp', need: [2, 3, 4, 5] },
    { id: 'damper', name: 'SET THE DAMPER', what: 'Spin the damper', need: [20, 30, 40, 50] },
    { id: 'loop', name: 'SUPPLY LOOP', what: 'Shoot round the top', need: [1, 2, 3, 4] },
    { id: 'air', name: 'AIR TEST', what: 'Roll down the lanes', need: [3, 4, 5, 6] },
    { id: 'ship', name: 'SHIP IT', what: 'Duct, loop, work order', need: [3, 3, 3, 3] },
  ];
  const JOB_IDS = JOBS.map((j) => j.id);

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // seeded random numbers, carrying on from o.s (which a saved game keeps)
  function rng(o) {
    return () => {
      const s = o.s = (o.s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- the ball hitting things ----------
  // Off a surface whose normal (nx, ny) points at the ball, moving vn into it (less than 0), relative
  // to the surface: bounce (unless it's only resting there), with a little grip along it.
  function bounce(b, nx, ny, vn, e) {
    const resting = vn > -40;
    const k = 1 + (resting ? 0 : e);
    b.vx -= k * vn * nx; b.vy -= k * vn * ny;
    if (!resting) { const tv = b.vx * -ny + b.vy * nx; b.vx -= tv * 0.04 * -ny; b.vy -= tv * 0.04 * nx; }
  }
  // the ball against a capsule from (ax, ay) to (bx, by) of radius r: how hard it hit (0 for not at all)
  function hitSeg(b, s) {
    const ex = s.bx - s.ax, ey = s.by - s.ay, L2 = ex * ex + ey * ey || 1;
    const t = clamp(((b.x - s.ax) * ex + (b.y - s.ay) * ey) / L2, 0, 1);
    const dx = b.x - (s.ax + ex * t), dy = b.y - (s.ay + ey * t), d2 = dx * dx + dy * dy, rr = R + s.r;
    if (d2 >= rr * rr) return 0;
    const d = Math.sqrt(d2);
    let nx, ny;
    if (d > 1e-6) { nx = dx / d; ny = dy / d; } else { const L = Math.sqrt(L2); nx = ey / L; ny = -ex / L; }
    if (s.one && nx * s.one[0] + ny * s.one[1] <= 0) return 0; // (a one-way gate, from the side it lets through)
    b.x += nx * (rr - d); b.y += ny * (rr - d);
    const vn = b.vx * nx + b.vy * ny;
    if (vn >= 0) return 0.001;
    bounce(b, nx, ny, vn, s.e);
    return -vn;
  }
  function hitCircle(b, c) {
    const dx = b.x - c.x, dy = b.y - c.y, d2 = dx * dx + dy * dy, rr = R + c.r;
    if (d2 >= rr * rr) return 0;
    const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d;
    b.x += nx * (rr - d); b.y += ny * (rr - d);
    const vn = b.vx * nx + b.vy * ny;
    if (vn >= 0) return 0.001;
    bounce(b, nx, ny, vn, c.e || E_RUBBER);
    return -vn;
  }
  // and against a flipper, which moves: f is the table's flipper, at angle a turning at w
  function hitFlipper(b, f, a, w) {
    const cx = Math.cos(a), cy = Math.sin(a);
    const t = clamp((b.x - f.x) * cx + (b.y - f.y) * cy, 0, f.len) / f.len;
    const qx = f.x + cx * f.len * t, qy = f.y + cy * f.len * t, rr = f.r1 + (f.r2 - f.r1) * t;
    const dx = b.x - qx, dy = b.y - qy, d2 = dx * dx + dy * dy;
    if (d2 >= (R + rr) * (R + rr)) return 0;
    const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d;
    b.x += nx * (R + rr - d); b.y += ny * (R + rr - d);
    // how fast the flipper's face is moving where the ball touches it
    const rx = qx + nx * rr - f.x, ry = qy + ny * rr - f.y, sx = -w * ry, sy = w * rx;
    const vn = (b.vx - sx) * nx + (b.vy - sy) * ny;
    if (vn >= 0) return 0.001;
    const resting = vn > -40, k = 1 + (resting ? 0 : E_FLIP);
    b.vx -= k * vn * nx; b.vy -= k * vn * ny;
    return -vn;
  }

  function create(opts) {
    opts = opts || {};
    const seeded = { s: (opts.seed >>> 0) || 1 };
    const rand = rng(seeded);
    const T = TABLE;
    const g = {
      t: 0, phase: 'plunge', score: 0, ball: 1, extra: 0, events: [], msg: null,
      balls: [], flippers: T.flippers.map((f) => ({ a: f.rest, w: 0, sp: 0, up: false })), pull: 0, held: {},
      rank: 0, done: 0, job: null, offer: 0, pick: 0, did: [], // (did: the jobs done since they were all last done)
      lanes: [false, false, false], mult: 1, skill: 0, skillT: 0, armed: false,
      targets: [false, false, false, false], bankT: 0, kickback: true, steps: 0,
      warranty: 0, saved: false, tilt: 0, tilted: false,
      mb: false, jackpot: 0, extraLit: false, launches: 0, launchT: 0,
      bonus: 0, bonusT: 0, bonusAll: 0, holeT: 0, holeBall: -1, loopFrom: null,
      spin: 0, spinV: 0, flash: { bumpers: [0, 0, 0], slings: [0, 0], kick: 0 },
      stats: { fans: 0, targets: 0, ramps: 0, loops: 0, spins: 0, lanes: 0, jobs: 0, balls: 0, saves: 0 },
      nextId: 1,
    };
    const ev = (e, o) => g.events.push(Object.assign({ e }, o));
    const say = (s, s2, ticks) => { g.msg = { s, s2: s2 || '', t: ticks || 150 }; };
    const add = (pts) => { if (!g.tilted) g.score += pts; };
    const addBonus = (pts) => { if (!g.tilted) g.bonus += pts; };
    const tier = () => Math.min(3, Math.floor(g.done / 3));
    const jobOf = (id) => JOBS.find((j) => j.id === id);
    const free = () => { const left = JOB_IDS.filter((id) => !g.did.includes(id)); return left.length ? left : JOB_IDS; };

    // a ball waiting on the plunger
    function newBall() {
      g.balls.push({ id: g.nextId++, x: (T.lane.x1 + T.lane.x2) / 2, y: T.lane.y - R, vx: 0, vy: 0, on: 'lane', s: 0, sv: 0, still: 0 });
    }
    function startBall() {
      g.phase = 'plunge'; g.mult = 1; g.bonus = 0; g.tilt = 0; g.tilted = false; g.saved = false;
      g.skill = Math.floor(rand() * 3); g.skillT = 0; g.armed = false;
      g.balls = []; newBall();
      g.stats.balls++;
    }
    startBall();

    // ---------- what the ball does on the table ----------
    function fan(i) {
      add(1000); addBonus(100); g.stats.fans++; g.flash.bumpers[i] = 8;
      if (g.mb) g.jackpot += 2500;
      ev('bumper', { i });
      progress('fans');
    }
    function lane(i) {
      add(2500); addBonus(500); g.stats.lanes++;
      if (g.armed) {
        // the skill shot: into a lane off the plunger, and into the flashing one for three times as much
        g.armed = false;
        const pts = i === g.skill ? 75000 : 25000;
        add(pts); ev('skill', { super: i === g.skill }); say(i === g.skill ? 'SUPER SKILL SHOT!' : 'SKILL SHOT!', fmt(pts));
      }
      if (g.job && g.job.id === 'air' && !g.job.seen[i]) { g.job.seen[i] = true; progress('air'); if (g.job && g.job.seen.every(Boolean)) g.job.seen = [false, false, false]; }
      if (g.lanes[i]) { ev('lane', { i, lit: true }); return; }
      g.lanes[i] = true;
      ev('lane', { i });
      if (g.lanes.every(Boolean)) {
        g.lanes = [false, false, false];
        add(10000);
        if (g.mult < 6) g.mult++;
        ev('lanes', { mult: g.mult });
        say('AIR CHECKED', 'BONUS x' + g.mult);
      }
    }
    function target(i) {
      g.targets[i] = true;
      add(2500); addBonus(250); g.stats.targets++;
      ev('target', { i });
      progress('filters');
      if (g.targets.every(Boolean) && !g.bankT) {
        add(15000); g.bankT = BANK_BACK;
        ev('bank');
        if (!g.kickback) { g.kickback = true; ev('kickbackLit'); say('FILTERS CHANGED', 'BACKDRAFT IS LIT'); }
        else say('FILTERS CHANGED', '15,000');
      }
    }
    function spun() {
      add(250); addBonus(20); g.stats.spins++;
      ev('spin');
      progress('damper');
    }
    function loop() {
      add(20000); addBonus(2000); g.stats.loops++;
      ev('loop');
      if (g.extraLit) { g.extraLit = false; g.extra++; ev('extra'); say('OVERTIME!', 'SHOOT AGAIN', 180); }
      else say('SUPPLY LOOP', '20,000', 90);
      progress('loop');
    }
    function rampMade() {
      add(15000); addBonus(2000); g.stats.ramps++;
      ev('ramp');
      if (g.mb) {
        add(g.jackpot); ev('jackpot', { pts: g.jackpot });
        say('JACKPOT!', fmt(g.jackpot), 180);
        g.jackpot = 100000;
      } else say('DUCT RUN', '15,000', 90);
      progress('duct');
    }
    // the ball into the work order hole: pick a job if there isn't one on
    function holed(bi) {
      const b = g.balls[bi];
      Object.assign(b, { on: 'hole', x: T.hole.x, y: T.hole.y, vx: 0, vy: 0 });
      g.holeBall = b.id;
      add(5000);
      ev('hole');
      if (!g.job && !g.tilted) {
        const list = free();
        if (!list.includes(JOB_IDS[g.offer])) g.offer = JOB_IDS.indexOf(list[0]);
        g.pick = PICK; g.holeT = PICK;
        ev('pick');
      } else {
        g.holeT = HOLD;
        progress('hole');
      }
    }
    function kickOut() {
      const b = g.balls.find((x) => x.id === g.holeBall);
      g.holeBall = -1;
      if (g.pick) { g.pick = 0; startJob(JOB_IDS[g.offer]); }
      if (!b) return;
      const sp = 430 + rand() * 60, j = (rand() - 0.5) * 0.12;
      b.on = 'field'; b.vx = (T.hole.out[0] + j) * sp; b.vy = T.hole.out[1] * sp; b.kicked = MOVING(20);
      ev('kick');
    }

    // ---------- jobs ----------
    function startJob(id) {
      const j = jobOf(id);
      g.job = { id, have: 0, need: j.need[tier()], t: JOB_T[tier()], step: 0, seen: [false, false, false] };
      if (id === 'filters' && g.targets.some(Boolean)) { g.targets = [false, false, false, false]; g.bankT = 0; ev('reset'); }
      ev('job', { id });
      say(j.name, j.what.toUpperCase(), 180);
    }
    function progress(what) {
      const j = g.job;
      if (!j || g.tilted) return;
      if (j.id === 'ship') {
        if (what === ['duct', 'loop', 'hole'][j.have]) { j.have++; ev('jobStep'); }
      } else if (j.id === what) { j.have++; ev('jobStep'); }
      if (j.have >= j.need) jobDone();
    }
    function jobDone() {
      const id = g.job.id;
      g.job = null; g.done++; g.stats.jobs++;
      if (!g.did.includes(id)) g.did.push(id);
      if (g.did.length >= JOB_IDS.length) g.did = [];
      const award = 50000 * g.done, was = g.rank;
      g.rank = Math.min(RANKS.length - 1, g.done);
      add(award);
      ev('jobDone', { id, award });
      if (g.rank > was) { ev('rank', { rank: g.rank }); say('PROMOTED!', RANKS[g.rank], 210); }
      else say('JOB DONE!', fmt(award), 180);
      if (g.done % 3 === 0) rushOrder();
      else if (g.done === 2 || g.done === 5) { g.extraLit = true; ev('extraLit'); say('OVERTIME IS LIT', 'SHOOT THE LOOP', 210); }
    }
    // RUSH ORDER: two more balls, a jackpot on the duct, and a WARRANTY on them all
    function rushOrder() {
      g.mb = true; g.jackpot = 100000; g.launches += 2; g.launchT = 30; g.warranty = SAVE;
      ev('multiball');
      say('RUSH ORDER!', 'JACKPOT ON THE DUCT', 240);
    }

    // ---------- moving everything ----------
    function moveBall(b, bi) {
      if (b.on === 'hole') return;
      if (b.on === 'ramp') {
        const p = along(b.s);
        b.sv += (G * RAMP_G * p.ty - Math.sign(b.sv) * 60) * DT;
        b.s += b.sv * DT;
        if (b.s >= PATH_LEN) {
          const e = along(PATH_LEN), sp = Math.min(b.sv, 700);
          Object.assign(b, { on: 'field', x: e.x, y: e.y, vx: e.tx * sp, vy: e.ty * sp });
          rampMade();
        } else if (b.s <= 0) {
          const e = along(0);
          Object.assign(b, { on: 'field', x: e.x, y: e.y + 1, vx: e.tx * b.sv, vy: e.ty * b.sv });
          ev('rampBack');
        } else { b.x = p.x; b.y = p.y; }
        return;
      }
      const px = b.x, py = b.y;
      b.vy += G * DT;
      const k = 1 - ROLL * DT;
      b.vx *= k; b.vy *= k;
      const v = Math.hypot(b.vx, b.vy);
      if (v > MAXV) { b.vx *= MAXV / v; b.vy *= MAXV / v; }
      b.x += b.vx * DT; b.y += b.vy * DT;
      // walls and guides (the slingshots kick)
      let wall = 0;
      for (const s of T.walls) {
        const h = hitSeg(b, s);
        if (!h) continue;
        if (s.sling !== undefined && h > 60 && !g.flash.slings[s.sling] && !g.tilted) {
          const [nx, ny] = T.slings[s.sling].n;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < SLING_KICK) { b.vx += (SLING_KICK - vn) * nx; b.vy += (SLING_KICK - vn) * ny; }
          g.flash.slings[s.sling] = 10; add(100); ev('sling', { side: s.sling });
        } else if (h > 250) wall = Math.max(wall, h);
      }
      if (b.on === 'lane' && b.y > T.lane.y - R - 0.5) { b.y = T.lane.y - R + g.pull * 16; if (b.vy > 0) b.vy = 0; } // (resting on the plunger)
      for (const c of T.posts) { const h = hitCircle(b, c); if (h > 250) wall = Math.max(wall, h); }
      T.bumpers.forEach((c, i) => {
        if (!hitCircle(b, c)) return;
        const dx = b.x - c.x, dy = b.y - c.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
        if (g.tilted) return;
        if (vn < BUMP_KICK) { b.vx += (BUMP_KICK - vn) * nx; b.vy += (BUMP_KICK - vn) * ny; }
        if (!g.flash.bumpers[i]) fan(i);
      });
      T.targets.forEach((s, i) => {
        if (g.targets[i]) return;
        const h = hitSeg(b, s);
        if (h > 80 && !g.bankT) target(i);
        else if (h > 250) wall = Math.max(wall, h);
      });
      // the flippers
      T.flippers.forEach((f, i) => {
        const h = hitFlipper(b, f, g.flippers[i].a, g.flippers[i].w);
        if (h && g.flippers[i].up) b.touch = 2; // (held there on purpose, so no nudge from the table)
      });
      if (wall) g.wallHit = Math.max(g.wallHit || 0, wall);
      // lines it's crossed: the lanes and the spinner, the orbits, the ramp's mouth and the plunger lane's top
      const crossed = (y, x1, x2) => (py - y) * (b.y - y) <= 0 && py !== b.y && b.x >= x1 && b.x <= x2;
      const down = b.y > py;
      if (b.on === 'lane') {
        if (b.y < T.lane.top - 12 && b.x > T.lane.x1) { b.on = 'field'; launched(b); }
        return;
      }
      T.lanes.forEach((l, i) => { if (down && crossed(l.y, l.x1, l.x2)) lane(i); });
      T.inlanes.forEach((l, i) => { if (down && crossed(l.y, l.x1, l.x2)) { add(1000); ev('inlane', { side: i }); } });
      T.outlanes.forEach((l, i) => { if (down && crossed(l.y, l.x1, l.x2)) { add(2500); ev('outlane', { side: i }); } });
      if (down && crossed(T.kickback.y, T.kickback.x1, T.kickback.x2) && g.kickback && !g.tilted) {
        g.kickback = false; g.flash.kick = 20;
        b.vx = 0; b.vy = -KICKBACK; b.y = T.kickback.y;
        ev('kickback'); say('BACKDRAFT!', '', 90);
      }
      const sp = T.spinner;
      if (crossed(sp.y, sp.x1, sp.x2)) { g.spinV = Math.min(0.45, Math.abs(b.vy) * 0.00016); ev('spinner'); }
      T.orbits.forEach((o, side) => {
        if (!crossed(o.y, o.x1, o.x2)) return;
        if (!down) g.loopFrom = { side, t: g.t };
        else if (g.loopFrom && g.loopFrom.side !== side && g.t - g.loopFrom.t < MOVING(180)) { g.loopFrom = null; loop(); }
      });
      const rp = T.ramp;
      if (!down && crossed(rp.mouth, rp.x1 + 3, rp.x2 - 3)) {
        Object.assign(b, { on: 'ramp', s: 0, sv: Math.max(0, -b.vy) });
        ev('rampIn');
        return;
      }
      // the work order hole
      if (b.kicked) b.kicked--;
      else if (g.holeBall < 0 && Math.hypot(b.x - T.hole.x, b.y - T.hole.y) < T.hole.r && Math.hypot(b.vx, b.vy) < 1700) holed(bi);
    }
    // a ball's away up the shooter lane: the skill shot's on, and the WARRANTY starts
    function launched() {
      if (g.phase === 'plunge') {
        g.phase = 'play'; g.armed = true; g.skillT = 0;
        if (!g.saved) g.warranty = SAVE;
      }
    }
    // two balls touching bounce off each other
    function ballsMeet() {
      const on = g.balls.filter((b) => b.on === 'field' || b.on === 'lane');
      for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
        const a = on[i], b = on[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 >= 4 * R * R) continue;
        const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d, o = (2 * R - d) / 2;
        a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
        const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rv <= 0) continue;
        const k = rv * 0.95;
        a.vx -= k * nx; a.vy -= k * ny; b.vx += k * nx; b.vy += k * ny;
        if (rv > 200) ev('clack');
      }
    }

    // ---------- a tick ----------
    g.step = (input) => {
      input = input || {};
      g.events = [];
      g.t++;
      if (g.msg && --g.msg.t <= 0) g.msg = null;
      if (g.phase === 'over') return;
      const was = g.held, now = { left: !!input.left, right: !!input.right, plunge: !!input.plunge };
      g.held = now;
      const tapped = (k) => now[k] && !was[k];
      // ...the flippers (which also move the lit lanes, or pick a job while the hole has the ball)
      for (const [k, side] of [['left', 0], ['right', 1]]) {
        if (!tapped(k) || g.tilted) continue;
        ev('flip', { side });
        if (g.pick) {
          const list = free(), at = list.indexOf(JOB_IDS[g.offer]);
          g.offer = JOB_IDS.indexOf(list[(at + (side ? 1 : -1) + list.length) % list.length]);
          g.pick = g.holeT = Math.max(g.holeT, PICK_AGAIN);
          ev('offer');
        } else if (g.phase === 'play') {
          g.lanes = side ? [g.lanes[2], g.lanes[0], g.lanes[1]] : [g.lanes[1], g.lanes[2], g.lanes[0]];
        }
      }
      // ...a shove of the table, and the tilt
      g.tilt = Math.max(0, g.tilt - TILT_EASE);
      if (input.nudge && !g.tilted && g.phase !== 'bonus') {
        const dx = (rand() - 0.5) * 120;
        for (const b of g.balls) if (b.on === 'field') { b.vx += dx; b.vy -= 120; }
        g.tilt += 1;
        ev('nudge');
        if (g.tilt >= TILT_AT) {
          g.tilted = true; g.pick = 0; ev('tilt'); say('TILT', '', 600);
        } else if (g.tilt >= TILT_WARN) { ev('danger'); say('DANGER', 'EASY ON THE TABLE', 90); }
      }
      // ...the plunger: pull it back while it's held, and it goes when it's let go
      if (now.plunge) { if (g.pull < 1) { g.pull = Math.min(1, g.pull + 1 / PULL); if (g.pull === 1) ev('pulled'); } }
      else if (was.plunge && g.pull > 0) {
        for (const b of g.balls) {
          if (b.on === 'lane' && b.y > T.lane.y - R - 4) { b.vy = -(LAUNCH[0] + (LAUNCH[1] - LAUNCH[0]) * g.pull); }
        }
        ev('plunge', { pull: g.pull });
        g.pull = 0;
      }
      // ...RUSH ORDER's balls, sent up the lane one after another
      if (g.launches && --g.launchT <= 0) {
        if (!g.balls.some((b) => b.on === 'lane')) {
          newBall();
          const b = g.balls[g.balls.length - 1];
          b.vy = -(930 + rand() * 50); // (into the fans)
          ev('plunge', { pull: 0.5 });
          g.launches--;
        }
        g.launchT = 40;
      }
      if (g.phase === 'bonus') {
        if (++g.bonusT >= BONUS_T) { g.score += g.bonusAll; nextBall(); }
        return;
      }
      // ...the skill shot's flashing lane, moving along while the ball waits to go
      if (g.phase === 'plunge' && ++g.skillT % 40 === 0) g.skill = (g.skill + 1) % 3;
      if (g.armed && ++g.skillT > MOVING(180)) g.armed = false;
      // ...and everything moving, a little at a time
      g.wallHit = 0;
      g.steps += SUB * SPEED;
      const steps = Math.floor(g.steps + 1e-9);
      g.steps -= steps;
      for (let n = 0; n < steps; n++) {
        T.flippers.forEach((f, i) => {
          // (each one gathers speed as it goes, so a ball further out on it stays with it longer)
          const fl = g.flippers[i], up = !g.tilted && (i ? now.right : now.left);
          if (up !== fl.up) { fl.up = up; fl.sp = 0; }
          fl.sp = Math.min(up ? W_UP : W_DOWN, fl.sp + W_ACC * DT);
          const to = up ? f.up : f.rest, da = clamp(to - fl.a, -fl.sp * DT, fl.sp * DT);
          fl.a += da; fl.w = da / DT;
          if (fl.a === to) fl.sp = 0;
        });
        for (let i = 0; i < g.balls.length; i++) moveBall(g.balls[i], i);
        ballsMeet();
      }
      if (g.wallHit) ev('wall', { v: g.wallHit });
      // the spinner, slowing down
      if (g.spinV > 0.002) {
        const before = Math.floor(g.spin);
        g.spin += g.spinV; g.spinV *= 0.982;
        if (Math.floor(g.spin) > before) spun();
      } else g.spinV = 0;
      for (const k of ['bumpers', 'slings']) g.flash[k] = g.flash[k].map((v) => Math.max(0, v - 1));
      if (g.flash.kick) g.flash.kick--;
      // the hole lets go of the ball
      if (g.holeBall >= 0) { if (g.pick) g.pick = Math.max(1, g.holeT - 1); if (--g.holeT <= 0) kickOut(); }
      // the filters pop back up
      if (g.bankT && --g.bankT === 0) { g.targets = [false, false, false, false]; ev('reset'); }
      // a ball that's stopped somewhere, with nobody holding it on a flipper, gets a nudge
      for (const b of g.balls) {
        if (b.touch) b.touch--;
        if (b.on !== 'field' || b.touch || Math.hypot(b.vx, b.vy) > 12) { b.still = 0; continue; }
        if (++b.still > STILL) { b.still = 0; b.vx = (rand() - 0.5) * 300; b.vy = -350; ev('search'); }
      }
      // the clock on the job, and the WARRANTY
      if (g.phase === 'play') {
        if (g.warranty) g.warranty--;
        if (g.job && !g.pick && --g.job.t <= 0) { ev('jobFail', { id: g.job.id }); say('OUT OF TIME', jobOf(g.job.id).name, 180); g.job = null; }
      }
      // balls that have gone down the drain
      const gone = g.balls.filter((b) => b.on === 'field' && b.y > T.h + 14);
      if (!gone.length) return;
      g.balls = g.balls.filter((b) => !gone.includes(b));
      for (let i = 0; i < gone.length; i++) {
        if (g.warranty && !g.tilted && (g.mb || g.balls.length === 0)) {
          g.stats.saves++;
          ev('save'); say('WARRANTY CLAIM', 'HERE\'S ANOTHER', 120);
          if (g.mb) { g.launches++; g.launchT = Math.min(g.launchT, 20); }
          else { g.saved = true; g.warranty = 0; g.phase = 'plunge'; newBall(); return; }
        } else ev('drain');
      }
      const left = g.balls.length + g.launches;
      if (g.mb && left <= 1) { g.mb = false; ev('mbEnd'); }
      if (left === 0) {
        g.phase = 'bonus'; g.bonusT = 0; g.loopFrom = null; g.pick = 0; g.holeBall = -1;
        g.bonusAll = g.tilted ? 0 : g.bonus * g.mult;
        ev('bonus', { pts: g.bonusAll });
      }
    };
    function nextBall() {
      if (g.extra > 0) { g.extra--; startBall(); ev('again'); say('SHOOT AGAIN', '', 150); return; }
      if (g.ball >= BALLS) { g.phase = 'over'; g.balls = []; ev('over'); say('GAME OVER', fmt(g.score), 100000); return; }
      g.ball++;
      startBall();
      ev('ball', { n: g.ball });
    }

    g.over = () => g.phase === 'over';
    // what the display says about the job: its name and what's left of it (or how to get one)
    g.jobText = () => {
      if (g.pick) return ['PICK A JOB', '< ' + jobOf(JOB_IDS[g.offer]).name + ' >'];
      if (!g.job) return ['SHOOT THE WORK ORDER', 'FOR A JOB'];
      const j = jobOf(g.job.id), left = g.job.need - g.job.have;
      return [j.name, j.id === 'ship' ? ['SHOOT THE DUCT', 'SHOOT THE LOOP', 'SHOOT THE WORK ORDER'][g.job.have] : j.what.toUpperCase() + ': ' + left];
    };
    const KEEP = ['t', 'steps', 'phase', 'score', 'ball', 'extra', 'msg', 'balls', 'flippers', 'pull', 'held', 'rank', 'done', 'job', 'offer', 'pick', 'did',
      'lanes', 'mult', 'skill', 'skillT', 'armed', 'targets', 'bankT', 'kickback', 'warranty', 'saved', 'tilt', 'tilted', 'mb', 'jackpot', 'extraLit',
      'launches', 'launchT', 'bonus', 'bonusT', 'bonusAll', 'holeT', 'holeBall', 'loopFrom', 'spin', 'spinV', 'flash', 'stats', 'nextId'];
    g.save = () => JSON.parse(JSON.stringify(Object.assign({ s: seeded.s }, ...KEEP.map((k) => ({ [k]: g[k] })))));
    g.load = (d) => { seeded.s = d.s; for (const k of KEEP) g[k] = JSON.parse(JSON.stringify(d[k] === undefined ? null : d[k])); };
    return g;
  }
  // a score with commas: 1,234,500
  const fmt = (n) => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  // a fingerprint of this file's rules, the same in every copy that has the same rules
  let VERSION = 2166136261;
  for (const ch of String(engine).replace(/\r/g, '')) VERSION = Math.imul(VERSION ^ ch.charCodeAt(0), 16777619);
  VERSION = (VERSION >>> 0).toString(36);

  return { create, TABLE, RANKS, JOBS, BALLS, R, PULL, SAVE, SPEED, fmt, along, VERSION };
})();

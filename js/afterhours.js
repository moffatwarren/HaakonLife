// Haakon After Hours: the first-person shooter on the games console in Boardroom 114, in the spirit of
// the old ones with flat monsters in a 3D world. You stayed late, and the office has been overrun by
// dust bunnies, mould and machinery come to life. This is the rules: the levels, moving about, doors,
// switches, what you pick up, your weapons and what's after you. Nothing in here draws or reads keys
// (AfterHoursGame in js/game.js does that), so the same rules run on the game server for the foam
// deathmatch (see "the deathmatch", below), and server/test/afterhours.test.js plays them with no browser.
//
//   const g = AFTERHOURS.create({ level: 0, players: [{ name }], seed })
//   g.step(inputs)   // one tick (a 60th of a second). inputs[i] is what player i did this tick:
//                    // { move (forward 1 to back -1), strafe (right 1 to left -1), turn (radians, + to
//                    // the right), fire (held), use (true on the tick it went down), weapon (a weapon's
//                    // number, 1 up, to switch to), cycle (-1 or 1, for the weapon before or after) }
//   g.next()         // on to the next level, keeping what you're carrying (false if that was the last)
//   g.save()         // everything as plain data (for JSON), and
//   g.load(saved)    // back again
//   g.score()        // points so far
//   g.map            // the level a cell at a time (see build), for drawing
//   g.players, g.mons (monsters), g.items, g.decor, g.shots (things flying), g.t (ticks into the level),
//   g.phase ('play', 'dead' or 'done'), g.stats ({ kills, items, secrets, of each the most }),
//   g.events (what happened this tick, for the sounds, the flashes and the words on the screen)
//
// The world: a level is a grid of cells, each a cell across. x goes east and y south (so an angle of 0
// faces east, and turning right adds to it), and z is up. A cell is solid, a wall, or open, with a floor
// and a ceiling at their own heights, so there are steps, raised tables and desks, a sunken lobby and
// stairs. A door is an open cell whose ceiling comes down to its floor to shut it. Everybody's a
// square on the ground (half its width r, h tall), and walks up any step no higher than STEP.
//
// Shooting: like the old games, you only ever aim left and right. A shot goes to whatever's in line with
// you that you can see, up or down, as if you'd aimed at it; or else it hits the wall in front.
//
// The monsters wait where they are until they see you, or hear a shot from somewhere they could walk to
// you from. Then they come for you along the shortest way (flow, worked out from where you are), and
// attack when they can: dust bunnies bite, mould blobs spit spores, office chairs charge you, and
// printers, which never move, fire sheets of paper. A hit makes some of them flinch. At the end of THE
// 2ND FLOOR there's a boss (boss in KINDS): a vending machine that throws cans of pop and charges you,
// and gets meaner once it's down to half. Beating it opens the level's boss tag (see LEVELS).
//
// The score: points for every monster (its score), everything you pick up and every secret you find,
// and at the end of a level a bonus for the time you had to spare (par), the health you have left, and
// for getting every monster, every item and every secret.
//
//   AFTERHOURS.LEVELS   // each level's name, par and map
//   AFTERHOURS.KINDS    // the monsters, ITEMS what you pick up, DECOR what stands about, WEAPONS yours
//   AFTERHOURS.VERSION  // a fingerprint of this file
//
// The deathmatch: two to four players on THE SHOP FLOOR (ARENA), every one for themselves, and the
// first to DM.goal knockouts wins (or whoever has the most after DM.time). The game server runs it
// (server/tables/afterhours.js) and each browser runs it a little ahead (LiveDeathmatch in js/game.js).
//
//   const g = AFTERHOURS.create({ dm: true, players: [{ name }, ...], seed })
//   g.step(inputs)   // as above, but turn is any amount (radians), and also pitch (how far up you're
//                    // looking, radians, from -DM_PITCH to DM_PITCH), crouch (held) and reload (true on
//                    // the tick it went down)
//   g.retire(k)      // player k has left: out of it for good
//   g.join(name)     // somebody new, partway through: their number (in the place of someone who's left,
//                    // or after everyone else), or -1 with no room
//   g.places()       // the players' numbers, the most knockouts first
//   g.save(), g.load(saved), g.players, g.items, g.doors, g.map, g.t, g.events, and g.phase:
//   'ready' (the countdown: you can look about, but not move), 'play', then 'done', with g.win the winner
//
// Nobody's carrying anything over from a level, there are no monsters, and a shot goes exactly where
// you aim it, up and down as well (there's no aiming for you), to the first player or wall in its way.
// Everyone has MAX_HP and nothing else (no armour). Health comes back by itself a while after you're
// last hurt (DM.regen), and bubble wrap is an overshield (p.shield), which takes hits before your health
// does and slowly wears off. A gun holds a magazine at a time (mag in DM_WEAPONS,
// p.mag), filled up from what you're carrying (p.ammo) when you reload, which takes a moment and goes
// by itself once it's empty. Done for, you lose everything you picked up and come back in somewhere
// nobody is, with the stapler and the pistol and DM.mags magazines for it (one in it), and what you
// picked up comes back after a while (back).
// Crouching (CROUCH_H tall) gets you behind anything that high and into the ducts, but you walk at
// half speed. Doors stay how they're left.
window.AFTERHOURS = (function engine() {
  // ---------- sizes and speeds (a cell is 1 across, a tick a 60th of a second) ----------
  const EYE = 0.64; // your eyes, above your feet
  const TALL = 0.875, R = 0.25; // how tall you are, and half your width
  const STEP = 0.375; // the highest step anybody can walk up
  const RUN = 0.1, FRICTION = 0.944, ACC = RUN * (1 - FRICTION); // top speed (cells a tick), friction, and push
  const AIR = 0.25; // how much of a push you get while you're falling
  const GRAVITY = 0.0055;
  const TURN_MAX = 0.4; // the most anybody turns in a tick
  const USE = 1.15; // how far you can reach to open a door or press a switch
  const DOOR_SPEED = 0.025, DOOR_WAIT = 240; // how quickly a door slides, and how long it stays open
  const DOOR_H = 1; // how tall a door is (above that, a door's cell is wall)
  const RAISE = 10; // ticks to put a weapon away, and as many to bring the next one up
  const REFIRE = 14; // ticks after a shot when the next is less steady
  const RANGE = 32; // how far a shot goes
  const FLOW_EVERY = 12; // how often the monsters work out the way to you again
  const HEAR = 24; // how many cells a shot is heard, by way of open doorways
  const LOOK_EVERY = 8; // how often a monster that hasn't seen you yet looks
  const SEE = 24; // how far a monster can see you from
  const MAX_HP = 100, MAX_BONUS = 200;
  const AMMO_MAX = { darts: 200, slugs: 50, bolts: 20 };
  const START = { hp: 100, armour: 0, ammo: { darts: 50, slugs: 0, bolts: 0 }, owned: [true, true, false, false, false] };
  // the deathmatch: knockouts to win, its time limit, the countdown, how soon you can come back in after
  // you're done for (and when you're put back in anyway), how long what you pick up takes to come back
  // (a weapon, the rifle, bubble wrap, everything else), and the pistol's full magazines you have each
  // time you come in (one in it, the rest spare). Health comes back by itself: once you've gone regen.wait
  // ticks without being hurt, a point every regen.every ticks. An overshield (bubble wrap) takes hits
  // before your health does, up to shield, and wears off a point every shieldFade ticks.
  const DM = {
    goal: 10, time: 10 * 60 * 60, ready: 180, respawnMin: 90, respawnMax: 300, back: { weapon: 1200, rifle: 1800, shield: 1200, other: 900 }, mags: 2,
    regen: { wait: 300, every: 3 }, shield: 100, shieldFade: 30, size: 4,
  };
  const CROUCH_H = 0.5, EYE_C = 0.36, CROUCH_WALK = 0.5; // crouching: how tall you are, your eyes, your speed
  const CROUCH_STEP = 1 / 7; // (how far a tick takes you down or back up)
  const DM_PITCH = Math.atan(200 / 320); // the furthest anybody looks up or down
  const DM_TURN_MAX = Math.PI; // the most anybody turns in a deathmatch tick (unclamped mouse flicks)
  const HIT_R = 0.3; // half the width of you, for a shot
  const DM_WALK = 0.07, DM_SPRINT = 0.105, DM_CROUCH = DM_WALK * CROUCH_WALK; // deathmatch speeds: walk, toggle sprint, crouch
  const SLIDE_MIN = 0.082, SLIDE_BOOST = 0.138, SLIDE_FRIC = 0.978, SLIDE_STOP = 0.048, SLIDE_COOL = 28; // sliding from a sprint
  const JUMP_V = 0.075, JUMP_BUF = 5, COYOTE = 4; // jumping in a deathmatch: lift, input buffer, coyote ticks
  const AIR_STEP = 0.15; // step-up while airborne (crates on a jump, without skipping mantling)
  const BHOP_MAX = 0.145; // top horizontal speed in the air (slide-jumps, crouch-bhops, wall-jumps)
  const WALL_VZ = 0.094, WALL_SP = 0.132, WALL_COOL = 10; // wall-jumping: high lift, kick speed, cooldown ticks
  const MANTLE_T = 22, MANTLE_MAX = 0.95; // mantling: duration (ticks), max ledge rise above feet to catch

  // ---------- what's in the levels ----------
  // The monsters: r, half their width; h, their height; hp; speed (cells a tick); what they attack with
  // (bite, within reach; shot, a SHOTS; charge, a run at you at that speed, hitting for hit), windup,
  // ticks from starting an attack to it landing; cool, ticks before they try another; pain, the chance a
  // hit makes them flinch, for painT ticks; dieT, ticks to fall down; score. Some throw a fan of shots at
  // once, spread apart, from mouth (how far up them their mouth is), burst times, every so many ticks.
  // Some that charge wind up for rear ticks, shove you back when they hit, and are dazed for daze ticks
  // after running into a wall. Below mad of their hp, they throw two more at once, a burst more, half as
  // long apart and walk half as fast again. A boss gets a bar with its name on the screen.
  const KINDS = {
    bunny: { name: 'dust bunny', r: 0.22, h: 0.45, hp: 20, speed: 0.045, bite: [3, 12], reach: 0.55, windup: 14, cool: 30, pain: 0.8, painT: 10, dieT: 32, score: 100, react: 6 },
    blob: { name: 'mould blob', r: 0.3, h: 0.7, hp: 60, speed: 0.02, bite: [3, 12], reach: 0.5, shot: 'spore', windup: 26, cool: 50, pain: 0.6, painT: 14, dieT: 40, score: 200, react: 14 },
    chair: { name: 'office chair', r: 0.28, h: 0.8, hp: 50, speed: 0.032, charge: 0.16, hit: [5, 20], windup: 22, cool: 70, pain: 0.9, painT: 12, dieT: 36, score: 150, react: 10 },
    printer: { name: 'printer', r: 0.35, h: 0.75, hp: 100, speed: 0, shot: 'paper', burst: 3, every: 9, windup: 30, cool: 80, pain: 0.3, painT: 12, dieT: 44, score: 300, react: 20 },
    vending: {
      name: 'vending machine', boss: true, r: 0.45, h: 1.3, hp: 1200, speed: 0.026, shot: 'can', fan: 3, spread: 0.16, mouth: 0.18, burst: 2, every: 26,
      windup: 30, cool: 80, charge: 0.13, rear: 36, hit: [15, 30], shove: 0.14, daze: 100, pain: 0.03, painT: 10, mad: 0.5, dieT: 90, score: 5000, react: 20,
      madSay: 'The vending machine\'s shaking with rage!',
    },
  };
  // what monsters throw: how fast, and how much it hurts
  const SHOTS = {
    spore: { speed: 0.09, dmg: [3, 15] },
    paper: { speed: 0.13, dmg: [2, 8] },
    can: { speed: 0.12, dmg: [4, 14] },
  };
  // What you pick up: hp (health, up to max), armour (up to max), vest (armour, all at once), shield (an
  // overshield, in a deathmatch, up to DM.shield), ammo and n,
  // weapon (and some ammo with it), fob (opens that colour's doors). msg is what the screen says.
  const ITEMS = {
    coffee: { hp: 10, max: MAX_HP, msg: 'A hot coffee.' },
    donut: { hp: 5, max: MAX_BONUS, msg: 'A doughnut.' },
    firstaid: { hp: 25, max: MAX_HP, msg: 'A first aid kit.' },
    hardhat: { armour: 5, max: MAX_BONUS, msg: 'A hard hat.' },
    vest: { vest: 100, msg: 'A hi-vis vest!' },
    darts: { ammo: 'darts', n: 10, msg: 'A pack of foam darts.' },
    dartbox: { ammo: 'darts', n: 40, msg: 'A box of foam darts.' },
    slugs: { ammo: 'slugs', n: 4, msg: 'Four foam slugs.' },
    slugbox: { ammo: 'slugs', n: 16, msg: 'A box of foam slugs.' },
    scatter: { weapon: 2, ammo: 'slugs', n: 8, msg: 'The foam scattergun!' },
    redfob: { fob: 'red', msg: 'The red security fob.' },
    bluefob: { fob: 'blue', msg: 'The blue security fob.' },
    yellowfob: { fob: 'yellow', msg: 'The yellow security fob.' },
    // (so far only in the deathmatch)
    blaster: { weapon: 3, ammo: 'darts', n: 40, msg: 'The foam blaster!' },
    rifle: { weapon: 4, ammo: 'bolts', n: 6, msg: 'The foam dart rifle!' },
    boltbox: { ammo: 'bolts', n: 6, msg: 'A box of long foam darts.' },
    bubblewrap: { shield: 50, msg: 'Bubble wrap! An overshield.' },
  };
  // what stands about (solid: you can't walk through it; blast: shoots to explode and chain into others)
  const DECOR = {
    plant: { r: 0.2, h: 0.9, solid: true },
    deskchair: { r: 0.22, h: 0.75, solid: true },
    console: { r: 0.25, h: 0.7, solid: true },
    cabinet: { r: 0.4, h: 1.3, solid: true },
    pinball: { r: 0.4, h: 1.2, solid: true },
    cooler: { r: 0.22, h: 0.9, solid: true },
    monitor: { r: 0.2, h: 0.4, solid: false },
    bag: { r: 0.2, h: 0.9, solid: true },
    treadmill: { r: 0.3, h: 0.8, solid: true },
    tank: { r: 0.22, h: 0.65, solid: true, hp: 15, blast: 2.8, dmg: 75, fuseT: 7, boomT: 20 },
    flag: { r: 0.06, h: 1, solid: false },
  };
  // Your weapons, in the order of their numbers: ammo, what each shot takes (one of it); dmg, what each
  // hit does; pellets, how many go at once; spread, how far off they go (radians, either way); delay,
  // ticks before you can fire again. melee hits whatever's within reach. dm: what's different in the
  // deathmatch, where every hit does the same, so you can count them, and a gun holds mag shots at a
  // time and takes reload ticks to reload. The blaster and the rifle are only in the deathmatch so far.
  const WEAPONS = [
    { id: 'stapler', name: 'STAPLER', melee: true, dmg: [2, 20], reach: 1.05, delay: 24, dm: { dmg: [35, 35] } },
    { id: 'pistol', name: 'FOAM DART PISTOL', ammo: 'darts', dmg: [5, 15], pellets: 1, spread: 0.04, delay: 20, dm: { dmg: [17, 17], spread: 0.02, delay: 16, mag: 12, reload: 60 } },
    { id: 'scatter', name: 'FOAM SCATTERGUN', ammo: 'slugs', dmg: [5, 15], pellets: 7, spread: 0.1, delay: 56, dm: { dmg: [10, 10], spread: 0.075, mag: 6, reload: 100 } },
    { id: 'blaster', name: 'FOAM BLASTER', ammo: 'darts', dmg: [5, 15], pellets: 1, spread: 0.035, delay: 6, dm: { dmg: [9, 9], mag: 30, reload: 120 } },
    { id: 'rifle', name: 'FOAM DART RIFLE', ammo: 'bolts', dmg: [40, 90], pellets: 1, spread: 0, delay: 70, dm: { dmg: [75, 75], delay: 90, mag: 3, reload: 110 } },
  ];
  const DM_WEAPONS = WEAPONS.map((W) => Object.assign({}, W, W.dm)); // (the weapons as they are in a deathmatch)
  // the characters in a level's map that stand for things (P is where you start)
  const THINGS = {
    b: 'bunny', m: 'blob', c: 'chair', p: 'printer',
    h: 'coffee', n: 'donut', f: 'firstaid', a: 'hardhat', v: 'vest', d: 'darts', x: 'dartbox', s: 'slugs', u: 'slugbox',
    w: 'scatter', r: 'redfob', j: 'bluefob', y: 'yellowfob',
    z: 'plant', t: 'deskchair', o: 'console', i: 'cabinet', g: 'pinball', e: 'cooler', q: 'monitor',
    k: 'tank', l: 'bag', 8: 'treadmill', 9: 'flag',
    '>': 'vending',
    P: 'start',
  };

  // ---------- the levels ----------
  // A level is drawn a cell to a character (rows), with what each character is: ROOMS, shared by every
  // level, and the level's own cells, which go over them for that level. A solid one has
  // wall, its picture ('' for the plain wall of whatever room you see it from); in, if only from the
  // cells of those characters (from elsewhere it's the plain wall); use, what it says when you try to
  // use it. An open one has f and c, its floor's and its ceiling's heights; ff and cf, their pictures
  // (with cf2 in every third cell each way, for the lights); l, its light (0 dark to 31); walls, the
  // picture on the plain walls round it; side, the picture down the face of it, where its floor is higher
  // than next door's or its ceiling lower; secret, a name, counted the first time you go in. A door has
  // door ('door', 'red', 'blue' or 'yellow' for the fob it needs, 'secret' to look like wall and stay
  // open, or 'tag' for one only a switch opens), and open, the height its ceiling goes up to. A switch
  // is solid, with on (its picture once it's been pressed) and tag (the doors it opens), or exit. A
  // walk-over trigger is open, with trig (the doors it opens), trigMsg, ding (an elevator's bell) and
  // checkpoint (somewhere to try again from, if you're done for: see AfterHoursGame in js/game.js). A
  // door can be taller than DOOR_H, to dh. Things (THINGS) stand on whatever floor most of the cells
  // round them are. A level with a boss has boss: the tag it opens when it's beaten, and what's said.
  const ROOMS = {
    '#': { wall: '' }, ' ': { wall: '' },
    // the boardroom: wood panelling, the air handling gear along the top wall and the TV on the right one
    '.': { f: 0, c: 1.25, ff: 'wood', cf: 'tiles', cf2: 'lights', l: 26, walls: 'panel', side: 'panel' },
    _: { f: 0.45, c: 1.25, ff: 'tabletop', cf: 'tiles', cf2: 'lights', l: 26, walls: 'panel', side: 'tableside' },
    A: { wall: 'ahu', use: 'The air handling gear is humming. Louder than it should be.' },
    T: { wall: 'tv1', use: 'HAAKON AFTER HOURS, says the TV. You\'re in it now.' },
    U: { wall: 'tv2', use: 'HAAKON AFTER HOURS, says the TV. You\'re in it now.' },
    Y: { door: 'secret', f: 0, open: 1, ff: 'wood', cf: 'doortrack', l: 22, walls: 'panel', side: 'panelodd' },
    '"': { f: 0, c: 1, ff: 'wood', cf: 'tiles', l: 14, walls: 'panel', side: 'panel', secret: 'closet' },
    // the lunch room: tables, the counter and its cupboards, and the fridge, which is a secret door
    ':': { f: 0, c: 1.5, ff: 'tile', cf: 'tiles', cf2: 'lights', l: 28, walls: 'lunchwall', side: 'lunchwall' },
    '+': { f: 0.45, c: 1.5, ff: 'laminate', cf: 'tiles', cf2: 'lights', l: 28, walls: 'lunchwall', side: 'tableside' },
    '%': { f: 0.55, c: 1.5, ff: 'counter', cf: 'tiles', l: 28, walls: 'lunchwall', side: 'cabinet' },
    K: { wall: 'cupboards' },
    X: { door: 'secret', f: 0, open: 1, ff: 'tile', cf: 'doortrack', l: 22, walls: 'lunchwall', side: 'fridge' },
    $: { f: 0, c: 1.25, ff: 'lairrug', cf: 'lairceil', l: 18, walls: 'lairwall', side: 'lairwall', secret: 'lair' },
    // the fitness room: rubber mats, lockers, and a slightly ajar locker that's a secret door
    '`': { f: 0, c: 1.25, ff: 'gymfloor', cf: 'tiles', cf2: 'lights', l: 23, walls: 'gymwall', side: 'gymwall' },
    M: { wall: 'lockers', in: '`' },
    L: { door: 'secret', f: 0, open: 1, ff: 'gymfloor', cf: 'doortrack', l: 18, walls: 'gymwall', side: 'lockerodd' },
    "'": { f: 0, c: 1, ff: 'gymfloor', cf: 'tiles', l: 15, walls: 'gymwall', side: 'gymwall', secret: 'locker' },
    // the hallway, the offices, the cubicle bullpen, First Aid 170 and the copy room
    ',': { f: 0, c: 1, ff: 'carpet', cf: 'tiles', cf2: 'lights', l: 22, walls: 'drywall', side: 'drywall' },
    ';': { f: 0, c: 1, ff: 'bluecarpet', cf: 'tiles', cf2: 'lights', l: 20, walls: 'drywall', side: 'drywall' },
    ']': { f: 0, c: 1.5, ff: 'bluecarpet', cf: 'tiles', cf2: 'lights', l: 22, walls: 'drywall', side: 'drywall' },
    '[': { f: 0.25, c: 1.5, ff: 'marble', cf: 'lights', l: 28, walls: 'drywall', side: 'marbleside' },
    '=': { f: 0.45, c: 1, ff: 'desktop', cf: 'tiles', l: 20, walls: 'drywall', side: 'deskside' },
    '|': { f: 0.52, c: 1, ff: 'cubetop', cf: 'tiles', l: 20, walls: 'drywall', side: 'cubewall' },
    '/': { f: 0.39, c: 0.94, ff: 'silltop', cf: 'tiles', l: 22, walls: 'drywall', side: 'winsill' },
    '!': { f: 0, c: 1, ff: 'lino', cf: 'tiles', cf2: 'lights', l: 20, walls: 'drywall', side: 'drywall' },
    '?': { f: 0, c: 1, ff: 'lino', cf: 'tiles', l: 20, walls: 'drywall', side: 'drywall', trig: 2, trigMsg: 'A closet door rattles open behind you!' },
    F: { wall: 'firstaidwall', in: '!' },
    D: { door: 'door', f: 0, open: 1, ff: 'sill', cf: 'doortrack', l: 22, walls: 'doorjamb', side: 'door' },
    B: { door: 'blue', f: 0, open: 1, ff: 'sill', cf: 'doortrack', l: 20, walls: 'doorjamb', side: 'bluedoor' },
    C: { door: 'tag', tag: 2, hidden: true, f: 0, open: 1, ff: 'lino', cf: 'doortrack', l: 18, walls: 'drywall', side: 'drywall', use: 'Just drywall.' },
    // reception: marble foyer, vaulted atrium, the front desk, the sunken lobby, the Hall of Fame and the front doors
    '-': { f: 0, c: 1.5, ff: 'marble', cf: 'tiles', cf2: 'lights', l: 24, walls: 'marblewall', side: 'marbleside' },
    ')': { f: 0, c: 2.55, ff: 'marble', cf: 'tiles', cf2: 'lights', l: 25, walls: 'marblewall', side: 'marbleside' },
    '~': { f: -0.25, c: 2.55, ff: 'marble', cf: 'tiles', cf2: 'lights', l: 23, walls: 'marblewall', side: 'marbleside' },
    '^': { f: -0.5, c: 2.55, ff: 'rug', cf: 'tiles', cf2: 'lights', l: 21, walls: 'marblewall', side: 'marbleside' },
    '&': { f: 0.5, c: 1.5, ff: 'counter', cf: 'tiles', l: 24, walls: 'marblewall', side: 'frontdesk' },
    '(': { f: 0, c: 1, ff: 'marble', cf: 'tiles', l: 22, walls: 'drywall', side: 'drywall' },
    H: { wall: 'fame', in: '-~^)', use: 'The Hall of Fame. Your name\'s up there somewhere.' },
    G: { wall: 'glassdoors', use: 'The front doors are locked after hours.' },
    // the server room, through the red door: racks of computers, the switch, a service shortcut and an ambush rack
    R: { door: 'red', f: 0, open: 1, ff: 'sill', cf: 'doortrack', l: 18, walls: 'doorjamb', side: 'reddoor' },
    // (the yellow door, used upstairs)
    I: { door: 'yellow', f: 0, open: 1, ff: 'sill', cf: 'doortrack', l: 20, walls: 'doorjamb', side: 'yellowdoor' },
    '*': { f: 0, c: 1, ff: 'raised', cf: 'tiles', cf2: 'lights', l: 10, flicker: true, walls: 'serverwall', side: 'serverwall' },
    S: { wall: 'racks' },
    W: { wall: 'switch', on: 'switchon', tag: 1, say: 'The stairwell and the service door are open.' },
    O: { door: 'tag', tag: 1, f: 0, open: 1, ff: 'sill', cf: 'doortrack', l: 18, walls: 'doorjamb', side: 'servicedoor', use: 'Locked! Open it from the server room switch.' },
    Q: { door: 'tag', tag: 1, hidden: true, f: 0, open: 1, ff: 'raised', cf: 'doortrack', l: 12, walls: 'serverwall', side: 'racks', use: 'A bolted server rack.' },
    // the stairwell, the way up to the second floor, with a balcony overlook into reception
    Z: { door: 'tag', tag: 1, f: 0, open: 1, ff: 'sill', cf: 'doortrack', l: 18, walls: 'doorjamb', side: 'stairdoor', use: 'Locked! Find the switch in the server room.' },
    '@': { f: 0, c: 3, ff: 'concrete', cf: 'concreteceil', l: 15, walls: 'block', side: 'stepfront' },
    V: { f: 1.88, c: 2.55, ff: 'concrete', cf: 'concreteceil', l: 19, walls: 'block', side: 'balcony' },
    E: { wall: 'exit', on: 'exiton', exit: true },
  };
  for (let n = 1; n <= 7; n++) ROOMS[n] = { f: Math.min(6, n) * 0.25, c: 3, ff: 'concrete', cf: 'concreteceil', l: 15, walls: 'block', side: 'stepfront' };
  const LEVELS = [
    {
      id: 'boardroom', name: 'THE BOARDROOM', next: 'THE 2ND FLOOR', par: 210, face: Math.PI,
      rows: [
        '                                                      ',
        ' ############AAAAAAAAAAAAAA#   #KKKKKKKK#########     ',
        ' #\'a\'M`````8#z...........z.#   #%%%%%%%%::::iig:#     ',
        ' #\'n\'L``b```#..............#   #::::::b::k::::::######',
        ' #\'u\'M``l``k#...t.t.t.t..oT#   #:s:::::w:::::::e#$$$$#',
        ' #####``````D...________..PU   #::+++:::+++:::::#$v$x#',
        '     #``c```#...________...#####::+++:::+++:m:::X$$$$#',
        '     #``````#..bt.t.t.t....#nn##::b:::::::::::::#$z$$#',
        '     #`e```8#.d............Y"n##:h:::m:::::b::b:#u$$h#',
        '     #``````#z.............#aa##::::::::::::::::######',
        ' #######D####///###D###///#########,,#####///##D###   ',
        ' #@@@@Z,,,,,,,,b,,,,,,,,,,,,b,,,,,,,,c,,,,,,,,,,,,#   ',
        ' #@@@@#,,,d,,,,,,,,b,,,,,,,,,,,,,,,,,,,,,,d,,,,,,,#   ',
        ' #@@b@####((((########D#######D#######D#######D####   ',
        ' #@@@@#z-------#]][#F!h!#;;;;;;;;;|;;|;;;;;;#!!!!h#   ',
        ' #1111#------t&/][[#F!f!/;;c;;|=q=|;;|;;;;;;#!!k!!#   ',
        ' #2222H-------&/][r#F!b!;;;;;;|;t;|;;|;;b;;;/!!!!!#   ',
        ' #3333H----&&&&#]]]#F!a!#;;;;;|;;;|;;|;;;;;;;!!!p!#   ',
        ' #4444H--------B]]]######;;k;;;;;;;;;;=q=;;;#s!!!!#   ',
        ' #5555#z))))c))#]m]#    #;;m;;|;;;|;;|;t;;;;#s??j!#   ',
        ' #6666#)~~~~~~~#]s]#    #;;;;;|;;;|;;|;;;;;;#!!!!!#   ',
        ' #7777#)~~^^^~~#####    ######O##############C#####   ',
        ' #7m77V)~~^m^~~#       #***************#    #;b;c;#   ',
        ' #77k7V)~~^^^~~#########*b**x***k*****p#    #;;s;;#   ',
        ' #777f#)~~b~km)R********S**S**S*bS*****#    #######   ',
        ' ##E###--------##******S**S**S**S******#              ',
        '      ####GGGG###******S**S**S**S******W              ',
        '                #******S**S**S**Sc*****#              ',
        '                #******S**k**S**S******#              ',
        '                #******S**k**S**S***#####             ',
        '                #*********b*****m***Q**b#             ',
        '                #**u********h***f***#*cu#             ',
        '                #########################             ',
        '                                                      ',
      ],
    },
    {
      id: '2ndfloor', name: 'THE 2ND FLOOR', par: 300, face: Math.PI * 1.5,
      // (beating the vending machine brings your elevator)
      boss: { tag: 4, say: 'Ding! Your elevator\'s here at last.' },
      // (this floor's own cells, over the shared ones)
      cells: {
        N: { wall: 'nightwindow' },
        // the stairwell: the top landing, where you come in, the way down to a door that's jammed, and a
        // cubby under the stairs
        '@': { f: 0, c: 1.5, ff: 'concrete', cf: 'concreteceil', l: 15, walls: 'block', side: 'stepfront' },
        1: { f: -0.25, c: 1.5, ff: 'concrete', cf: 'concreteceil', l: 14, walls: 'block', side: 'stepfront' },
        2: { f: -0.5, c: 1.5, ff: 'concrete', cf: 'concreteceil', l: 13, walls: 'block', side: 'stepfront' },
        3: { f: -0.75, c: 1.5, ff: 'concrete', cf: 'concreteceil', l: 12, walls: 'block', side: 'stepfront' },
        0: { f: -1, c: 1.5, ff: 'concrete', cf: 'concreteceil', l: 11, walls: 'block', side: 'stepfront' },
        J: { wall: 'stairwall', in: '0', use: 'The door down to the ground floor is jammed shut.' },
        '{': { door: 'door', f: 0, open: 1, ff: 'sill', cf: 'doortrack', l: 18, walls: 'doorjamb', side: 'stairdoor' },
        '}': { door: 'secret', f: -1, open: 0, ff: 'concrete', cf: 'doortrack', l: 10, walls: 'block', side: 'blockodd' },
        '<': { f: -1, c: 0, ff: 'concrete', cf: 'concreteceil', l: 10, walls: 'block', side: 'block', secret: 'stairs' },
        // Davisson's office, full of boxes, with a cubby behind some loose ones
        X: { wall: 'boxes' },
        Y: { door: 'secret', f: 0, open: 1, ff: 'bluecarpet', cf: 'doortrack', l: 16, walls: 'drywall', side: 'boxesodd' },
        Q: { f: 0, c: 1, ff: 'bluecarpet', cf: 'tiles', l: 13, walls: 'boxes', side: 'boxes', secret: 'boxes' },
        // the 2nd floor's server room, up on its raised floor, the copy room and the engraver room
        '*': { f: 0.12, c: 1.25, ff: 'raised', cf: 'tiles', cf2: 'lights', l: 12, flicker: true, walls: 'serverwall', side: 'stepfront' },
        K: { wall: 'copiers', in: '!' },
        A: { wall: 'engraver', in: '!', use: 'The laser engraver. Something in it is still glowing.' },
        // the haunted office, through the blue door: three of its racks are closets, which open when you
        // go for the yellow fob
        H: { f: 0, c: 1.25, ff: 'carpet', cf: 'tiles', l: 10, flicker: true, walls: 'wallpaper', side: 'wallpaper' },
        T: { f: 0, c: 1.25, ff: 'carpet', cf: 'tiles', l: 10, flicker: true, walls: 'wallpaper', side: 'wallpaper', trig: 2, trigMsg: 'The racks swing open!' },
        U: { door: 'tag', tag: 2, hidden: true, f: 0, open: 1, ff: 'carpet', cf: 'doortrack', l: 8, walls: 'serverwall', side: 'racks', use: 'A rack of old computers, humming.' },
        V: { f: 0, c: 1, ff: 'carpet', cf: 'tiles', l: 7, walls: 'serverwall', side: 'serverwall' },
        // Joe's Lego shelf, and the party going on behind it
        L: { wall: 'lego', in: ';', use: 'Joe\'s Lego shelf. Better not touch it.' },
        M: { door: 'secret', f: 0, open: 1, ff: 'bluecarpet', cf: 'doortrack', l: 18, walls: 'drywall', side: 'legoodd' },
        Z: { f: 0, c: 1.25, ff: 'dancefloor', cf: 'lairceil', l: 12, flicker: true, walls: 'ravewall', side: 'ravewall', secret: 'rave' },
        // the electrical room, through the yellow door, with the switch that puts the power back on
        F: { f: 0, c: 1, ff: 'concrete', cf: 'tiles', l: 11, flicker: true, walls: 'drywall', side: 'drywall' },
        O: { wall: 'breakers', in: 'F' },
        W: { wall: 'breaker', on: 'breakeron', tag: 1, say: 'The power\'s back on. The elevator\'s running!' },
        // the elevator lobby, behind its shutter
        '%': { door: 'tag', tag: 1, f: 0, open: 1, ff: 'marble', cf: 'doortrack', l: 18, walls: 'doorjamb', side: 'shutter', use: 'The shutter\'s down, and there\'s no power to lift it.' },
        // the elevator hall: walking in opens the broken elevator, with the boss in it, and beating the boss
        // brings yours, with the way out in it (its buttons). The doors are each two cells, a half in each.
        '(': Object.assign({}, ROOMS[')'], { trig: 3, trigMsg: 'Ding! Something\'s coming out of the broken elevator!', ding: true, checkpoint: true }),
        '[': { door: 'tag', tag: 3, dh: 1.5, f: 0, open: 1.5, ff: 'liftfloor', cf: 'doortrack', l: 18, walls: 'doorjamb', side: 'liftA1', use: 'OUT OF ORDER, says the sign.' },
        ']': { door: 'tag', tag: 3, dh: 1.5, f: 0, open: 1.5, ff: 'liftfloor', cf: 'doortrack', l: 18, walls: 'doorjamb', side: 'liftA2', use: 'OUT OF ORDER, says the sign.' },
        $: { door: 'tag', tag: 4, dh: 1.5, f: 0, open: 1.5, ff: 'liftfloor', cf: 'doortrack', l: 18, walls: 'doorjamb', side: 'liftB1', use: 'Your elevator won\'t come while that thing\'s loose!' },
        '&': { door: 'tag', tag: 4, dh: 1.5, f: 0, open: 1.5, ff: 'liftfloor', cf: 'doortrack', l: 18, walls: 'doorjamb', side: 'liftB2', use: 'Your elevator won\'t come while that thing\'s loose!' },
        '+': { f: 0, c: 1.5, ff: 'liftfloor', cf: 'liftceil', l: 22, walls: 'liftcar', side: 'liftcar' },
        G: { wall: 'liftcall', use: 'You press the call button. Nothing comes while that thing\'s loose.' },
        E: { wall: 'liftbuttons', on: 'liftbuttonson', exit: true },
        // meeting room 179, with its table and whiteboard, and the putting green in Wade's office
        ':': { f: 0, c: 1.25, ff: 'carpet', cf: 'tiles', cf2: 'lights', l: 24, walls: 'drywall', side: 'drywall' },
        _: { f: 0.45, c: 1.25, ff: 'tabletop', cf: 'tiles', cf2: 'lights', l: 24, walls: 'drywall', side: 'tableside' },
        '^': { wall: 'whiteboard1', in: ':' }, '`': { wall: 'whiteboard2', in: ':' },
        '~': { f: 0.06, c: 1, ff: 'turf', cf: 'tiles', cf2: 'lights', l: 20, walls: 'drywall', side: 'turf' },
      },
      rows: [
          '                                                                                ',
          ' ##################KKKKKKK##AA##################################                ',
          ' #QQX;b;#b***x***s#p!!!!!p#!!!k##mVc##bVm##=q=;;#;=q==;#ZZZZZZa#                ',
          ' #vQX;XX#*SSS*SSS*#!!!!!!!#!m!!#SUUUSSUUUS#;;;;;#;;;;;;LZbZnnZZ#                ',
          ' #XYX;;;#*********#!!!p!!!#!!!!#fHHHHHHHHu#;;;;;#;;c;;;LZZZZZZZN                ',
          ' N;;;;;X#*SSS*SSS*#!!!!!!!#k!!!#HHHTTTtHHH#;;b;;#;;;;;;LZZZZZbZ#                ',
          ' #;X;;;;#**m******#k!!!!!!#!!!!#HHtTyTHHHH#;;;;;#;;;;;;MZxZZZZZ#                ',
          ' N;X;===#*SSS*SSS*#!!!j!!!#!!!!#HHHTTTHHHH#;;;;;#;;;;;;LZZZZZZZN                ',
          ' #;;;=q=#****b****#!!!!!!h#!!!f#HcHHHHHHcH#;;;n;#;;;h;;LZZZZZuZ#                ',
          ' #k;;;;;#u********#!!!!!!!#!!!!#HHHHHHHHHH#;;;;;#;;;;;;#ZZZZZZZ#                ',
          ' ####D#######D########D######D######B#######D#####D#############                ',
          ' N,,,,,,b,,,,,,,,,,,,,,,,,#,,,,,,c,,,,,,,,#,,,,,,,,,,,,,,,,,,,,#                ',
          ' #z,,,,,,,,,,,,,,,,,,e,,,,D,,,,,,,,,,,,b,,D,,,,,,,,,,,,,,,,,,h,N                ',
          ' ########,,######,,####,,#######D#D########,,####,,#######D######NN##NN##NN##   ',
          ' #;;;;;#;;;;;b;;;;;;,h,,,==#=q=;;#;;=q=#;;;;;;p;;;;;;#;z;;;;;;;#z)))))))))czN   ',
          ' N;;;x;#;||||;;||||;,,,,,,=/;;;;;#;d;;;/;;||;|||;||;;#;;;;;;;;;#)))))u))))))N   ',
          ' #;;m;;D;|=q=;;=q=|;,,b,,t,#;m;;;#;;;;;/;;|;;;|;d;|;;#;;c;;;;;;#)h))))))))))####',
          ' N;;;;;#;|;b;;;;;;|;###{####;;;h;#;;;b;#;;|=b;|;m=|;;#;;;;;;;a;#)))##))##)))[>+#',
          ' #=q==;#;||||;;||||;#@@@@@##;;;;;#;;;;;#;;|=;;|;;=|;;#;;;;;;;;;#)))##))##)))]+b#',
          ' #######;;;;;;c;;;;;#@@P@@##OOO#########k;|||||||||;k###########))))))))))))####',
          ' #a;;;z#;||||;;||||;####11##FFF#=q=#=q=#;;|=;;|;;=|;;#z--f------()))))))))))N   ',
          ' N;;;;;#;|=q=;;=q=|;#f<#22#OFmF#;;;#;c;#;;|=cs|;b=|;;%----m---b-()))))))))))#   ',
          ' #;c;;;D;|;;;;;;b;|;#<a#33#WFFF#;b;#;;;#;;|;;;|;h;|;;%----------())))a)))f))G   ',
          ' N;;;f;#;||||;;||||;#}##00#OFFF#;;;#;;;#;;||;|||;||;;#------c---()))))))))))#   ',
          ' #=q=;;#d;;;;h;;;;;;#00000##FFf#;;d#n;;#;;;;;;;;;;;;c#zu--------()))))))))))N   ',
          ' ########,,######,,####J#####I###D###D#####,,####,,#############))))))))))))####',
          ' #,,,,,,,,,,,,,,,,,,,,,,#,,,,,,,,,,,,,,,,,,,,d,#,,,,,,,,,,,,,,,#)))##))##)))$++E',
          ' N,,,,,,,,c,,,,,,,,,,,,,D,,,,,,,,,,,,,,,,,,,,,,D,,,,,,,,,,,,,,,#)))##))##)))&++#',
          ' ###,,,,,,#######D###D####D#########D###D########D######D#######)x))))))))))####',
          ' #,,,,,,,,,,#:::::::::::#;;;;;;#;;;;;;#;;;;;;;;#;;;;;;#;;;;;;;z#))))))u)))))N   ',
          ' #,p,,,,,,,,#:ct::w:t:::#;;;;;;#s;;;;;#;;~~~~~;#;;;;;;#;;;;;;;;#z)))))))))czN   ',
          ' #,,,,,,,,,,`::_______::#;;;m;;#;;b;;;#;;~~9~~;#;;;m;;#;;;;;;;;##NN##NN##NN##   ',
          ' #,,,,,,b,,,^::_______::#;;;;;;#;;;;;;#;;~~~~~;#;;;;;;#;;;;;;;;#                ',
          ' #,,,,,,,,,,#::::t:t::c:#;h;;;;#;;;;;;#;;~~~~~;#;x;;;;#;;f;;;;;#                ',
          ' #e,,,,,,,,x#:::::::::::#;;=q=;#;=q=;;#;;;;;;n;#;;=q=;#;;;=q=;;#                ',
          ' ###N###N######N###N##N####N#N####N#######N#N#####N#N####N##N###                ',
          '                                                                                ',
      ],
    },
  ];

  // ---------- the deathmatch's arena ----------
  // THE SHOP FLOOR: the plant where the air handlers are built, after hours. The hall in the middle has
  // crates to crouch behind, stacks of them and two air handlers to stand behind, and along its top the
  // mezzanine, up a flight of stairs at either end, with crates along its edge and gaps to drop down
  // through. Off the hall: the loading dock, up a step on the right; two offices on the left, with a
  // stairwell up to the storeroom and the mezzanine; and the lunch room underneath, with a duct you can
  // only crawl through to the pump room, and up again to the dock. P is where people come in, facing the
  // middle (centre), and things marks the things only here (and the first aid kits and the coffee are
  // bubble wrap, since your health comes back by itself), with the arena's own cells over the shared
  // ones (see ROOMS).
  const HALL = { c: 3, cf: 'concreteceil', cf2: 'lights', walls: 'plantwall', l: 24 };
  const ARENA_THINGS = { B: 'blaster', Q: 'rifle', O: 'boltbox', f: 'bubblewrap', h: 'bubblewrap' };
  const arenaCells = (hall) => ({
    N: { wall: 'nightwindow' }, S: { wall: 'shutter' },
    // (the offices, a little taller than the ones upstairs, so there's room over you on the first step
    // of the stairwell)
    ',': Object.assign({}, ROOMS[','], { c: 1.25 }), '=': Object.assign({}, ROOMS['='], { c: 1.25 }),
    '*': Object.assign({}, ROOMS['*'], { c: 1.25 }),
    '.': Object.assign({ f: 0, ff: 'concrete', side: 'block' }, hall),
    C: Object.assign({ f: 0.6, ff: 'cratetop', side: 'crate' }, hall), // a crate, to crouch behind
    K: Object.assign({ f: 1.2, ff: 'cratetop', side: 'crate' }, hall), // two, stacked, to stand behind
    U: Object.assign({ f: 1.25, ff: 'ahutop', side: 'ahu' }, hall), // an air handler
    M: Object.assign({ f: 1.25, ff: 'grating', side: 'mezzside' }, hall), // the mezzanine / catwalk
    X: Object.assign({ f: 1.85, ff: 'cratetop', side: 'mezzcrate' }, hall), // a crate on its edge
    L: Object.assign({ f: 0.75, ff: 'concrete', side: 'dockface' }, hall, { l: 22 }), // the loading dock
    1: Object.assign({ f: 0.25, ff: 'concrete', side: 'stepfront' }, hall, { l: 22 }),
    2: Object.assign({ f: 0.5, ff: 'concrete', side: 'stepfront' }, hall, { l: 22 }),
    3: Object.assign({ f: 0.75, ff: 'concrete', side: 'stepfront' }, hall, { l: 22 }),
    4: Object.assign({ f: 1, ff: 'concrete', side: 'stepfront' }, hall, { l: 22 }),
    '^': { f: 1.25, c: 2.5, ff: 'concrete', cf: 'concreteceil', l: 20, walls: 'block', side: 'stepfront' }, // the storeroom
    J: { door: 'door', f: 1.25, open: 2.25, ff: 'sill', cf: 'doortrack', l: 20, walls: 'doorjamb', side: 'door' },
    Y: { f: 0, c: 1.5, ff: 'concrete', cf: 'concreteceil', l: 18, walls: 'block', side: 'stepfront' }, // the pump room
    V: { f: 0, c: 0.55, ff: 'duct', cf: 'duct', l: 12, walls: 'duct', side: 'duct' }, // the duct
  });
  const ARENA = {
    id: 'shopfloor', name: 'THE SHOP FLOOR', centre: [17.5, 12.5],
    things: ARENA_THINGS,
    cells: arenaCells(HALL),
    rows: [
      '#######' + '#NN#'.repeat(7) + '#',
      '#^^^^^#MMMMMMMMMMMMMMMMMMMMMMMMMMMM#',
      '#^^f^^JMMMMMMMMMMMMMMQMMMMMMMMMMMMM#',
      '#^P^^^#MMMOMMMMMMMMMMMMMMMMMMMMMPMM#',
      '#^^^^^#MMXXMMMMXXMMMMXXMMXXMMMMXXMM#',
      '#44####44..................44LLLLLL#',
      '#33####33.......CC.........33LLxLLLS',
      '#22####22..................22LLLLLLS',
      '#11####11..x...............11LLLLLLS',
      '#,,,,,#......................LLLBLL#',
      '#,,f,,#P...UUU.........CC....LLLLLL#',
      '#,,,,,D....UUU...KK..........LLLLLLS',
      '#=,,,,#..........KK.....UUU..LLLLLLS',
      '#=,,,,#..CC.............UUU..LLLLLLS',
      '###D###................h...12LLLLLL#',
      '#,,,,,#.....CC.............12LLLLLL#',
      '#,,,,,#......................LLLLLP#',
      '#,,f,,D..........CC.........PLLLLLLS',
      '#=,,,,#......................LLLLLLS',
      '#=,,,P#......................LLLLLLS',
      '###D######D######D###########' + '##22###',
      '#::::::::::::::::::::########YY11YY#',
      '#:::++::::::++:::::::VVVVVVVVYYYYYY#',
      '#:::++::::::++::::::w########YYfYYY#',
      '#u:::::::P:::::::::::########YYYYPY#',
      '####################################',
    ],
  };
  // THE SHIPPING BAY: a bigger, taller arena (48 x 32) automatically picked for 3 or 4 players,
  // built for sprinting, sliding, crouch-bhopping, wall-jumping and mantling. Wide east-west slide
  // lanes, four central wall-jump pillars around a raised catwalk island, twin north and south
  // mezzanines (with rifles facing each other), offices and a server room on the west with a
  // slide-through duct hatch, a full-length loading dock on the east, and a break room + pump room
  // linked by a duct along the south.
  const HALL2 = { c: 3.4, cf: 'concreteceil', cf2: 'lights', walls: 'plantwall', l: 24 };
  const SHIPPING_BAY = {
    id: 'shippingbay', name: 'THE SHIPPING BAY', centre: [23.5, 15.5],
    things: ARENA_THINGS,
    cells: arenaCells(HALL2),
    rows: [
      '########NN##NN##NN##NN##NN##NN##NN##NN##########',
      '#^^^^^#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#^^^^^#',
      '#^^f^^JMMMMMMMMMMMMMMMMQMMMMMMMMMMMMMMMMMJ^^f^^#',
      '#^P^^^#MMMOMMMMMMMMMMMMMMMMMMMMMMMMMMMPMM#^^^P^#',
      '#^^^^^#MMXXMMMMXXMMMMXXMMMMXXMMMMXXMMMMMM#^^^^^#',
      '#44####44..............................44##44###',
      '#33####33........CC..........CC........33#LLLLL#',
      '#22####22..............................22#LLxLLS',
      '#11####11..x........................x..11#LLLLLS',
      '#,,,,,#...................................LLLLL#',
      '#,,f,,#P....UUU..................UUU......LLBLL#',
      '#,,,,,D.....UUU..................UUU......LLLLLS',
      '#=,,,,#......##..................##.....12LLLLLS',
      '#=,,,,#......##......MMMMMM......##.....12LLLLLS',
      '###D###..........1234MMMMMM4321...........LLLLL#',
      '#*****V..........1234MMfMMM4321...........LLLLLS',
      '#**B**#..............MMMMMM...............LLuLLS',
      '#*****#......##..................##.......LLLLP#',
      '#**x**D......##.......KK.........##.......LLLLLS',
      '###D###...............KK................12LLLLLS',
      '#,,,,,#...CC......................CC....12LLLLL#',
      '#,,f,,D...................................LLLLLS',
      '#=,,,,#P..............CC.................PLLLLLS',
      '#=,,,,#.........11............11..........LLLLLS',
      '#,,,,P#.........22............22..........LLLLL#',
      '###D######D#####33#..........#33##########22####',
      '#:::::::::::::##44#..........#44##YYYYYYYY11YYY#',
      '#::++::::++:::##MMXXMMMMMMMMXXMM##YYYYYYYYYYYYY#',
      '#::++::::++:::##MMOMMMQMMMMMMPMM##YYfYYYYYYYYYY#',
      '#u::::P::::::w##MMMMMMMMMMMMMMMM##YYYYYYYYYYPYY#',
      '#:::::::::::::VVVVVVVVVVVVVVVVVVVVYYYYYYYYYwYYY#',
      '################################################',
    ],
  };
  const ARENAS = [ARENA, SHIPPING_BAY];

  // ---------- reading a level ----------
  // The map, as arrays a cell each (cell i is x + y * w): solid; floor and ceil, heights; wall, a solid
  // cell's picture (0 for the room's own), seen only from the rooms in its wmask (0 for all of them);
  // room, which kind of open cell this is (its character's place in the level's list); walls, the plain
  // walls' picture seen from here; side, the picture down its face; ff and cf, the floor's and the
  // ceiling's; light; flicker; and spec, the cell's character's spec (for doors, switches and the rest).
  // The pictures are numbers, places in tex (tex[0] is '', none).
  function build(level) {
    const rows = level.rows, h = rows.length, w = Math.max(...rows.map((r) => r.length)), n = w * h;
    // (a level's own cells go over the shared ones, for that level)
    const CELLS = level.cells ? Object.assign({}, ROOMS, level.cells) : ROOMS;
    const m = {
      w, h, tex: [''], solid: new Uint8Array(n), floor: new Float64Array(n), ceil: new Float64Array(n),
      wall: new Uint8Array(n), wmask: new Uint32Array(n), room: new Uint8Array(n), walls: new Uint8Array(n),
      side: new Uint8Array(n), ff: new Uint8Array(n), cf: new Uint8Array(n), light: new Uint8Array(n),
      flicker: new Uint8Array(n), spec: new Array(n).fill(null),
    };
    const texOf = (name) => {
      if (!name) return 0;
      let i = m.tex.indexOf(name);
      if (i < 0) { i = m.tex.length; m.tex.push(name); }
      return i;
    };
    const kinds = []; // the open cells' characters, in the order they turn up (room)
    const roomOf = (ch) => { let i = kinds.indexOf(ch); if (i < 0) { i = kinds.length; kinds.push(ch); } return i; };
    const at = (x, y) => (rows[y] || '')[x] || ' ';
    // (and a level's own things, there)
    const TH = level.things ? Object.assign({}, THINGS, level.things) : THINGS;
    const isThing = (ch) => Object.prototype.hasOwnProperty.call(TH, ch);
    const isOpen = (ch) => !isThing(ch) && CELLS[ch] && !CELLS[ch].wall && CELLS[ch].wall !== '';
    // (the rooms the special walls are seen from come first, so each has a bit of its own in wmask)
    for (const k in CELLS) for (const ch of CELLS[k].in || '') if (isOpen(ch) && rows.some((r) => r.includes(ch))) roomOf(ch);
    // what a thing stands on: the floor most of the four cells round it are, or failing those, the
    // nearest one further out
    function standsOn(x, y) {
      for (let d = 1; d < 4; d++) {
        const count = {}, order = [];
        for (let dy = -d; dy <= d; dy++)
          for (let dx = -d; dx <= d; dx++) {
            if (d === 1 ? Math.abs(dx) + Math.abs(dy) !== 1 : Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
            const ch = at(x + dx, y + dy);
            if (!isOpen(ch) || CELLS[ch].door) continue;
            if (!count[ch]) order.push(ch);
            count[ch] = (count[ch] || 0) + 1;
          }
        let best = null;
        for (const ch of order) if (best === null || count[ch] > count[best]) best = ch;
        if (best) return best;
      }
      throw new Error('nothing to stand on at ' + x + ', ' + y);
    }
    const things = [];
    let start = null;
    const starts = []; // (every P, for the deathmatch)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let ch = at(x, y);
        if (isThing(ch)) {
          if (TH[ch] === 'start') starts.push(start = { x: x + 0.5, y: y + 0.5 });
          else things.push({ kind: TH[ch], x: x + 0.5, y: y + 0.5 });
          ch = standsOn(x, y);
        }
        const s = CELLS[ch], i = x + y * w;
        if (!s) throw new Error('no such cell as ' + JSON.stringify(ch) + ' at ' + x + ', ' + y);
        m.spec[i] = s;
        if (s.wall !== undefined) {
          m.solid[i] = 1; m.wall[i] = texOf(s.wall);
          continue;
        }
        m.room[i] = roomOf(ch);
        m.floor[i] = s.f; m.ceil[i] = s.door ? s.f : s.c;
        m.walls[i] = texOf(s.walls); m.side[i] = texOf(s.side);
        m.ff[i] = texOf(s.ff);
        m.cf[i] = texOf(s.cf2 && x % 3 === 1 && y % 3 === 1 ? s.cf2 : s.cf);
        m.light[i] = s.l; m.flicker[i] = s.flicker ? 1 : 0;
      }
    // (the pictures a switch turns into, so they're ready)
    for (const k in CELLS) if (CELLS[k].on) texOf(CELLS[k].on);
    // the special walls only seen from some rooms
    for (let i = 0; i < n; i++) {
      const s = m.spec[i];
      if (!s || !s.in) continue;
      for (const ch of s.in) { const r = kinds.indexOf(ch); if (r >= 0) m.wmask[i] |= 1 << r; }
    }
    // subtle per-cell lighting contrast: brighter under ceiling fixtures and near glowing walls/props,
    // dimmer tucked into corners and alcoves
    const GLOW_WALL = new Set(['tv1', 'tv2', 'glassdoors', 'exit', 'switch', 'racks', 'firstaidwall', 'engraver', 'liftcall', 'liftbuttons', 'breaker']);
    const GLOW_DECOR = new Set(['console', 'cabinet', 'pinball', 'cooler', 'monitor']);
    const litProp = new Uint8Array(n);
    for (const th of things) {
      if (!GLOW_DECOR.has(th.kind)) continue;
      const cx = Math.floor(th.x), cy = Math.floor(th.y);
      for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h) litProp[nx + ny * w] = 1;
      }
    }
    const lightsTex = m.tex.indexOf('lights');
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = x + y * w;
        if (m.solid[i]) continue;
        let dl = 0, walls = 0, nearGlow = litProp[i];
        const underLight = lightsTex > 0 && m.cf[i] === lightsTex;
        if (underLight) dl += 3;
        for (const nb of [i - 1, i + 1, i - w, i + w]) {
          if (m.solid[nb]) {
            walls++;
            if (GLOW_WALL.has(m.tex[m.wall[nb]])) nearGlow = 1;
          }
        }
        if (nearGlow) dl += 2;
        if (walls >= 2 && !underLight && !nearGlow) dl -= 2;
        m.light[i] = Math.max(4, Math.min(31, m.light[i] + dl));
      }
    if (!start) throw new Error('no P to start at');
    m.kinds = kinds;
    return { m, things, start, starts };
  }

  // ---------- finding your way about a grid ----------
  // Walk the cells a line from (x, y) going (dx, dy) passes through, as far as t = tMax (in lots of
  // (dx, dy)), calling visit(i, t, side) for each cell it goes into after the first: t where it goes in,
  // side 0 if it went in across a line of x, 1 a line of y. Stops when visit says true, and returns that
  // t; -1 if it got to tMax first, or -2 if it went off the map.
  function march(m, x, y, dx, dy, tMax, visit) {
    let cx = Math.floor(x), cy = Math.floor(y);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    const ddx = dx ? Math.abs(1 / dx) : Infinity, ddy = dy ? Math.abs(1 / dy) : Infinity;
    let tx = dx ? (dx > 0 ? cx + 1 - x : x - cx) * ddx : Infinity;
    let ty = dy ? (dy > 0 ? cy + 1 - y : y - cy) * ddy : Infinity;
    for (;;) {
      let t, side;
      if (tx < ty) { t = tx; cx += sx; tx += ddx; side = 0; } else { t = ty; cy += sy; ty += ddy; side = 1; }
      if (t > tMax) return -1;
      if (cx < 0 || cy < 0 || cx >= m.w || cy >= m.h) return -2;
      if (visit(cx + cy * m.w, t, side)) return t;
    }
  }
  const cellAt = (m, x, y) => {
    const cx = Math.floor(x), cy = Math.floor(y);
    return cx < 0 || cy < 0 || cx >= m.w || cy >= m.h ? -1 : cx + cy * m.w;
  };
  // Whether the line from (x0, y0, z0) to (x1, y1, z1) is clear: no wall in the way, and it never
  // goes under a floor or over a ceiling.
  function sight(m, x0, y0, z0, x1, y1, z1) {
    let prev = cellAt(m, x0, y0);
    if (prev < 0 || m.solid[prev]) return false;
    const last = cellAt(m, x1, y1);
    if (prev === last) return true;
    let ok = true;
    const r = march(m, x0, y0, x1 - x0, y1 - y0, 1, (i, t) => {
      const z = z0 + (z1 - z0) * t;
      if (m.solid[i] || z < m.floor[i] || z > m.ceil[i] || z < m.floor[prev] || z > m.ceil[prev]) { ok = false; return true; }
      prev = i;
      return i === last;
    });
    return ok && r !== -2;
  }
  // How far a line from (x, y) at height z going (dx, dy) gets before it hits something
  function traceWall(m, x, y, z, dx, dy, tMax) {
    let prev = cellAt(m, x, y);
    const t = march(m, x, y, dx, dy, tMax, (i) => {
      const hit = m.solid[i] || z < m.floor[i] || z > m.ceil[i];
      prev = i;
      return hit;
    });
    return t < 0 ? tMax : t;
  }
  // The highest floor and the lowest ceiling under a square (x, y, half its width r), into UF and UC;
  // false if any of it is over something solid or off the map.
  let UF = 0, UC = 0;
  function under(m, x, y, r) {
    UF = -Infinity; UC = Infinity;
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r - 1e-9), y0 = Math.floor(y - r), y1 = Math.floor(y + r - 1e-9);
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++) {
        if (cx < 0 || cy < 0 || cx >= m.w || cy >= m.h) return false;
        const i = cx + cy * m.w;
        if (m.solid[i]) return false;
        if (m.floor[i] > UF) UF = m.floor[i];
        if (m.ceil[i] < UC) UC = m.ceil[i];
      }
    return true;
  }

  // ---------- random numbers, from the game's own seed ----------
  function rnd(g) {
    let t = (g.seed = (g.seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const roll = (g, [lo, hi]) => lo + Math.floor(rnd(g) * (hi - lo + 1));
  const wrapAngle = (a) => { a %= Math.PI * 2; return a < 0 ? a + Math.PI * 2 : a; };
  const num = (v, lo, hi) => (typeof v === 'number' && v === v ? Math.max(lo, Math.min(hi, v)) || 0 : 0);

  // ---------- a game ----------
  function create(opts = {}) {
    if (opts.dm) return createDM(opts);
    const g = {
      seed: (opts.seed | 0) || 1, level: Math.max(0, Math.min(LEVELS.length - 1, opts.level | 0)), t: 0, phase: 'play',
      points: 0, events: [], players: [], mons: [], items: [], decor: [], shots: [], doors: [], switched: [],
      found: [], triggered: [], stats: null, bonus: null, map: null, flowD: null, flowAt: -1, nextId: 1,
    };
    // what each player is carrying from level to level
    const kit = () => ({ hp: START.hp, armour: START.armour, armourClass: 0, ammo: Object.assign({}, START.ammo), owned: START.owned.slice() });
    g.players = (opts.players && opts.players.length ? opts.players : [{ name: 'You' }]).map((pl) => Object.assign({ name: String(pl.name || 'You').slice(0, 20) }, kit()));
    start(g);

    g.step = (inputs) => step(g, inputs || []);
    g.next = () => {
      if (g.level + 1 >= LEVELS.length) return false;
      g.level++;
      start(g);
      return true;
    };
    g.score = () => g.points;
    g.save = () => save(g);
    g.load = (s) => load(g, s);
    g.sight = (x0, y0, z0, x1, y1, z1) => sight(g.map, x0, y0, z0, x1, y1, z1);
    return g;
  }

  // Set up the level g.level, with the players at the start carrying what they had.
  function start(g) {
    const L = LEVELS[g.level], { m, things, start: s } = build(L);
    g.map = m; g.t = 0; g.phase = 'play'; g.bonus = null;
    g.mons = []; g.items = []; g.decor = []; g.shots = []; g.switched = []; g.found = []; g.triggered = [];
    g.flowD = new Int16Array(m.w * m.h); g.flowAt = -1;
    for (const th of things) {
      const o = { id: g.nextId++, kind: th.kind, x: th.x, y: th.y, z: 0 };
      if (KINDS[th.kind]) {
        const K = KINDS[th.kind];
        Object.assign(o, { r: K.r, h: K.h, hp: K.hp, st: 'idle', t: 0, ang: L.face || 0, react: 0, cool: 0, walk: 0, stuck: 0, wander: 0, cx: 0, cy: 0, sees: false });
        g.mons.push(o);
      } else if (ITEMS[th.kind]) { Object.assign(o, { taken: false }); g.items.push(o); }
      else {
        const D = DECOR[th.kind];
        Object.assign(o, { r: D.r, h: D.h });
        if (D.hp) Object.assign(o, { hp: D.hp, st: 'ok', t: 0, by: 0 });
        g.decor.push(o);
      }
      if (under(m, o.x, o.y, 0.01)) o.z = UF;
    }
    g.doors = [];
    for (let i = 0; i < m.w * m.h; i++) {
      const sp = m.spec[i];
      if (sp && sp.door) g.doors.push({ i, kind: sp.door, tag: sp.tag || 0, open: sp.open, shut: sp.f, h: sp.f, st: 'shut', wait: 0 });
    }
    const secrets = new Set();
    for (const sp of m.spec) if (sp && sp.secret) secrets.add(sp.secret);
    g.stats = { kills: 0, items: 0, secrets: 0, ofKills: g.mons.length, ofItems: g.items.filter((it) => !ITEMS[it.kind].fob).length, ofSecrets: secrets.size };
    g.players.forEach((p, k) => {
      Object.assign(p, {
        x: s.x + (k % 2) * 0.6, y: s.y + Math.floor(k / 2) * 0.6, z: 0, vx: 0, vy: 0, vz: 0, ang: L.face || 0,
        r: R, h: TALL, dead: false, weapon: p.owned[2] && p.ammo.slugs ? 2 : 1, pending: -1, wst: 'raise', wt: RAISE,
        shot: -100, refire: 0, fobs: { red: false, blue: false, yellow: false }, pain: 0, hurtFrom: 0, bonus: 0, cell: -1,
      });
      if (!p.owned[p.weapon]) p.weapon = 0;
      if (under(m, p.x, p.y, R)) p.z = UF;
    });
  }

  // ---------- a tick ----------
  function step(g, inputs) {
    g.events = [];
    if (g.phase !== 'play') return;
    g.t++;
    g.players.forEach((p, k) => playerTick(g, p, k, clean(inputs[k])));
    if (g.phase !== 'play') return;
    doorsTick(g);
    if (g.flowAt < 0 || g.t - g.flowAt >= FLOW_EVERY) flow(g);
    for (const mo of g.mons) monTick(g, mo);
    shotsTick(g);
    decorTick(g);
  }
  // what came in, made safe to use (it might come from another player's copy of the game)
  // (dm: a deathmatch's, where a turn can be two ticks' at once, from the game server catching up, and
  // there's pitch and crouch too)
  function clean(inp, dm) {
    inp = inp && typeof inp === 'object' ? inp : {};
    const tmax = dm ? DM_TURN_MAX * 2 : TURN_MAX;
    const o = {
      move: num(inp.move, -1, 1), strafe: num(inp.strafe, -1, 1), turn: num(inp.turn, -tmax, tmax),
      fire: !!inp.fire, use: !!inp.use, weapon: Math.floor(num(inp.weapon, 0, WEAPONS.length)), cycle: Math.sign(num(inp.cycle, -1, 1)),
    };
    if (dm) {
      o.pitch = num(inp.pitch, -DM_PITCH, DM_PITCH); o.crouch = !!inp.crouch; o.reload = !!inp.reload;
      o.jump = inp.jump === 2 ? 2 : inp.jump ? 1 : 0; o.sprint = !!inp.sprint;
    }
    return o;
  }

  // Is anything in the way of o standing at (x, y)? Solid cells, a step too high, too little headroom, or
  // something solid (unless it's already in o's way where o is, and o's moving off it).
  function fits(g, o, x, y, stepMax = STEP) {
    const m = g.map;
    if (!under(m, x, y, o.r)) return false;
    if (UF - o.z > stepMax + 1e-9) return false;
    if (UC - Math.max(UF, o.z) < o.h - 1e-9) return false;
    for (const t of solids(g)) {
      if (t === o) continue;
      const gap = t.r + o.r;
      if (Math.abs(t.x - x) >= gap || Math.abs(t.y - y) >= gap) continue;
      if (o.z >= t.z + t.h || t.z >= o.z + o.h) continue;
      // (already overlapping and getting further apart is allowed, so nothing's stuck for good)
      const was = Math.max(Math.abs(t.x - o.x), Math.abs(t.y - o.y)), now = Math.max(Math.abs(t.x - x), Math.abs(t.y - y));
      if (was < gap && now > was) continue;
      return false;
    }
    return true;
  }
  // everything that gets in the way: players, monsters still standing, and intact solid decor
  function* solids(g) {
    for (const p of g.players) if (!p.dead) yield p;
    for (const mo of g.mons) if (mo.st !== 'die' && mo.st !== 'dead') yield mo;
    for (const d of g.decor) if (DECOR[d.kind].solid && d.st !== 'boom' && d.st !== 'gone') yield d;
  }
  // Move o by (dx, dy) as far as it can go, sliding along whatever stops it, a bit at a time so nothing
  // goes through a thin wall, and up any steps on the way. Returns how far it got.
  function slide(g, o, dx, dy) {
    if (!dx && !dy) return 0;
    const stepMax = g.dm && o.vz !== undefined && (!under(g.map, o.x, o.y, o.r) || o.z > UF + 1e-6) ? AIR_STEP : STEP;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (o.r * 0.8)));
    const sx = dx / n, sy = dy / n;
    let moved = 0, bx = false, by = false;
    for (let k = 0; k < n; k++) {
      const mx = bx ? 0 : sx, my = by ? 0 : sy;
      if (!mx && !my) break;
      if (fits(g, o, o.x + mx, o.y + my, stepMax)) { o.x += mx; o.y += my; moved += Math.hypot(mx, my); }
      else if (mx && fits(g, o, o.x + mx, o.y, stepMax)) { o.x += mx; moved += Math.abs(mx); by = true; }
      else if (my && fits(g, o, o.x, o.y + my, stepMax)) { o.y += my; moved += Math.abs(my); bx = true; }
      else { bx = by = true; break; }
      // (up a step as soon as you're on it; and a monster, which doesn't fall the way you do, down one
      // as soon as it's off it)
      if (under(g.map, o.x, o.y, o.r) && (o.z < UF || o.vz === undefined)) {
        if (o.vz !== undefined && UF > o.z + 1e-6) o.vz = 0;
        o.z = UF;
      }
    }
    if (o.vx !== undefined) { if (bx) o.vx = 0; if (by) o.vy = 0; }
    return moved;
  }

  // ---------- you ----------
  function playerTick(g, p, k, inp) {
    const m = g.map;
    if (p.pain > 0) p.pain--;
    if (p.bonus > 0) p.bonus--;
    if (p.refire > 0) p.refire--;
    if (p.dead) return;
    p.ang = wrapAngle(p.ang + inp.turn);
    walk(g, p, k, inp.move, inp.strafe, 1);
    // somewhere new: a secret or a walk-over trigger?
    const c = cellAt(m, p.x, p.y);
    if (c !== p.cell) {
      p.cell = c;
      const sp = m.spec[c];
      if (sp && sp.secret && !g.found.includes(sp.secret)) {
        g.found.push(sp.secret); g.stats.secrets++; g.points += 1000;
        g.events.push({ e: 'secret', p: k, msg: 'You found a secret!' });
      }
      if (sp && sp.trig && !g.triggered.includes(sp.trig)) {
        g.triggered.push(sp.trig);
        for (const d of g.doors) if (d.tag === sp.trig) openDoor(g, d);
        if (sp.trigMsg) g.events.push({ e: 'say', p: k, msg: sp.trigMsg, ding: !!sp.ding });
        if (sp.checkpoint) g.events.push({ e: 'checkpoint', p: k });
      }
    }
    // picking things up
    for (const it of g.items) {
      if (it.taken || Math.abs(it.x - p.x) > R + 0.25 || Math.abs(it.y - p.y) > R + 0.25 || Math.abs(it.z - p.z) > 0.5) continue;
      pickUp(g, p, k, it);
    }
    weaponTick(g, p, k, inp);
    if (inp.use) use(g, p, k);
  }
  // Walking (forward fx, right fy, at speed times the usual) and falling (solo mode).
  function walk(g, p, k, fx, fy, speed) {
    const m = g.map;
    // pushing: on the ground, or a little while you're falling
    under(m, p.x, p.y, R);
    const ground = p.z <= UF + 1e-6, push = ACC * (ground ? 1 : AIR) * speed;
    const len = Math.hypot(fx, fy);
    if (len > 1) { fx /= len; fy /= len; }
    const ca = Math.cos(p.ang), sa = Math.sin(p.ang);
    p.vx += (ca * fx - sa * fy) * push;
    p.vy += (sa * fx + ca * fy) * push;
    slide(g, p, p.vx, p.vy);
    // falling, and landing
    under(m, p.x, p.y, R);
    if (p.z > UF + 1e-6) {
      p.vz -= GRAVITY; p.z += p.vz;
      if (p.z <= UF) { if (p.vz < -0.06) g.events.push({ e: 'land', p: k }); p.z = UF; p.vz = 0; }
    } else { p.z = UF; p.vz = 0; }
    if (p.z <= UF + 1e-6) {
      p.vx *= FRICTION; p.vy *= FRICTION;
      if (Math.abs(p.vx) < 1e-4) p.vx = 0;
      if (Math.abs(p.vy) < 1e-4) p.vy = 0;
    }
  }
  function pickUp(g, p, k, it) {
    const I = ITEMS[it.kind];
    if (I.hp) { if (p.hp >= I.max) return; p.hp = Math.min(I.max, p.hp + I.hp); }
    if (I.armour) { if (p.armour >= I.max) return; p.armour = Math.min(I.max, p.armour + I.armour); if (!p.armourClass) p.armourClass = 1; }
    if (I.vest) { if (p.armour >= I.vest) return; p.armour = I.vest; p.armourClass = 1; }
    if (I.shield) { if (p.shield >= DM.shield) return; p.shield = Math.min(DM.shield, p.shield + I.shield); }
    if (I.weapon) {
      const had = p.owned[I.weapon];
      if (had && p.ammo[I.ammo] >= AMMO_MAX[I.ammo]) return;
      p.owned[I.weapon] = true;
      let n = I.n;
      // (in a deathmatch, one you didn't have comes loaded, and doesn't yank your gun away mid-fight)
      if (p.mag && !had) { const load = Math.min(n, DM_WEAPONS[I.weapon].mag); p.mag[I.weapon] = load; n -= load; }
      p.ammo[I.ammo] = Math.min(AMMO_MAX[I.ammo], p.ammo[I.ammo] + n);
      if (!had && (!g.dm || (!p.refire && p.wst !== 'reload'))) switchTo(p, I.weapon);
    } else if (I.ammo) {
      if (p.ammo[I.ammo] >= AMMO_MAX[I.ammo]) return;
      const empty = !p.ammo[I.ammo];
      p.ammo[I.ammo] = Math.min(AMMO_MAX[I.ammo], p.ammo[I.ammo] + I.n);
      // (out of everything, with only the stapler: back to the weapon that takes this)
      if (empty && p.weapon === 0) { const w = WEAPONS.findIndex((W, n) => W.ammo === I.ammo && p.owned[n]); if (w > 0) switchTo(p, w); }
    }
    if (I.fob) p.fobs[I.fob] = true;
    it.taken = true;
    p.bonus = 12;
    if (g.dm) it.back = g.t + (it.kind === 'rifle' ? DM.back.rifle : I.weapon ? DM.back.weapon : I.shield ? DM.back.shield : DM.back.other);
    else if (!I.fob) { g.stats.items++; g.points += 25; }
    g.events.push({ e: 'pickup', p: k, kind: it.kind, msg: I.msg });
  }
  function switchTo(p, w) {
    if (w === p.weapon && p.pending < 0) return;
    p.pending = w;
    if (p.wst !== 'lower') { p.wst = 'lower'; p.wt = RAISE; }
  }
  const hasAmmo = (p, w) => !WEAPONS[w].ammo || p.ammo[WEAPONS[w].ammo] > 0 || !!(p.mag && p.mag[w] > 0);
  // (a deathmatch: whether the gun in your hands has room in its magazine and you have some to fill it)
  const canReload = (p) => { const W = DM_WEAPONS[p.weapon]; return !!(p.mag && W.mag && p.mag[p.weapon] < W.mag && p.ammo[W.ammo] > 0); };
  function startReload(g, p, k) {
    p.wst = 'reload'; p.wt = DM_WEAPONS[p.weapon].reload;
    g.events.push({ e: 'reload', p: k, w: WEAPONS[p.weapon].id });
  }
  // the best weapon you have ammo for
  const bestWeapon = (p) => { for (let w = WEAPONS.length - 1; w > 0; w--) if (p.owned[w] && hasAmmo(p, w)) return w; return 0; };
  function weaponTick(g, p, k, inp, snap) {
    let want = -1;
    if (inp.weapon) want = inp.weapon - 1;
    if (inp.cycle) {
      const now = p.pending >= 0 ? p.pending : p.weapon;
      for (let d = 1; d < WEAPONS.length; d++) {
        const w = (now + inp.cycle * d + WEAPONS.length * 4) % WEAPONS.length;
        if (p.owned[w] && hasAmmo(p, w)) { want = w; break; }
      }
    }
    if (want >= 0 && p.owned[want] && want !== (p.pending >= 0 ? p.pending : p.weapon)) switchTo(p, want);
    if (p.wst === 'lower') {
      if (--p.wt <= 0) { p.weapon = p.pending >= 0 ? p.pending : p.weapon; p.pending = -1; p.wst = 'raise'; p.wt = RAISE; g.events.push({ e: 'raise', p: k }); }
    } else if (p.wst === 'raise') {
      if (--p.wt <= 0) p.wst = 'ready';
    } else if (p.wst === 'reload') {
      // (a deathmatch: the magazine filled from what you carry, once it's done)
      if (--p.wt <= 0) {
        const W = DM_WEAPONS[p.weapon], n = Math.min(W.mag - p.mag[p.weapon], p.ammo[W.ammo]);
        p.mag[p.weapon] += n; p.ammo[W.ammo] -= n; p.wst = 'ready'; p.wt = 0;
        g.events.push({ e: 'reloaded', p: k, w: W.id });
      }
    } else {
      if (inp.reload && canReload(p)) startReload(g, p, k);
      else if (p.wt > 0) p.wt--;
      else if (!hasAmmo(p, p.weapon)) switchTo(p, bestWeapon(p));
      else if (p.mag && DM_WEAPONS[p.weapon].mag && !p.mag[p.weapon]) startReload(g, p, k); // (empty)
      else if (inp.fire) fire(g, p, k, snap);
    }
  }
  function fire(g, p, k, snap) {
    // (in a deathmatch, the weapon as it is there, and a shot from its magazine)
    const W = g.dm ? DM_WEAPONS[p.weapon] : WEAPONS[p.weapon];
    if (W.ammo) { if (g.dm) p.mag[p.weapon]--; else p.ammo[W.ammo]--; }
    p.wt = W.delay; p.shot = g.t;
    g.events.push({ e: 'fire', p: k, w: W.id });
    if (g.dm) { dmFire(g, p, k, W, snap); return; }
    if (W.melee) { melee(g, p, k, W); return; }
    noise(g, p);
    const steady = !p.refire && W.pellets === 1;
    for (let n = 0; n < W.pellets; n++) {
      const a = p.ang + (steady ? 0 : (rnd(g) - rnd(g)) * W.spread);
      hitscan(g, p, k, a, roll(g, W.dmg));
    }
    p.refire = W.delay + REFIRE;
  }
  // A shot along angle a: whatever's in line that it can reach (a monster or a blastable tank), or the wall.
  // Checks midpoint first, then upper body (0.85 * h) so enemies visible over tables, desks and cubicles can be hit.
  function hitscan(g, p, k, a, dmg) {
    const m = g.map, ca = Math.cos(a), sa = Math.sin(a), ez = p.z + EYE - 0.08;
    const hitZ = (o) => {
      const mid = o.z + o.h * 0.5;
      if (sight(m, p.x, p.y, ez, o.x, o.y, mid)) return mid;
      const top = o.z + o.h * 0.85;
      return sight(m, p.x, p.y, ez, o.x, o.y, top) ? top : null;
    };
    let best = null, bestD = RANGE, bestZ = ez, isDecor = false;
    for (const mo of g.mons) {
      if (mo.st === 'die' || mo.st === 'dead') continue;
      const dx = mo.x - p.x, dy = mo.y - p.y, d = dx * ca + dy * sa;
      if (d <= 0 || d >= bestD || Math.abs(-dx * sa + dy * ca) > mo.r + 0.04) continue;
      const hz = hitZ(mo);
      if (hz === null) continue;
      best = mo; bestD = d; bestZ = hz; isDecor = false;
    }
    for (const dr of g.decor) {
      if (!DECOR[dr.kind].blast || dr.st === 'boom' || dr.st === 'gone') continue;
      const dx = dr.x - p.x, dy = dr.y - p.y, d = dx * ca + dy * sa;
      if (d <= 0 || d >= bestD || Math.abs(-dx * sa + dy * ca) > dr.r + 0.04) continue;
      const hz = hitZ(dr);
      if (hz === null) continue;
      best = dr; bestD = d; bestZ = hz; isDecor = true;
    }
    if (best) {
      g.events.push({ e: 'hit', id: best.id, p: k, x: p.x + ca * bestD, y: p.y + sa * bestD, z: bestZ, kind: best.kind });
      if (isDecor) hurtDecor(g, best, dmg, k); else hurtMon(g, best, dmg, k);
      return;
    }
    const t = traceWall(m, p.x, p.y, ez, ca, sa, RANGE);
    g.events.push({ e: 'puff', p: k, x: p.x + ca * (t - 0.03), y: p.y + sa * (t - 0.03), z: ez });
  }
  function melee(g, p, k, W) {
    const m = g.map, ca = Math.cos(p.ang), sa = Math.sin(p.ang), ez = p.z + EYE - 0.2;
    let best = null, bestD = W.reach + 0.3, isDecor = false;
    for (const mo of g.mons) {
      if (mo.st === 'die' || mo.st === 'dead') continue;
      const dx = mo.x - p.x, dy = mo.y - p.y, d = dx * ca + dy * sa;
      if (d <= 0 || d - mo.r > W.reach || d >= bestD || Math.abs(-dx * sa + dy * ca) > mo.r + 0.25) continue;
      if (!sight(m, p.x, p.y, ez, mo.x, mo.y, mo.z + mo.h * 0.5)) continue;
      best = mo; bestD = d; isDecor = false;
    }
    for (const dr of g.decor) {
      if (!DECOR[dr.kind].blast || dr.st === 'boom' || dr.st === 'gone') continue;
      const dx = dr.x - p.x, dy = dr.y - p.y, d = dx * ca + dy * sa;
      if (d <= 0 || d - dr.r > W.reach || d >= bestD || Math.abs(-dx * sa + dy * ca) > dr.r + 0.25) continue;
      if (!sight(m, p.x, p.y, ez, dr.x, dr.y, dr.z + dr.h * 0.5)) continue;
      best = dr; bestD = d; isDecor = true;
    }
    if (best) {
      g.events.push({ e: 'staple', id: best.id, p: k, x: best.x, y: best.y, z: best.z + best.h * 0.5, kind: best.kind });
      if (isDecor) hurtDecor(g, best, roll(g, W.dmg), k); else hurtMon(g, best, roll(g, W.dmg), k);
      noise(g, p);
    } else if (traceWall(m, p.x, p.y, ez, ca, sa, W.reach) < W.reach) g.events.push({ e: 'thunk', p: k });
  }
  // Opening a door or pressing a switch in front of you.
  function use(g, p, k) {
    const m = g.map;
    let done = false;
    march(m, p.x, p.y, Math.cos(p.ang), Math.sin(p.ang), USE, (i) => {
      const sp = m.spec[i];
      if (sp && sp.door) {
        // (one only a tag opens, open: on past it, to what's beyond)
        const d = g.doors.find((dd) => dd.i === i);
        if (d && d.kind === 'tag' && d.st === 'open') return false;
        useDoor(g, p, k, i); done = true; return true;
      }
      if (!m.solid[i]) return false;
      if (sp && (sp.tag || sp.exit) && m.wall[i] !== m.tex.indexOf(sp.on)) { pressSwitch(g, p, k, i); done = true; }
      else if (sp && sp.use) { g.events.push({ e: 'say', p: k, msg: sp.use }); done = true; }
      return true;
    });
    if (!done) g.events.push({ e: 'oof', p: k });
  }
  function useDoor(g, p, k, i) {
    const d = g.doors.find((dd) => dd.i === i), sp = g.map.spec[i];
    if (!d) return;
    if (d.kind === 'tag') { g.events.push({ e: 'say', p: k, msg: sp.use || 'It won\'t open.' }); return; }
    if (d.kind === 'red' || d.kind === 'blue' || d.kind === 'yellow') {
      if (!p.fobs[d.kind]) { g.events.push({ e: 'say', p: k, msg: 'You need the ' + d.kind + ' security fob for this door.', locked: true }); return; }
    }
    // (a door that's open, or on its way, shuts again; one that's shutting goes back up)
    if (d.kind === 'door' && (d.st === 'open' || d.st === 'opening')) { d.st = 'closing'; g.events.push({ e: 'door', i, open: false, p: k }); return; }
    if (d.kind === 'secret' && d.st !== 'shut') return;
    openDoor(g, d, k);
  }
  // (k: who opened it, if somebody did)
  function openDoor(g, d, k) {
    if (d.st === 'opening' || d.st === 'open') return;
    d.st = 'opening';
    g.events.push(k === undefined ? { e: 'door', i: d.i, open: true } : { e: 'door', i: d.i, open: true, p: k });
  }
  function pressSwitch(g, p, k, i) {
    const m = g.map, sp = m.spec[i];
    m.wall[i] = m.tex.indexOf(sp.on);
    g.switched.push(i);
    g.events.push({ e: 'switch', p: k, i });
    if (sp.exit) { finish(g); return; }
    for (const d of g.doors) if (d.tag === sp.tag) openDoor(g, d);
    g.events.push({ e: 'say', p: k, msg: sp.say || 'Something opened somewhere.' });
  }
  // the end of a level: the bonuses
  function finish(g) {
    const p = g.players[0], s = g.stats, L = LEVELS[g.level];
    const b = {
      time: Math.max(0, Math.floor((L.par * 60 - g.t) / 60)) * 25,
      health: Math.max(0, p.hp) * 10,
      kills: s.kills >= s.ofKills ? 2000 : 0, items: s.items >= s.ofItems ? 1000 : 0, secrets: s.secrets >= s.ofSecrets ? 2000 : 0,
    };
    g.bonus = b;
    g.points += b.time + b.health + b.kills + b.items + b.secrets;
    g.phase = 'done';
    g.events.push({ e: 'exit' });
  }
  // A shot is heard by every monster within HEAR cells of you, going by way of open cells and doorways
  // that aren't shut.
  function noise(g, p) {
    const m = g.map, n = m.w * m.h, from = cellAt(m, p.x, p.y);
    if (from < 0) return;
    const dist = new Int16Array(n).fill(-1), q = [from];
    dist[from] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      if (dist[c] >= HEAR) continue;
      for (const nb of [c - 1, c + 1, c - m.w, c + m.w]) {
        if (nb < 0 || nb >= n || dist[nb] >= 0 || m.solid[nb] || m.ceil[nb] - m.floor[nb] < 0.05) continue;
        dist[nb] = dist[c] + 1; q.push(nb);
      }
    }
    for (const mo of g.mons) {
      if (mo.st !== 'idle') continue;
      const c = cellAt(m, mo.x, mo.y);
      if (c >= 0 && dist[c] >= 0) wake(g, mo);
    }
  }
  // Something hurts you: armour takes its share, and you might be done for.
  function hurt(g, k, n, fromX, fromY) {
    const p = g.players[k];
    if (p.dead || g.phase !== 'play') return;
    if (p.armour) {
      const saved = Math.min(p.armour, p.armourClass === 2 ? Math.floor(n / 2) : Math.floor(n / 3));
      p.armour -= saved; n -= saved;
      if (!p.armour) p.armourClass = 0;
    }
    p.hp -= n;
    p.pain = Math.min(60, p.pain + 8 + n);
    p.hurtFrom = Math.atan2(fromY - p.y, fromX - p.x);
    g.events.push({ e: 'hurt', p: k, n });
    if (p.hp <= 0) {
      p.hp = 0; p.dead = true;
      g.events.push({ e: 'dead', p: k });
      if (g.players.every((pl) => pl.dead)) g.phase = 'dead';
    }
  }

  // ---------- doors ----------
  function doorsTick(g) {
    const m = g.map;
    for (const d of g.doors) {
      if (d.st === 'opening') {
        d.h = Math.min(d.open, d.h + DOOR_SPEED);
        if (d.h >= d.open) { d.st = 'open'; d.wait = DOOR_WAIT; }
      } else if (d.st === 'open') {
        if (!g.dm && (d.kind === 'door' || d.kind === 'red' || d.kind === 'blue' || d.kind === 'yellow')) {
          if (--d.wait <= 0) { d.st = 'closing'; g.events.push({ e: 'door', i: d.i, open: false }); }
        }
      } else if (d.st === 'closing') {
        const h = Math.max(d.shut, d.h - DOOR_SPEED);
        // (somebody in the way: it goes back up)
        const x = d.i % m.w, y = Math.floor(d.i / m.w);
        let blocked = false;
        for (const t of solids(g)) {
          if (t.x + t.r > x && t.x - t.r < x + 1 && t.y + t.r > y && t.y - t.r < y + 1 && t.z + t.h > h) { blocked = true; break; }
        }
        if (blocked) { d.st = 'opening'; g.events.push({ e: 'door', i: d.i, open: true }); }
        else { d.h = h; if (h <= d.shut) d.st = 'shut'; }
      }
      m.ceil[d.i] = d.h;
    }
  }

  // ---------- the monsters ----------
  // How many steps every cell is from you, for a monster to walk (-1 for ones it can't): it can go up a
  // step no higher than STEP, and through a door, which it opens on the way.
  function flow(g) {
    const m = g.map, d = g.flowD, n = m.w * m.h;
    d.fill(-1);
    g.flowAt = g.t;
    const p = g.players.find((pl) => !pl.dead);
    if (!p) return;
    const from = cellAt(m, p.x, p.y);
    if (from < 0) return;
    const q = [from];
    d[from] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      for (const nb of [c - 1, c + 1, c - m.w, c + m.w]) {
        if (nb < 0 || nb >= n || d[nb] >= 0 || m.solid[nb]) continue;
        if (m.floor[c] - m.floor[nb] > STEP) continue;
        const sp = m.spec[nb];
        if (m.ceil[nb] - m.floor[nb] < 0.6 && !(sp && sp.door === 'door')) continue;
        d[nb] = d[c] + 1; q.push(nb);
      }
    }
  }
  function wake(g, mo) {
    if (mo.st !== 'idle') return;
    setSt(mo, 'chase');
    mo.react = KINDS[mo.kind].react;
    g.events.push({ e: 'sight', kind: mo.kind, id: mo.id, x: mo.x, y: mo.y });
  }
  const setSt = (mo, st) => { mo.st = st; mo.t = 0; };
  // the player a monster's after: the nearest one still standing
  function prey(g, mo) {
    let best = null, bd = Infinity;
    g.players.forEach((p, k) => {
      if (p.dead) return;
      const d = Math.hypot(p.x - mo.x, p.y - mo.y);
      if (d < bd) { bd = d; best = k; }
    });
    return best;
  }
  const canSee = (g, mo, p) => Math.hypot(p.x - mo.x, p.y - mo.y) < SEE && sight(g.map, mo.x, mo.y, mo.z + mo.h * 0.8, p.x, p.y, p.z + EYE);
  function monTick(g, mo) {
    const K = KINDS[mo.kind];
    mo.t++;
    if (mo.st === 'dead') return;
    if (mo.st === 'die') { if (mo.t >= K.dieT) mo.st = 'dead'; return; }
    const k = prey(g, mo), p = k === null ? null : g.players[k];
    if (mo.st === 'idle') {
      if (p && (g.t + mo.id) % LOOK_EVERY === 0 && canSee(g, mo, p)) wake(g, mo);
      return;
    }
    if (!p) return;
    if (mo.cool > 0) mo.cool--;
    if ((g.t + mo.id) % 4 === 0) mo.sees = canSee(g, mo, p);
    const dx = p.x - mo.x, dy = p.y - mo.y, d = Math.hypot(dx, dy);
    // (down to mad of its hp: meaner)
    const mad = K.mad && mo.hp <= K.hp * K.mad, cool = mad ? K.cool >> 1 : K.cool;
    switch (mo.st) {
      case 'pain':
        if (mo.t >= K.painT) setSt(mo, 'chase');
        return;
      case 'dazed':
        if (mo.t >= K.daze) setSt(mo, 'chase');
        return;
      case 'bite':
        mo.ang = Math.atan2(dy, dx);
        if (mo.t === K.windup && d <= K.reach + mo.r + R && Math.abs(p.z - mo.z) < 0.6) {
          g.events.push({ e: 'bite', kind: mo.kind, x: mo.x, y: mo.y });
          hurt(g, k, roll(g, K.bite), mo.x, mo.y);
        }
        if (mo.t >= K.windup + 10) { setSt(mo, 'chase'); mo.cool = K.cool; }
        return;
      case 'windup':
        // (about to charge)
        mo.ang = Math.atan2(dy, dx);
        if (mo.t >= (K.rear || K.windup)) { setSt(mo, 'charge'); mo.cx = Math.cos(mo.ang); mo.cy = Math.sin(mo.ang); g.events.push({ e: 'charge', kind: mo.kind, x: mo.x, y: mo.y }); }
        return;
      case 'aim': {
        // (about to throw: a burst, a fan of shots at a time)
        mo.ang = Math.atan2(dy, dx);
        const shots = (K.burst || 1) + (mad ? 1 : 0), every = Math.max(1, (K.every || 1) >> (mad ? 1 : 0));
        if (mo.t >= K.windup && (mo.t - K.windup) % every === 0 && (mo.t - K.windup) / every < shots) throwAt(g, mo, p, (K.fan || 1) + (mad ? 2 : 0));
        if (mo.t >= K.windup + (shots - 1) * every + 12) { setSt(mo, 'chase'); mo.cool = cool; }
        return;
      }
      case 'charge': {
        const before = { x: mo.x, y: mo.y };
        // (into you: a hit, maybe a shove back, and the charge is over)
        if (d < mo.r + R + 0.1 && Math.abs(p.z - mo.z) < 0.6) {
          hurt(g, k, roll(g, K.hit), mo.x, mo.y);
          if (K.shove) { p.vx += mo.cx * K.shove; p.vy += mo.cy * K.shove; }
          g.events.push({ e: 'smack', kind: mo.kind, x: mo.x, y: mo.y });
          setSt(mo, 'chase'); mo.cool = cool;
          return;
        }
        const got = slide(g, mo, mo.cx * K.charge, mo.cy * K.charge);
        mo.walk += got;
        if (got < K.charge * 0.5 || mo.t > 50) {
          if (got < K.charge * 0.5) {
            g.events.push({ e: 'bonk', kind: mo.kind, x: before.x, y: before.y });
            // (into a wall, or something else: seeing stars, for a while)
            if (K.daze) { setSt(mo, 'dazed'); return; }
          }
          setSt(mo, 'chase'); mo.cool = cool;
        }
        return;
      }
    }
    // chasing: attack if it can, or get closer
    if (mo.react > 0) mo.react--;
    if (!mo.react && !mo.cool && mo.sees && (g.t + mo.id) % 4 === 0) {
      if (K.bite && d <= K.reach + mo.r + R && Math.abs(p.z - mo.z) < 0.6) { setSt(mo, 'bite'); g.events.push({ e: 'attack', kind: mo.kind, x: mo.x, y: mo.y }); return; }
      if (K.shot && rnd(g) < Math.max(0.04, 0.3 - d * 0.02)) { setSt(mo, 'aim'); g.events.push({ e: 'attack', kind: mo.kind, x: mo.x, y: mo.y }); return; }
      if (K.charge && d < 9 && rnd(g) < 0.3) { setSt(mo, 'windup'); g.events.push({ e: 'attack', kind: mo.kind, x: mo.x, y: mo.y }); return; }
    }
    if (!K.speed) { mo.ang = Math.atan2(dy, dx); return; }
    // (up close to something that bites, it stands its ground)
    if (K.bite && !K.shot && d < K.reach + mo.r + R - 0.1) { mo.ang = Math.atan2(dy, dx); return; }
    chase(g, mo, p, K.speed * (mad ? 1.5 : 1));
  }
  // A step along the way to p (as far as speed): to the middle of the next cell nearer, by flow, or
  // straight at p if there's no way; off somewhere at random for a while after getting stuck.
  function chase(g, mo, p, speed) {
    const m = g.map, fd = g.flowD;
    let tx = p.x, ty = p.y;
    if (mo.wander > 0) { mo.wander--; tx = mo.x + mo.cx; ty = mo.y + mo.cy; }
    else {
      const c = cellAt(m, mo.x, mo.y), here = c >= 0 ? fd[c] : -1;
      if (here > 0) {
        let best = -1, bd = here;
        const cx = c % m.w, cy = Math.floor(c / m.w);
        for (let oy = -1; oy <= 1; oy++)
          for (let ox = -1; ox <= 1; ox++) {
            if (!ox && !oy) continue;
            const nx = cx + ox, ny = cy + oy;
            if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) continue;
            const nb = nx + ny * m.w;
            if (fd[nb] < 0 || fd[nb] >= bd) continue;
            // (no cutting corners)
            if (ox && oy && (fd[cx + ox + cy * m.w] < 0 || fd[cx + (cy + oy) * m.w] < 0)) continue;
            best = nb; bd = fd[nb];
          }
        if (best >= 0) {
          tx = (best % m.w) + 0.5; ty = Math.floor(best / m.w) + 0.5;
          // (a door in the way: open it)
          const sp = m.spec[best];
          if (sp && sp.door === 'door') { const dd = g.doors.find((o) => o.i === best); if (dd && (dd.st === 'shut' || dd.st === 'closing')) openDoor(g, dd); }
        }
      }
    }
    const dx = tx - mo.x, dy = ty - mo.y, dl = Math.hypot(dx, dy);
    if (dl < 1e-6) return;
    const sp = Math.min(speed, dl + 0.01);
    const got = slide(g, mo, (dx / dl) * sp, (dy / dl) * sp);
    mo.walk += got;
    if (!mo.wander) mo.ang = Math.atan2(dy, dx);
    // stuck? off another way for a bit
    if (got < sp * 0.3) {
      if (++mo.stuck > 20) {
        mo.stuck = 0; mo.wander = 20 + Math.floor(rnd(g) * 20);
        const a = rnd(g) * Math.PI * 2;
        mo.cx = Math.cos(a) * 4; mo.cy = Math.sin(a) * 4; mo.ang = a;
      }
    } else mo.stuck = 0;
  }
  // a monster throws its SHOTS at p, a little off: fan of them, spread apart
  function throwAt(g, mo, p, fan = 1) {
    const K = KINDS[mo.kind], S = SHOTS[K.shot];
    const z = mo.z + mo.h * (K.mouth || 0.6), aim = Math.atan2(p.y - mo.y, p.x - mo.x) + (rnd(g) - rnd(g)) * 0.08;
    const d = Math.max(0.1, Math.hypot(p.x - mo.x, p.y - mo.y)), time = d / S.speed;
    for (let n = 0; n < fan; n++) {
      const a = aim + (n - (fan - 1) / 2) * (K.spread || 0);
      g.shots.push({ id: g.nextId++, kind: K.shot, x: mo.x + Math.cos(a) * mo.r, y: mo.y + Math.sin(a) * mo.r, z, vx: Math.cos(a) * S.speed, vy: Math.sin(a) * S.speed, vz: (p.z + TALL * 0.55 - z) / time, life: 600, from: mo.id });
    }
    g.events.push({ e: 'throw', kind: K.shot, x: mo.x, y: mo.y });
  }
  function hurtMon(g, mo, n, k) {
    const K = KINDS[mo.kind], calm = !K.mad || mo.hp > K.hp * K.mad;
    mo.hp -= n;
    if (mo.hp <= 0) {
      setSt(mo, 'die');
      g.stats.kills++; g.points += K.score;
      g.events.push({ e: 'kill', p: k, kind: mo.kind, id: mo.id, x: mo.x, y: mo.y });
      if (K.boss) bossDown(g);
      return;
    }
    if (calm && K.mad && mo.hp <= K.hp * K.mad) g.events.push({ e: 'mad', kind: mo.kind, x: mo.x, y: mo.y, msg: K.madSay });
    if (mo.st === 'idle') wake(g, mo);
    // (no flinching in the middle of a charge, or while it's seeing stars)
    if (mo.st !== 'charge' && mo.st !== 'dazed' && rnd(g) < K.pain) { setSt(mo, 'pain'); g.events.push({ e: 'pain', kind: mo.kind, x: mo.x, y: mo.y }); }
  }
  // the level's boss is beaten: what that opens
  function bossDown(g) {
    const B = LEVELS[g.level].boss;
    if (!B) return;
    for (const d of g.doors) if (d.tag === B.tag) openDoor(g, d);
    g.events.push({ e: 'say', msg: B.say, ding: true });
  }

  // ---------- things flying ----------
  function shotsTick(g) {
    const m = g.map;
    g.shots = g.shots.filter((s) => {
      if (--s.life <= 0) return false;
      const n = Math.max(1, Math.ceil(Math.hypot(s.vx, s.vy) / 0.08));
      for (let j = 0; j < n; j++) {
        s.x += s.vx / n; s.y += s.vy / n; s.z += s.vz / n;
        const i = cellAt(m, s.x, s.y);
        if (i < 0 || m.solid[i] || s.z < m.floor[i] || s.z > m.ceil[i]) { g.events.push({ e: 'splat', kind: s.kind, x: s.x - s.vx / n, y: s.y - s.vy / n, z: s.z }); return false; }
        for (let k = 0; k < g.players.length; k++) {
          const p = g.players[k];
          if (p.dead || Math.abs(p.x - s.x) > R + 0.08 || Math.abs(p.y - s.y) > R + 0.08 || s.z < p.z || s.z > p.z + TALL) continue;
          hurt(g, k, roll(g, SHOTS[s.kind].dmg), s.x - s.vx * 4, s.y - s.vy * 4);
          g.events.push({ e: 'splat', kind: s.kind, x: s.x, y: s.y, z: s.z, on: k });
          return false;
        }
        for (const d of g.decor) {
          if (!DECOR[d.kind].solid || d.st === 'boom' || d.st === 'gone' || Math.abs(d.x - s.x) > d.r || Math.abs(d.y - s.y) > d.r || s.z > d.z + d.h) continue;
          g.events.push({ e: 'splat', kind: s.kind, x: s.x, y: s.y, z: s.z });
          if (DECOR[d.kind].blast) hurtDecor(g, d, roll(g, SHOTS[s.kind].dmg), -1);
          return false;
        }
      }
      return true;
    });
  }
  // Blastable props (pressurized fire extinguishers): shoot to pop them and blast nearby monsters,
  // chaining into any other tanks within range.
  function hurtDecor(g, d, n, k) {
    if (!d.hp || d.st === 'boom' || d.st === 'gone') return;
    d.hp -= n;
    if (d.hp <= 0) explode(g, d, k);
  }
  function explode(g, d, k) {
    const m = g.map, D = DECOR[d.kind], bz = d.z + 0.35;
    d.hp = 0; d.st = 'boom'; d.t = 0;
    g.events.push({ e: 'boom', id: d.id, x: d.x, y: d.y, z: d.z + d.h * 0.5 });
    noise(g, d);
    for (const mo of g.mons) {
      if (mo.st === 'die' || mo.st === 'dead') continue;
      const dist = Math.hypot(mo.x - d.x, mo.y - d.y);
      if (dist > D.blast || !sight(m, d.x, d.y, bz, mo.x, mo.y, mo.z + mo.h * 0.5)) continue;
      hurtMon(g, mo, Math.round(D.dmg * (1 - dist / D.blast) + 15), k >= 0 ? k : 0);
    }
    g.players.forEach((p, pk) => {
      if (p.dead) return;
      const dist = Math.hypot(p.x - d.x, p.y - d.y);
      if (dist > D.blast || !sight(m, d.x, d.y, bz, p.x, p.y, p.z + EYE)) return;
      hurt(g, pk, Math.round((D.dmg * (1 - dist / D.blast) + 10) * 0.45), d.x, d.y);
    });
    for (const o of g.decor) {
      if (o === d || !DECOR[o.kind].blast || o.st !== 'ok') continue;
      const dist = Math.hypot(o.x - d.x, o.y - d.y);
      if (dist > D.blast || !sight(m, d.x, d.y, bz, o.x, o.y, o.z + o.h * 0.5)) continue;
      o.st = 'fuse'; o.t = 0; o.by = k;
    }
  }
  function decorTick(g) {
    for (const d of g.decor) {
      if (!d.st || d.st === 'ok' || d.st === 'gone') continue;
      const D = DECOR[d.kind];
      d.t++;
      if (d.st === 'fuse' && d.t >= D.fuseT) explode(g, d, d.by);
      else if (d.st === 'boom' && d.t >= D.boomT) d.st = 'gone';
    }
  }

  // ---------- the deathmatch ----------
  // how high your eyes are: lower as you crouch (stand, from 0 crouching to 1 standing up)
  const eyeOf = (p) => (p.stand === undefined ? EYE : EYE_C + (EYE - EYE_C) * p.stand);
  const tallOf = (stand) => CROUCH_H + (TALL - CROUCH_H) * stand;
  function createDM(opts) {
    const ai = Math.max(0, Math.min(ARENAS.length - 1, opts.arena | 0)), arena = ARENAS[ai];
    const g = {
      dm: true, arena: ai, seed: (opts.seed | 0) || 1, goal: opts.goal || DM.goal, time: opts.time || DM.time, t: 0, phase: 'ready', win: -1,
      events: [], players: [], mons: [], items: [], decor: [], shots: [], doors: [], switched: [], found: [], triggered: [],
      map: null, nextId: 1, starts: [],
    };
    g.players = (opts.players && opts.players.length ? opts.players : [{ name: 'You' }]).map((pl) => ({ name: String(pl.name || 'Player').slice(0, 20) }));
    const { m, things, starts } = build(arena), [cx, cy] = arena.centre;
    g.map = m;
    g.starts = starts.map((s) => ({ x: s.x, y: s.y, z: under(m, s.x, s.y, R) ? UF : 0, ang: wrapAngle(Math.atan2(cy - s.y, cx - s.x)) }));
    for (const th of things) {
      const o = { id: g.nextId++, kind: th.kind, x: th.x, y: th.y, z: 0 };
      if (ITEMS[th.kind]) { o.taken = false; o.back = 0; g.items.push(o); } else if (DECOR[th.kind]) { Object.assign(o, { r: DECOR[th.kind].r, h: DECOR[th.kind].h }); g.decor.push(o); }
      if (under(m, o.x, o.y, 0.01)) o.z = UF;
    }
    for (let i = 0; i < m.w * m.h; i++) {
      const sp = m.spec[i];
      if (sp && sp.door) g.doors.push({ i, kind: sp.door, tag: sp.tag || 0, open: sp.open, shut: sp.f, h: sp.f, st: 'shut', wait: 0 });
    }
    // (everyone somewhere of their own to start with)
    const order = g.starts.map((s, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd(g) * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    g.players.forEach((p, k) => {
      Object.assign(p, { kills: 0, deaths: 0, left: false, by: -1, fireWas: false, im: 0, is: 0, ic: 0, cell: -1, hurtFrom: 0 });
      kitOut(p);
      placeAt(p, g.starts[order[k % order.length]]);
    });
    g.step = (inputs, lag) => dmStep(g, inputs || [], lag);
    g.save = () => dmSave(g);
    g.load = (s) => dmLoad(g, s);
    g.retire = (k) => retire(g, k);
    g.join = (name) => join(g, name);
    g.places = () => places(g);
    g.score = () => 0;
    g.sight = (x0, y0, z0, x1, y1, z1) => sight(g.map, x0, y0, z0, x1, y1, z1);
    // (whoever's under player k's crosshair, if anybody, for a name over them: their number, or -1)
    g.aimedAt = (k) => { const p = g.players[k]; return p ? shotAt(g, p, k, p.ang, Math.tan(p.pitch), RANGE).who : -1; };
    return g;
  }
  // what you come in with each time: full health, the stapler, and the pistol with DM.mags magazines for
  // it (one in it), and nothing else (no overshield)
  function kitOut(p) {
    const mag = DM_WEAPONS[1].mag;
    Object.assign(p, {
      hp: MAX_HP, shield: 0, hurtT: -DM.regen.wait, armour: 0, armourClass: 0, ammo: { darts: (DM.mags - 1) * mag, slugs: 0, bolts: 0 }, owned: WEAPONS.map((W, i) => i < 2),
      mag: WEAPONS.map((W, i) => (i === 1 ? mag : 0)),
      weapon: 1, pending: -1, wst: 'raise', wt: RAISE, shot: -100, refire: 0, pain: 0, bonus: 0, stand: 1, h: TALL, r: R,
      vx: 0, vy: 0, vz: 0, dead: false, deadT: 0, pitch: 0,
      jumpWas: false, jumpBuf: 0, coyote: 0, mT: 0, mX0: 0, mY0: 0, mZ0: 0, mX1: 0, mY1: 0, mZ1: 0,
      sprint: false, slide: false, slideCool: 0, crouchWas: false, airSp: 0, wjCool: 0,
    });
  }
  const placeAt = (p, s) => Object.assign(p, { x: s.x, y: s.y, z: s.z, ang: s.ang });
  // Where somebody comes back in: one of the places furthest from everybody else, and better still out
  // of their sight, picked at random from the two best, so it's not always the same; and never one
  // somebody's standing on.
  function spawnFor(g, k) {
    const others = g.players.filter((o, j) => j !== k && !o.dead && !o.left);
    const free = g.starts.filter((s) => others.every((o) => Math.hypot(o.x - s.x, o.y - s.y) > R * 3));
    const list = (free.length ? free : g.starts).map((s) => {
      let minD = 40, seen = 0;
      for (const o of others) {
        minD = Math.min(minD, Math.hypot(o.x - s.x, o.y - s.y) + Math.abs(o.z - s.z) * 2);
        if (sight(g.map, o.x, o.y, o.z + eyeOf(o), s.x, s.y, s.z + EYE)) seen++;
      }
      return { s, d: minD - seen * 6 };
    });
    list.sort((a, b) => b.d - a.d);
    return list[Math.floor(rnd(g) * Math.min(2, list.length))].s;
  }
  function respawn(g, p, k) {
    kitOut(p);
    placeAt(p, spawnFor(g, k));
    g.events.push({ e: 'spawn', p: k, x: p.x, y: p.y, z: p.z, a: p.ang });
  }

  // Try to catch a ledge straight in front of player k (crates, loading dock, air handlers, mezzanine).
  // Checks headroom at current spot, midpoint and landing spot, and that nobody's already standing there.
  function tryMantle(g, p, k, inp, ground) {
    const m = g.map;
    if (!under(m, p.x, p.y, R)) return false;
    const curC = UC, minRise = (ground ? STEP : AIR_STEP) + 1e-6;
    const ca = Math.cos(p.ang), sa = Math.sin(p.ang);
    for (const dist of [0.55, 0.42, 0.30]) {
      const tx = p.x + ca * dist, ty = p.y + sa * dist;
      if (!under(m, tx, ty, R)) continue;
      const tz = UF, tc = UC, rise = tz - p.z;
      if (rise <= minRise || rise > MANTLE_MAX + 1e-6) continue;
      const standOk = !inp.crouch && tc - tz >= TALL - 1e-9 && curC - tz >= TALL - 1e-9;
      const needH = standOk ? TALL : CROUCH_H;
      if (!standOk && (tc - tz < CROUCH_H - 1e-9 || curC - tz < CROUCH_H - 1e-9)) continue;
      const mx = (p.x + tx) * 0.5, my = (p.y + ty) * 0.5;
      if (!under(m, mx, my, R) || UF > tz + 1e-6 || UC - tz < needH - 1e-9) continue;
      let blocked = false;
      for (const t of solids(g)) {
        if (t === p) continue;
        const gap = t.r + R;
        if (Math.abs(t.x - tx) < gap && Math.abs(t.y - ty) < gap && tz < t.z + t.h && t.z < tz + needH) { blocked = true; break; }
      }
      if (blocked) continue;
      p.mT = MANTLE_T;
      p.mX0 = p.x; p.mY0 = p.y; p.mZ0 = p.z;
      p.mX1 = tx; p.mY1 = ty; p.mZ1 = tz;
      p.vx = p.vy = p.vz = 0; p.jumpBuf = 0; p.coyote = 0; p.slide = false;
      g.events.push({ e: 'mantle', p: k });
      return true;
    }
    return false;
  }
  // Wall jump: airborne next to a wall or ledge you're looking mostly at (within ~55 deg), kick off
  // with vertical lift and carry momentum along/off the wall.
  function tryWallJump(g, p, k) {
    const m = g.map, probe = 0.14;
    if (!under(m, p.x, p.y, R) || UC - p.z <= p.h + 0.02) return false;
    const ca = Math.cos(p.ang), sa = Math.sin(p.ang);
    let nx = 0, ny = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (ca * dx + sa * dy <= 0.2) continue;
      const blocked = !under(m, p.x + dx * probe, p.y + dy * probe, R) || UF > p.z + AIR_STEP + 1e-6 || UC - Math.max(UF, p.z) < p.h - 1e-9;
      if (blocked) { nx -= dx; ny -= dy; }
    }
    const nl = Math.hypot(nx, ny);
    if (!nl) return false;
    nx /= nl; ny /= nl;
    if (-(ca * nx + sa * ny) < 0.58) return false;
    const sp = Math.hypot(p.vx, p.vy);
    const carry = Math.min(BHOP_MAX, Math.max(WALL_SP, sp, p.airSp * 1.05));
    const dot = p.vx * nx + p.vy * ny;
    const tx = p.vx - dot * nx, ty = p.vy - dot * ny;
    const ld = ca * nx + sa * ny;
    const lx = ca - Math.min(0, ld) * nx, ly = sa - Math.min(0, ld) * ny;
    let dx = nx * 0.65 + tx * 4 + lx * 0.45, dy = ny * 0.65 + ty * 4 + ly * 0.45;
    const dl = Math.hypot(dx, dy) || 1;
    dx = (dx / dl) * carry; dy = (dy / dl) * carry;
    // (always push cleanly away from the wall)
    const out = dx * nx + dy * ny;
    if (out < 0.45 * carry) {
      dx += nx * (0.45 * carry - out); dy += ny * (0.45 * carry - out);
      const l2 = Math.hypot(dx, dy) || 1;
      dx = (dx / l2) * carry; dy = (dy / l2) * carry;
    }
    p.vx = dx; p.vy = dy; p.vz = WALL_VZ;
    p.wjCool = WALL_COOL; p.jumpBuf = 0; p.coyote = 0; p.slide = false; p.airSp = carry;
    g.events.push({ e: 'walljump', p: k });
    return true;
  }
  // Deathmatch movement: walk, toggle sprint, slide with initial burst, crouch-bhop and air-strafing.
  function dmWalk(g, p, k, inp, jumped) {
    const m = g.map;
    under(m, p.x, p.y, R);
    const ground = p.z <= UF + 1e-6;
    let fx = inp.move, fy = inp.strafe;
    const len = Math.hypot(fx, fy);
    if (len > 1) { fx /= len; fy /= len; }
    const ca = Math.cos(p.ang), sa = Math.sin(p.ang);
    const wx = ca * fx - sa * fy, wy = sa * fx + ca * fy;
    const targetSp = p.stand < 0.5 ? DM_CROUCH : (p.sprint && inp.move > 0 ? DM_SPRINT : DM_WALK);
    if (ground && !jumped) {
      if (p.slide) {
        // gentle steering while sliding
        const steer = ACC * 0.18;
        p.vx += wx * steer; p.vy += wy * steer;
      } else {
        const push = targetSp * (1 - FRICTION);
        p.vx += wx * push; p.vy += wy * push;
      }
      p.airSp = Math.hypot(p.vx, p.vy);
    } else {
      // Source-style air strafing: keeps existing slide/bhop/wall-jump speed, lets turning build up to BHOP_MAX
      p.airSp = Math.max(p.airSp * 0.96, Math.hypot(p.vx, p.vy));
      if (len > 0) {
        const wLen = Math.min(1, len), ux = wx / wLen, uy = wy / wLen;
        const curProj = p.vx * ux + p.vy * uy;
        const wishSp = Math.min(targetSp, 0.065) * wLen;
        const add = wishSp - curProj;
        if (add > 0) {
          const accel = Math.min(add, ACC * 0.55);
          p.vx += ux * accel; p.vy += uy * accel;
        }
      }
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > BHOP_MAX) { p.vx *= BHOP_MAX / sp; p.vy *= BHOP_MAX / sp; }
    }
    slide(g, p, p.vx, p.vy);
    // rising, ceiling bonks, falling, and landing
    under(m, p.x, p.y, R);
    if (p.z > UF + 1e-6 || p.vz > 0) {
      p.vz -= GRAVITY; p.z += p.vz;
      if (p.vz > 0 && p.z + p.h > UC) { p.z = Math.max(UF, UC - p.h); p.vz = 0; }
      if (p.z <= UF) { if (p.vz < -0.06) g.events.push({ e: 'land', p: k }); p.z = UF; p.vz = 0; }
    } else { p.z = UF; p.vz = 0; }
    if (p.z <= UF + 1e-6 && !jumped) {
      const sp = Math.hypot(p.vx, p.vy);
      const fric = p.slide ? SLIDE_FRIC : (!ground && inp.crouch && sp >= SLIDE_STOP ? (p.jumpBuf > 0 ? 0.992 : SLIDE_FRIC) : FRICTION);
      p.vx *= fric; p.vy *= fric;
      if (Math.abs(p.vx) < 1e-4) p.vx = 0;
      if (Math.abs(p.vy) < 1e-4) p.vy = 0;
      if (p.slide && Math.hypot(p.vx, p.vy) < SLIDE_STOP) p.slide = false;
    }
  }
  // Carry a mantle forward one tick: rise straight up first (Phase 1) so the player never clips into a
  // wall or crate face, then glide onto the ledge (Phase 2). Aborts cleanly if something blocks it.
  function mantleTick(g, p, inp) {
    const m = g.map;
    p.mT--;
    const u = 1 - p.mT / MANTLE_T;
    if (u <= 0.65) {
      const t1 = u / 0.65, ez = 1 - (1 - t1) * (1 - t1);
      const nz = p.mZ0 + (p.mZ1 - p.mZ0) * ez;
      if (!under(m, p.mX0, p.mY0, R) || UC - nz < CROUCH_H - 1e-9) { p.mT = 0; return; }
      if (UC - nz < p.h - 1e-9) { p.stand = 0; p.h = CROUCH_H; }
      p.x = p.mX0; p.y = p.mY0; p.z = nz;
    } else {
      const t2 = (u - 0.65) / 0.35, exy = 1 - (1 - t2) * (1 - t2);
      const nx = p.mX0 + (p.mX1 - p.mX0) * exy, ny = p.mY0 + (p.mY1 - p.mY0) * exy;
      if (!under(m, nx, ny, R) || UF > p.mZ1 + 1e-6 || UC - p.mZ1 < CROUCH_H - 1e-9) { p.mT = 0; return; }
      if (UC - p.mZ1 < p.h - 1e-9) { p.stand = 0; p.h = CROUCH_H; }
      p.x = nx; p.y = ny; p.z = p.mZ1;
    }
    p.vx = p.vy = p.vz = 0;
    if (p.mT === 0 && inp.move > 0) {
      p.vx = Math.cos(p.ang) * 0.045; p.vy = Math.sin(p.ang) * 0.045;
    }
  }

  // A tick of the deathmatch. lag (optional, from the game server): for each player k, the other players'
  // positions as k saw them when they fired, for hitscan lag compensation.
  function dmStep(g, inputs, lag) {
    g.events = [];
    if (g.phase === 'done') return;
    g.t++;
    const ins = g.players.map((p, k) => clean(inputs[k], true));
    if (g.phase === 'ready') {
      // (the countdown: looking about, but not going anywhere)
      g.players.forEach((p, k) => { if (!p.left) { p.ang = wrapAngle(p.ang + ins[k].turn); p.pitch = ins[k].pitch; } });
      if (g.t >= DM.ready) { g.phase = 'play'; g.events.push({ e: 'go' }); }
      return;
    }
    g.players.forEach((p, k) => dmPlayerTick(g, p, k, ins[k], lag && lag[k]));
    if (g.phase !== 'play') return;
    doorsTick(g);
    for (const it of g.items) if (it.taken && g.t >= it.back) { it.taken = false; it.back = 0; g.events.push({ e: 'back', kind: it.kind, x: it.x, y: it.y }); }
    if (g.t >= DM.ready + g.time) dmEnd(g, places(g)[0]);
  }
  function dmPlayerTick(g, p, k, inp, snap) {
    if (p.left) return;
    if (p.pain > 0) p.pain--;
    if (p.bonus > 0) p.bonus--;
    if (p.refire > 0) p.refire--;
    p.ang = wrapAngle(p.ang + inp.turn); p.pitch = inp.pitch;
    // (what they're holding down, for a browser to carry them on with until it hears otherwise)
    p.im = inp.move; p.is = inp.strafe; p.ic = inp.crouch ? 1 : 0;
    const press = inp.fire && !p.fireWas;
    p.fireWas = inp.fire;
    const jPress = inp.jump === 2 || (inp.jump === 1 && !p.jumpWas);
    p.jumpWas = inp.jump > 0;
    const cPress = inp.crouch && !p.crouchWas;
    p.crouchWas = inp.crouch;
    if (p.dead) {
      // done for: back in when you press fire, use or jump, once it's sunk in, or before long anyway
      p.deadT++;
      if (p.deadT >= DM.respawnMax || (p.deadT >= DM.respawnMin && (press || inp.use || jPress))) respawn(g, p, k);
      return;
    }
    if (p.slideCool > 0) p.slideCool--;
    if (p.wjCool > 0) p.wjCool--;
    if (jPress) p.jumpBuf = JUMP_BUF;
    else if (p.jumpBuf > 0) p.jumpBuf--;
    // sprint activates on Shift while moving forward (W, or W + A/D); pressing Shift again keeps it on;
    // releasing forward (stopping, moving backward or purely sideways) ends sprint until Shift is pressed again
    if (inp.move <= 0) p.sprint = false;
    else if (inp.sprint) p.sprint = true;
    if (p.mT > 0) {
      p.slide = false;
      mantleTick(g, p, inp);
    } else {
      under(g.map, p.x, p.y, R);
      const ground = p.z <= UF + 1e-6, curC = UC, curF = UF;
      if (ground) { p.coyote = COYOTE; p.wjCool = 0; }
      else if (p.coyote > 0) p.coyote--;
      // sliding: hold crouch while running (with an initial speed burst), or land fast while holding crouch
      if (!inp.crouch || !ground) {
        p.slide = false;
      } else if (!p.slide) {
        const sp = Math.hypot(p.vx, p.vy);
        if (sp >= SLIDE_MIN) {
          if (cPress && p.slideCool === 0) {
            const boost = Math.min(BHOP_MAX, Math.max(sp + 0.028, SLIDE_BOOST));
            p.vx = (p.vx / sp) * boost; p.vy = (p.vy / sp) * boost;
            p.slideCool = SLIDE_COOL;
            p.slide = true; p.sprint = false;
            g.events.push({ e: 'slide', p: k });
          } else if (p.jumpBuf === 0) {
            p.slide = true; p.sprint = false;
          }
        }
      }
      // crouching (faster snap down when sliding), or standing back up if there's room over you
      const want = inp.crouch ? 0 : 1;
      if (p.stand !== want) {
        const step = p.slide ? CROUCH_STEP * 1.6 : CROUCH_STEP;
        const s = want ? Math.min(1, p.stand + step) : Math.max(0, p.stand - step), h = tallOf(s);
        if (!want || (under(g.map, p.x, p.y, R) && UC - p.z >= h - 1e-9)) { p.stand = s; p.h = h; }
      }
      // mantling vs wall-jumping:
      // - holding forward (W) into a climbable ledge while jumping/holding jump always mantles
      // - otherwise (not holding forward, or against a solid/un-mantleable wall), airborne fresh jump
      //   press while looking mostly at the wall wall-jumps
      let jumped = false;
      const wantMantle = inp.move > 0 && (ground ? p.jumpBuf > 0 : (inp.jump > 0 || p.jumpBuf > 0));
      if (wantMantle && tryMantle(g, p, k, inp, ground)) {
        mantleTick(g, p, inp);
      } else {
        if (p.jumpBuf > 0 && (ground || p.coyote > 0) && curC - p.z > p.h + 0.02) {
          p.vz = JUMP_V; p.jumpBuf = 0; p.coyote = 0; p.slide = false; jumped = true;
          g.events.push({ e: 'jump', p: k });
        } else if (!ground && p.coyote === 0 && p.wjCool === 0 && p.jumpBuf > 0 && p.z > curF + 0.03 && tryWallJump(g, p, k)) {
          jumped = true;
        }
        dmWalk(g, p, k, inp, jumped);
      }
    }
    // health coming back, a while after you were last hurt; and an overshield wearing off
    const calm = g.t - p.hurtT;
    if (p.hp < MAX_HP && calm >= DM.regen.wait && (calm - DM.regen.wait) % DM.regen.every === 0) p.hp++;
    if (p.shield > 0 && g.t % DM.shieldFade === 0) p.shield--;
    for (const it of g.items) {
      if (it.taken || Math.abs(it.x - p.x) > R + 0.25 || Math.abs(it.y - p.y) > R + 0.25 || Math.abs(it.z - p.z) > 0.5) continue;
      pickUp(g, p, k, it);
    }
    // (no firing or starting a reload mid-mantle, though switching still works)
    weaponTick(g, p, k, p.mT > 0 ? { weapon: inp.weapon, cycle: inp.cycle } : inp, snap);
    if (inp.use && !p.mT) use(g, p, k);
  }

  // A shot in a deathmatch: each pellet goes where you're looking, up or down too (pitch), a little off
  // for all but a steady single shot, to whoever's first in its way. The stapler, whoever's in reach.
  function dmFire(g, p, k, W, snap) {
    if (W.melee) { dmStaple(g, p, k, W); return; }
    const steady = !p.refire && W.pellets === 1, slope = Math.tan(p.pitch);
    for (let n = 0; n < W.pellets; n++) {
      const a = p.ang + (steady ? 0 : (rnd(g) - rnd(g)) * W.spread), s = slope + (steady ? 0 : (rnd(g) - rnd(g)) * W.spread);
      const hit = shotAt(g, p, k, a, s, RANGE, snap);
      // (tr: where it went, for the line it leaves)
      g.events.push({ e: 'tr', p: k, x: hit.x, y: hit.y, z: hit.z, on: hit.who });
      if (hit.who >= 0) dmHurt(g, hit.who, roll(g, W.dmg), k, W.id, hit.x, hit.y, hit.z);
    }
    p.refire = W.delay + REFIRE;
  }
  // Where a shot from player k's eyes along angle a, rising s for every cell it goes, ends: the first
  // player in its way (who), or the wall, floor or ceiling it hits (who -1), and how far that was (t).
  function shotAt(g, p, k, a, s, range, snap) {
    const ca = Math.cos(a), sa = Math.sin(a), ez = p.z + eyeOf(p);
    let who = -1, t = trace3(g.map, p.x, p.y, ez, ca, sa, s, range);
    g.players.forEach((o, j) => {
      if (j === k || o.dead || o.left) return;
      const h = snap && snap[j];
      const q = h && !h.dead && !h.left && Math.hypot(h.x - o.x, h.y - o.y) < 2.5 ? h : o;
      const tt = rayBox(p.x, p.y, ez, ca, sa, s, q.x - HIT_R, q.y - HIT_R, q.z, q.x + HIT_R, q.y + HIT_R, q.z + q.h);
      if (tt >= 0 && tt < t) { t = tt; who = j; }
    });
    // (a puff off a wall stands just out from it)
    const back = who < 0 ? 0.03 : 0;
    return { who, t, x: p.x + ca * (t - back), y: p.y + sa * (t - back), z: ez + s * (t - back) };
  }
  // How far (in cells across the ground) a line from (x, y, z) going (dx, dy) across, with dx and dy a
  // step of 1 between them, and rising dz for each, gets before it hits a wall, a floor or a ceiling.
  function trace3(m, x, y, z, dx, dy, dz, tMax) {
    let i = cellAt(m, x, y), t0 = 0, hit = tMax;
    if (i < 0 || m.solid[i]) return 0;
    // (inside a cell, it might come down on its floor or go up into its ceiling before it leaves)
    const inside = (c, a, b) => {
      const t = dz < 0 ? (m.floor[c] - z) / dz : dz > 0 ? (m.ceil[c] - z) / dz : -1;
      return t >= a && t <= b ? t : -1;
    };
    const r = march(m, x, y, dx, dy, tMax, (j, t) => {
      const ti = inside(i, t0, t);
      if (ti >= 0) { hit = ti; return true; }
      const zt = z + dz * t;
      if (m.solid[j] || zt < m.floor[j] || zt > m.ceil[j]) { hit = t; return true; }
      i = j; t0 = t;
      return false;
    });
    if (r === -1) { const ti = inside(i, t0, tMax); if (ti >= 0) hit = ti; }
    return Math.max(0, hit);
  }
  // Where a line from (ox, oy, oz) going (dx, dy, dz) goes into a box, as a number of (dx, dy, dz)
  // along it (0 if it starts inside), or -1 if it misses.
  function rayBox(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1) {
    let lo = 0, hi = Infinity;
    for (const [o, d, a, b] of [[ox, dx, x0, x1], [oy, dy, y0, y1], [oz, dz, z0, z1]]) {
      if (Math.abs(d) < 1e-12) { if (o < a || o > b) return -1; continue; }
      let t0 = (a - o) / d, t1 = (b - o) / d;
      if (t0 > t1) [t0, t1] = [t1, t0];
      if (t0 > lo) lo = t0;
      if (t1 < hi) hi = t1;
      if (lo > hi) return -1;
    }
    return lo;
  }
  // the stapler: whoever's nearest within reach in front of you, and not too far above or below
  function dmStaple(g, p, k, W) {
    const m = g.map, ca = Math.cos(p.ang), sa = Math.sin(p.ang), ez = p.z + eyeOf(p);
    let best = -1, bestD = W.reach + 0.4;
    g.players.forEach((o, j) => {
      if (j === k || o.dead || o.left) return;
      const dx = o.x - p.x, dy = o.y - p.y, d = dx * ca + dy * sa;
      if (d <= 0 || d - R > W.reach || d >= bestD || Math.abs(-dx * sa + dy * ca) > R + 0.25) return;
      if (o.z > ez || o.z + o.h < ez - 0.6 || !sight(m, p.x, p.y, ez, o.x, o.y, o.z + o.h * 0.5)) return;
      best = j; bestD = d;
    });
    if (best >= 0) {
      const o = g.players[best];
      g.events.push({ e: 'staple', p: k, on: best });
      dmHurt(g, best, roll(g, W.dmg), k, W.id, o.x - ca * R, o.y - sa * R, o.z + o.h * 0.6);
    } else if (traceWall(m, p.x, p.y, ez, ca, sa, W.reach) < W.reach) g.events.push({ e: 'thunk', p: k });
  }
  // Player k hits player j for n with weapon w, at (x, y, z): their overshield takes it first, then their
  // health, and maybe that's them done for. The hit's sh is how much of n the overshield took.
  function dmHurt(g, j, n, k, w, x, y, z) {
    const o = g.players[j], p = g.players[k];
    if (o.dead || g.phase !== 'play') return;
    n = Math.min(n, o.hp + o.shield);
    const sh = Math.min(o.shield, n);
    o.shield -= sh; o.hp -= n - sh;
    o.hurtT = g.t;
    o.pain = Math.min(60, o.pain + 8 + n);
    o.hurtFrom = Math.atan2(p.y - o.y, p.x - o.x);
    g.events.push({ e: 'hit', p: k, on: j, n, sh, x, y, z });
    if (sh && !o.shield) g.events.push({ e: 'popped', p: k, on: j }); // (their overshield's gone)
    if (o.hp > 0) return;
    o.dead = true; o.deadT = 0; o.mT = 0; o.slide = false; o.sprint = false; o.by = k; o.deaths++;
    p.kills++;
    g.events.push({ e: 'kill', p: k, on: j, w });
    if (p.kills >= g.goal) dmEnd(g, k);
  }
  function dmEnd(g, k) {
    g.phase = 'done'; g.win = k;
    g.events.push({ e: 'win', p: k });
  }
  // the players' numbers in order: the most knockouts first, then the fewest times done for, anyone
  // who's left last
  function places(g) {
    return g.players.map((p, k) => k).sort((a, b) => {
      const A = g.players[a], B = g.players[b];
      return (A.left - B.left) || (B.kills - A.kills) || (A.deaths - B.deaths) || (a - b);
    });
  }
  // Player k has left: out of it, and if there's only one left, that's it over.
  function retire(g, k) {
    const p = g.players[k];
    if (!p || p.left) return;
    p.left = true; p.dead = true; p.deadT = 0;
    g.events.push({ e: 'left', p: k });
    if (g.phase !== 'done' && g.players.filter((o) => !o.left).length < 2) dmEnd(g, places(g)[0]);
  }
  // Somebody new, partway through: in the place of someone who's left, or after everyone else while
  // there are fewer than DM.size, with nothing to their name yet and what everyone comes in with, away
  // from everybody. Their number, or -1 if there's no room (or it's over).
  function join(g, name) {
    if (g.phase === 'done') return -1;
    let k = g.players.findIndex((p) => p.left);
    if (k < 0) {
      if (g.players.length >= DM.size) return -1;
      k = g.players.length;
      g.players.push({});
    }
    const p = g.players[k];
    Object.assign(p, { name: String(name || 'Player').slice(0, 20), kills: 0, deaths: 0, left: false, by: -1, fireWas: false, im: 0, is: 0, ic: 0, cell: -1, hurtFrom: 0 });
    kitOut(p);
    placeAt(p, spawnFor(g, k));
    g.events.push({ e: 'join', p: k, x: p.x, y: p.y, z: p.z, a: p.ang });
    return k;
  }
  // Saving a deathmatch: each player as a list, in DM_KEYS' order, then their darts, slugs and bolts,
  // which weapons they have (a bit each), and what's in each weapon's magazine; when each thing comes
  // back (0 if it's there); and each
  // door's height, what it's doing and how long it's been.
  const DM_KEYS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'ang', 'pitch', 'stand', 'hp', 'dead', 'deadT', 'by', 'weapon', 'pending', 'wst', 'wt',
    'shot', 'refire', 'pain', 'hurtFrom', 'bonus', 'kills', 'deaths', 'left', 'fireWas', 'im', 'is', 'ic', 'shield', 'hurtT',
    'jumpWas', 'jumpBuf', 'coyote', 'mT', 'mX0', 'mY0', 'mZ0', 'mX1', 'mY1', 'mZ1',
    'sprint', 'slide', 'slideCool', 'crouchWas', 'airSp', 'wjCool'];
  function dmSave(g) {
    return {
      v: VERSION, dm: 1, seed: g.seed, t: g.t, phase: g.phase, win: g.win,
      ps: g.players.map((p) => DM_KEYS.map((key) => (typeof p[key] === 'boolean' ? +p[key] : p[key]))
        .concat([p.ammo.darts, p.ammo.slugs, p.ammo.bolts, p.owned.reduce((b, o, i) => (o ? b | (1 << i) : b), 0)], p.mag)),
      it: g.items.map((it) => (it.taken ? it.back : 0)),
      dr: g.doors.map((d) => [d.h, d.st, d.wait]),
    };
  }
  function dmLoad(g, s) {
    Object.assign(g, { seed: s.seed, t: s.t, phase: s.phase, win: s.win });
    const n = DM_KEYS.length;
    g.players.forEach((p, k) => {
      const a = s.ps[k];
      if (!a) return;
      DM_KEYS.forEach((key, i) => { p[key] = a[i]; });
      for (const key of ['dead', 'left', 'fireWas', 'jumpWas', 'sprint', 'slide', 'crouchWas']) p[key] = !!p[key];
      p.ammo = { darts: a[n], slugs: a[n + 1], bolts: a[n + 2] };
      p.owned = WEAPONS.map((W, i) => !!(a[n + 3] & (1 << i)));
      p.mag = WEAPONS.map((W, i) => a[n + 4 + i] || 0);
      p.h = tallOf(p.stand); p.r = R;
    });
    g.items.forEach((it, k) => { it.back = s.it[k] || 0; it.taken = it.back > 0; });
    g.doors.forEach((d, k) => {
      const x = s.dr[k];
      if (x) { d.h = x[0]; d.st = x[1]; d.wait = x[2]; g.map.ceil[d.i] = d.h; }
    });
  }

  // ---------- saving ----------
  const MON_KEYS = ['id', 'kind', 'x', 'y', 'z', 'r', 'h', 'hp', 'st', 't', 'ang', 'react', 'cool', 'walk', 'stuck', 'wander', 'cx', 'cy', 'sees'];
  const PLAYER_KEYS = ['name', 'hp', 'armour', 'armourClass', 'x', 'y', 'z', 'vx', 'vy', 'vz', 'ang', 'dead', 'weapon', 'pending', 'wst', 'wt', 'shot', 'refire', 'pain', 'hurtFrom', 'bonus', 'cell'];
  const pick = (o, keys) => { const r = {}; for (const key of keys) r[key] = o[key]; return r; };
  function save(g) {
    return {
      v: VERSION, level: g.level, seed: g.seed, t: g.t, phase: g.phase, points: g.points, nextId: g.nextId,
      stats: Object.assign({}, g.stats), bonus: g.bonus && Object.assign({}, g.bonus), found: g.found.slice(), switched: g.switched.slice(), triggered: g.triggered.slice(),
      players: g.players.map((p) => Object.assign(pick(p, PLAYER_KEYS), { ammo: Object.assign({}, p.ammo), owned: p.owned.slice(), fobs: Object.assign({}, p.fobs) })),
      mons: g.mons.map((mo) => pick(mo, MON_KEYS)),
      items: g.items.map((it) => it.taken),
      decor: g.decor.map((d) => (d.st ? { hp: d.hp, st: d.st, t: d.t, by: d.by } : null)),
      shots: g.shots.map((s) => Object.assign({}, s)),
      doors: g.doors.map((d) => ({ h: d.h, st: d.st, wait: d.wait })),
    };
  }
  function load(g, s) {
    g.level = s.level;
    start(g);
    Object.assign(g, { seed: s.seed, t: s.t, phase: s.phase, points: s.points, nextId: s.nextId, stats: Object.assign({}, s.stats), bonus: s.bonus && Object.assign({}, s.bonus), found: s.found.slice(), triggered: (s.triggered || []).slice() });
    g.players.forEach((p, k) => {
      const sp = s.players[k];
      if (!sp) return;
      Object.assign(p, sp, { r: R, h: TALL, ammo: Object.assign({}, sp.ammo), owned: sp.owned.slice(), fobs: Object.assign({}, sp.fobs) });
    });
    g.mons = s.mons.map((mo) => Object.assign({}, mo));
    g.items.forEach((it, k) => { it.taken = !!s.items[k]; });
    if (s.decor) g.decor.forEach((d, k) => { if (s.decor[k]) Object.assign(d, s.decor[k]); });
    g.shots = s.shots.map((sh) => Object.assign({}, sh));
    g.doors.forEach((d, k) => { Object.assign(d, s.doors[k]); g.map.ceil[d.i] = d.h; });
    for (const i of s.switched) { const sp = g.map.spec[i]; if (sp && sp.on) g.map.wall[i] = g.map.tex.indexOf(sp.on); }
    g.switched = s.switched.slice();
    g.flowAt = -1;
  }

  // a fingerprint of the rules, so a browser can tell whether the game server has the same ones
  let VERSION = 2166136261;
  for (const ch of String(engine).replace(/\r/g, '')) VERSION = Math.imul(VERSION ^ ch.charCodeAt(0), 16777619);
  VERSION = (VERSION >>> 0).toString(36);

  return {
    create, LEVELS, ROOMS, THINGS, KINDS, SHOTS, ITEMS, DECOR, WEAPONS, AMMO_MAX,
    EYE, TALL, R, STEP, RAISE, DOOR_H, MAX_HP, MAX_BONUS, VERSION,
    ARENA, ARENAS, DM, DM_WEAPONS, CROUCH_H, EYE_C, DM_PITCH, DM_TURN_MAX, HIT_R,
    DM_WALK, DM_SPRINT, DM_CROUCH, SLIDE_MIN, SLIDE_BOOST, SLIDE_STOP,
    JUMP_V, JUMP_BUF, BHOP_MAX, WALL_VZ, WALL_SP, MANTLE_T, MANTLE_MAX, eyeOf,
  };
})();

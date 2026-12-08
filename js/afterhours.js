// Haakon After Hours: the first-person shooter on the games console in Boardroom 114, in the spirit of
// the old ones with flat monsters in a 3D world. You stayed late, and the office has been overrun by
// dust bunnies, mould and machinery come to life. This is the rules: the levels, moving about, doors,
// switches, what you pick up, your weapons and what's after you. Nothing in here draws or reads keys
// (AfterHoursGame in js/game.js does that), so the same rules can run on the game server one day, for
// co-op and a foam deathmatch, and server/test/afterhours.test.js plays them with no browser.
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
  const AMMO_MAX = { darts: 200, slugs: 50 };
  const START = { hp: 100, armour: 0, ammo: { darts: 50, slugs: 0 }, owned: [true, true, false] };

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
  // What you pick up: hp (health, up to max), armour (up to max), vest (armour, all at once), ammo and n,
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
  // ticks before you can fire again. melee hits whatever's within reach.
  const WEAPONS = [
    { id: 'stapler', name: 'STAPLER', melee: true, dmg: [2, 20], reach: 1.05, delay: 24 },
    { id: 'pistol', name: 'FOAM DART PISTOL', ammo: 'darts', dmg: [5, 15], pellets: 1, spread: 0.04, delay: 20 },
    { id: 'scatter', name: 'FOAM SCATTERGUN', ammo: 'slugs', dmg: [5, 15], pellets: 7, spread: 0.1, delay: 56 },
  ];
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
    const isThing = (ch) => Object.prototype.hasOwnProperty.call(THINGS, ch);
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
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let ch = at(x, y);
        if (isThing(ch)) {
          if (THINGS[ch] === 'start') start = { x: x + 0.5, y: y + 0.5 };
          else things.push({ kind: THINGS[ch], x: x + 0.5, y: y + 0.5 });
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
    return { m, things, start };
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
  const num = (v, lo, hi) => (typeof v === 'number' && v === v ? Math.max(lo, Math.min(hi, v)) : 0);

  // ---------- a game ----------
  function create(opts = {}) {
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
  function clean(inp) {
    inp = inp && typeof inp === 'object' ? inp : {};
    return {
      move: num(inp.move, -1, 1), strafe: num(inp.strafe, -1, 1), turn: num(inp.turn, -TURN_MAX, TURN_MAX),
      fire: !!inp.fire, use: !!inp.use, weapon: Math.floor(num(inp.weapon, 0, WEAPONS.length)), cycle: Math.sign(num(inp.cycle, -1, 1)),
    };
  }

  // Is anything in the way of o standing at (x, y)? Solid cells, a step too high, too little headroom, or
  // something solid (unless it's already in o's way where o is, and o's moving off it).
  function fits(g, o, x, y) {
    const m = g.map;
    if (!under(m, x, y, o.r)) return false;
    if (UF - o.z > STEP + 1e-9) return false;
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
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (o.r * 0.8)));
    const sx = dx / n, sy = dy / n;
    let moved = 0, bx = false, by = false;
    for (let k = 0; k < n; k++) {
      const mx = bx ? 0 : sx, my = by ? 0 : sy;
      if (!mx && !my) break;
      if (fits(g, o, o.x + mx, o.y + my)) { o.x += mx; o.y += my; moved += Math.hypot(mx, my); }
      else if (mx && fits(g, o, o.x + mx, o.y)) { o.x += mx; moved += Math.abs(mx); by = true; }
      else if (my && fits(g, o, o.x, o.y + my)) { o.y += my; moved += Math.abs(my); bx = true; }
      else { bx = by = true; break; }
      // (up a step as soon as you're on it; and a monster, which doesn't fall the way you do, down one
      // as soon as it's off it)
      if (under(g.map, o.x, o.y, o.r) && (o.z < UF || o.vz === undefined)) o.z = UF;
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
    // pushing: on the ground, or a little while you're falling
    under(m, p.x, p.y, R);
    const ground = p.z <= UF + 1e-6, push = ACC * (ground ? 1 : AIR);
    let fx = inp.move, fy = inp.strafe;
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
  function pickUp(g, p, k, it) {
    const I = ITEMS[it.kind];
    if (I.hp) { if (p.hp >= I.max) return; p.hp = Math.min(I.max, p.hp + I.hp); }
    if (I.armour) { if (p.armour >= I.max) return; p.armour = Math.min(I.max, p.armour + I.armour); if (!p.armourClass) p.armourClass = 1; }
    if (I.vest) { if (p.armour >= I.vest) return; p.armour = I.vest; p.armourClass = 1; }
    if (I.weapon) {
      const had = p.owned[I.weapon];
      if (had && p.ammo[I.ammo] >= AMMO_MAX[I.ammo]) return;
      p.owned[I.weapon] = true;
      p.ammo[I.ammo] = Math.min(AMMO_MAX[I.ammo], p.ammo[I.ammo] + I.n);
      if (!had) switchTo(p, I.weapon);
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
    if (!I.fob) { g.stats.items++; g.points += 25; }
    g.events.push({ e: 'pickup', p: k, kind: it.kind, msg: I.msg });
  }
  function switchTo(p, w) {
    if (w === p.weapon && p.pending < 0) return;
    p.pending = w;
    if (p.wst !== 'lower') { p.wst = 'lower'; p.wt = RAISE; }
  }
  const hasAmmo = (p, w) => !WEAPONS[w].ammo || p.ammo[WEAPONS[w].ammo] > 0;
  // the best weapon you have ammo for
  const bestWeapon = (p) => { for (let w = WEAPONS.length - 1; w > 0; w--) if (p.owned[w] && hasAmmo(p, w)) return w; return 0; };
  function weaponTick(g, p, k, inp) {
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
    } else {
      if (p.wt > 0) p.wt--;
      else if (!hasAmmo(p, p.weapon)) switchTo(p, bestWeapon(p));
      else if (inp.fire) fire(g, p, k);
    }
  }
  function fire(g, p, k) {
    const W = WEAPONS[p.weapon];
    if (W.ammo) p.ammo[W.ammo]--;
    p.wt = W.delay; p.shot = g.t;
    g.events.push({ e: 'fire', p: k, w: W.id });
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
    if (d.kind === 'door' && (d.st === 'open' || d.st === 'opening')) { d.st = 'closing'; g.events.push({ e: 'door', i, open: false }); return; }
    if (d.kind === 'secret' && d.st !== 'shut') return;
    openDoor(g, d);
  }
  function openDoor(g, d) {
    if (d.st === 'opening' || d.st === 'open') return;
    d.st = 'opening';
    g.events.push({ e: 'door', i: d.i, open: true });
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
        if (d.kind === 'door' || d.kind === 'red' || d.kind === 'blue' || d.kind === 'yellow') {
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
  };
})();

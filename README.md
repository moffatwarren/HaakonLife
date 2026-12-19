# Haakon Life

A top-down, Game Boy–style walkabout of the Richmond office (both floors).

## Playing

Open `index.html` in any browser. It works straight from the folder (no server
needed), or you can copy the whole folder to any web host. Keep `index.html`
and the `js/` folder together.

When it's served from a website (like haakonlife.com), the page asks the server for
the newest copy of each file in `js/` every time it loads, so phones pick up an
update straight away. The title screen shows when the version you're running was
published ("Updated ...").

haakonlife.com updates itself: every push to `main` that changes `index.html`, `js/`
or `assets/` uploads those files to the Namecheap hosting by FTP
(`.github/workflows/deploy-site.yml`, using the `FTP_SERVER`, `FTP_USERNAME` and
`FTP_PASSWORD` repository secrets). The Actions tab has a **Run workflow** button to
upload again without a push. It checks first that every game is hooked up everywhere it
needs to be (see **Testing**), and if not, nothing goes up and GitHub emails you.

| Action | Keyboard | Mouse (on a computer) | Touch | Controller (Xbox / PlayStation) |
| --- | --- | --- | --- | --- |
| Move | Arrows / WASD | Left click where to go, or hold it down and point | Thumbstick (a D-pad in menus and most mini-games). In Morale Madness, MY CARDS, chess, checkers and poker, tap the screen too | Left stick or D-pad |
| A: interact, confirm | E / Space (and Enter in a menu) | Left click someone or something (you walk up to it first); in a menu, left click | A | A / ✕ |
| B: back, cancel (out in the parking lot at Christmas, throw a snowball) | Esc / X / Shift | Right click | B | B or X / ○ or □ |
| Start menu (map, edit your character, zoom, sound, music) | Enter (or Esc while walking) | Left click yourself | START | Menu / Options |
| Map | M | (Start → Map) | (Start → Map) | Y or View / △ or Share (Create on a PS5) |

- **Enter:** on a keyboard Enter is START, so walking round it opens the Start menu and in a
  mini-game it brings up that game's menu. In a menu, though, Enter does what Space does: it picks
  the option you're on rather than closing the menu, and Esc closes it. That's every menu and dialog
  (the Start menu, a mini-game's own menu, the answers to a question), the screens outside the
  mini-games (the title, the character editor, where Enter changes the part you're on and DONE
  finishes, the computers' desktop, the leaderboards, Linda's and Kiki's lists), and MY CARDS and SDG,
  which are all menus. Decorating your lair keeps Enter as START: it turns what you're carrying, or
  brings up the menu. A controller's START and a phone's still close a menu, as they always have.
  In the code it's `enterPicks` in "input" in `js/game.js`: a layer with no `doing` gets Enter as A,
  and a mini-game says when it wants it with `enterA` (a getter, while its own menu is up).
- **The mouse:** on a computer you can play most of the game with a mouse as well as the keys.
  - **Walking round** goes as it does in Diablo. Left click somewhere and you walk there, finding your
    own way round desks and walls. Little corners mark where you're going. Left click a coworker,
    another player or a thing, from however far off, and you walk up to it, turn to face it and press
    A at it: talk to them, sit at the computer, open the fridge. A coworker is followed if they walk
    off, and anywhere on a spruce counts as the spruce. Floor is for walking onto, snow included (a
    snow angel is A's), and so are the walls (`WALLS`), but the computer parts on the floor are
    something to use. Hold the left button down and you keep going wherever the pointer is, until you
    let go and stop. A press shorter than a quarter of a second (`HOLD_T`) is a click, and so is a
    press on someone or something however long it's held, until the pointer moves off it. Holding,
    you head straight for the pointer whenever nothing's in the way, so you walk onto the stairs and
    out of the doors to the parking lot just as the keys take you. With something in the way, it
    depends on the mouse. Moving it about, you're pointing at a spot, and you go round to get there,
    as a click does. Keeping it still, you're pointing a way to go (the spot under it moves on as the
    view follows you), so you only go round something small, like a desk, and otherwise push on that
    way and slide along the wall, as the stick would. The right button is B wherever you click it,
    yourself included, so out in the parking lot it throws a snowball the way you're facing. Click
    the stairs (any step of them) or the doors outside to go through them; otherwise a walk keeps off
    them, off the other bathroom, and off the rink if there's another way. Somebody standing in the
    way is walked round, and after a few goes you give up. Any key, or the stick, takes over at once.
    The pointer turns into a hand over somebody you can talk to, and over you: left click yourself
    for the Start menu. This is "walking with the mouse" in `js/game.js` (`walkPlan`, `walkStep`,
    `worldPoint`, `clickUse`, `worldHold`, `holdTo`), going by where the world was last drawn
    (`viewAt`, zoom and all).
  - **Menus:** every menu and dialog, and the screens along the way (the title, your name, the
    character editor, the costume and sweater pickers, the map, the leaderboards and the Hall of
    Fame, Linda's and Kiki's lists, the live sign-up sheets, and saying something to other players).
    Point at something and it's picked; the left button is A and the right one is B. A click
    anywhere puts a dialog away. A click off a menu closes it, but not off the answers to a
    question (it might only be a click on what's being asked). The wheel scrolls where there's
    something to scroll. Pointing never makes a sound: only clicking does.
  - **Mini-games keep to the keys,** their own menus too, except Morale Madness (a game, MY CARDS and
    a new card turning over), the office computers' desktop and SDG, chess and checkers, and poker
    (Spring Roll Hold'em and Live Hold'em), which take the mouse as their menus do, and Haakon
    After Hours, where the mouse turns you and fires. Humbug Sweeper stays on the keys on purpose:
    its times go on a leaderboard and the Christmas Cup, and a mouse would beat the D-pad on a phone. So do Galaxy Guard, Sales Ski Trip and Deadline, the computers' other games.
  - **Chess and checkers:** the cursor follows the pointer round the board. Click a piece of yours to
    pick it up, then a square it can go to. A click anywhere else on the board puts it back, and the
    right button is B (the menu). A click off the side picker at the start doesn't walk you away.
  - **Haakon After Hours:** click the picture and it keeps the pointer (pointer lock), so moving
    the mouse turns you and looks up and down, the left button fires, the right one opens doors and the wheel changes
    weapons. Esc gives the pointer back and pauses. On the screens after a level, at the end and
    when you're done for, a click goes on, like A. This is `ahMouse` and `ahLock` in `js/game.js`.
    The deathmatch works the same way, but Esc brings up its menu without stopping the match, and
    the lobby's START and LEAVE take a click. In Chrome, Edge and Opera that first click in a match
    also goes fullscreen and locks the keyboard (`ahFull`), because crouching on Left Ctrl and
    walking forward on W is Ctrl+W, which closes the tab, and a page can only keep that key for
    itself while it's fullscreen with the keyboard locked. Every key then comes to the game, Esc too
    (it still brings up the menu; hold it to come out of fullscreen), until you leave the deathmatch.
    Anywhere else, Ctrl+W (or anything else that would leave the page) in a match that's on asks
    whether you want to leave first.
  - **Poker:** point at Fold, Call, Raise or All in to pick it, and click to do it. Raising, click
    along the bar for how much (all the way right is all in), then the button with the amount on it
    to bet it; a click anywhere else puts it back. Between hands a click deals the next one, and on
    Zin's computer the window's x is B, as the right button is.
  - In the code, a layer that takes the mouse has `point(x, y, button)` and maybe `wheel(steps)`, and
    the screens that aren't layers have theirs in `MODE_MOUSE`: see "the mouse" in `js/game.js`.
- **Tapping the screen:** on a phone, only Morale Madness, MY CARDS, chess, checkers and poker
  (Spring Roll Hold'em and Live Hold'em) take taps, and the box you type in (see **Typing**).
  Everywhere else a tap on the screen does nothing, and you use the on-screen buttons.
  - A finger can't point at something first, as the mouse does. So one tap picks something (the
    cursor goes there), and a tap on what's already picked does it, as A would. Dragging a finger up or down is
    the scroll wheel. A tap near something counts as on it, since a fingertip is bigger than what
    it's aiming at (`tapBox`).
  - **Chess and checkers:** a move is two taps, the piece and then where it goes, since picking a
    piece up only shows where it can go (there's nothing to look at first). A tap anywhere else on
    the board puts it back. The menus go as above: a tap picks, a tap on what's picked does it.
  - **Poker:** a tap picks a button and a tap on the picked one does it, so whichever is picked
    when your go comes round (Call or Check) takes one tap, and Fold and All in always take two.
    Raising, a tap on the bar sets how much and a tap on the button with the amount on it bets it;
    a tap anywhere else puts it back. Between hands a tap deals the next one, and LEAVE or KEEP
    PLAYING (after B) take taps too.
  - While one of those is up, the screen sits above the D-pad's invisible margin, which reaches over
    the screen's edge on a small phone held sideways (`body.taps`).
  - The mouse works as it did before taps. In the code, a layer that takes taps has `tap(x, y)` as
    well as `point`, and a tap never reaches `point`: see "touch" in `js/game.js`.
- **Typing:** your name, a password and a line to say to other players (in the office, or at a live
  game of chess, checkers or poker) are typed on a real keyboard: a computer's, or a phone's own.
  There's no keyboard on the screen to pick letters from.
  - On a computer the box takes the keys as soon as it's up. Arrows move the caret, Backspace rubs
    out, and pasting works. Enter is OK (or says it) and Esc goes back. Clicking between the letters
    puts the caret there, and there are OK and BACK (or SAY IT and CANCEL) buttons to click.
  - On a phone, tap the box and the phone's keyboard comes up, with capitals where they go and a
    Done (or Send) key that's OK. It comes up by itself when it can: phones only let a page bring
    it up straight after a tap, so it does for saying something (the tap on A that picks CUSTOM, or
    on START at a live game), and on Android usually for your name too. With nothing typed yet, A brings it up as well; once
    there's something in the box, A is OK. B goes back.
  - With a controller, A or START is OK and B goes back, but the letters still need a keyboard.
  - Only what the font can show goes in (curly quotes and long dashes from a phone become plain
    ones), and only as much as there's room for.
  - In the code it's "typing" in `js/game.js`: a real text box (`typeEl`), see-through and kept over
    the box drawn on the screen, so the browser treats it as a text box. `typeOpen` opens one and
    the screen calls `typeBox` each frame it's showing it; one that isn't drawn is put away, and a
    phone's keyboard with it. While one's up, keys go into it rather than the game (`typeKey`),
    except Enter (START) and Esc (B). A phone's keyboard being up doesn't resize the game (`layout`).
- **Lists longer than the screen:** a list with more in it than fits has a slim scroll bar down its
  right side: the catalogue in your lair, OTHER LAIRS, a long menu (like the games to challenge someone
  to), PLAY TIME, the Hall of Fame's Champions, Quests and Most played, the live sign-up sheets, the SDG app's parts and MY
  CARDS (where it goes between the big card and the page). Its thumb is the part you can see. The
  arrow at each end is dark while there's more that way and faint once there isn't, and the one at
  the bottom bobs so you notice it. In the code it's `scrollBar` in `js/game.js`: give one to any
  new list that scrolls.
- Controllers: pair an Xbox or PlayStation controller with your phone or computer over
  Bluetooth (or plug it in), then press a button on it: browsers keep a controller hidden
  from a page until then (and from any page that isn't https). While you play with one,
  the hints in the game name its buttons, and a phone tucks its on-screen buttons away
  for a bigger screen (touch the screen to bring them back). Browsers won't let a
  controller start the sound, so it starts with your first click, tap or key.
- You aren't kept to the floor's tiles, on any map: you go whichever way you push,
  diagonals too (two arrows at once, or a thumbstick, as fast as you push it), and slip
  round a corner you only just catch, so doorways and the gaps between desks are easy to
  get through. Press A to talk to whoever is in front of you, or to use what you're
  facing, without having to line up with it first.
- Walk onto a staircase to change floors, or face the elevator doors and press A.
- After the title screen, type your name (the game remembers it; see **Typing** for doing it on a
  phone), then make your
  character: gender, skin, hair and its colour, something on your head (a cap, a toque,
  a hard hat, a cowboy hat, headphones, glasses, shades or a bow, a Santa hat once
  your name has come in over Christmas, humbug antlers if your name won
  the Christmas Cup: see **Christmas**, and a ghost mask once your name has set Linda
  free: see **Linda's list**), a shirt and pants, each in a colour, any extras worn
  over your clothes (a ribbon once your name has been Employee of the Month: see
  **Employee of the Month**, and a giant candy cane once your name has got it off the elf in the
  parking lot: see **Christmas**), and flair (the Office Champion's star trail: see **The Hall of
  Fame**, and the Sweeper if your name won the Christmas Cup). Up and down pick a part, left and right (or A) change it,
  RANDOM picks for you and DONE (or START) heads into the office. Your character is
  saved with your name (see **Saved characters** below), so typing the same name on
  a phone and a computer gets you the same one. Don't try calling yourself Bob,
  though: there is only one of those.
- To change your character later, pick **Edit character** in the Start menu. It's the
  same screen (then the costume or ugly sweater picker in season), and you carry on from
  where you were standing. B backs out without changing anything, and other players see
  you as busy while you're in there.
- **Zoom** in the Start menu brings the view in on your character while you walk round
  the office, the plant and the parking lot: FAR is the usual view, MID twice as close and
  CLOSE three times. Your pick is saved in this browser. It's only for walking round: names
  and speech bubbles stay their usual size, and every game looks the same whatever it's set to.
- The parts are in "your own character" in `js/art.js`: the colours, then the hair,
  head things, shirts, pants, extras and shoes, each drawn as rows of pixels, and flair. Everybody has
  office shoes, sneakers and work boots to pick from. Only ever add to the end
  of a list, because a saved character is a list of places in them. Coworkers' colours
  are `LOOKS` at the top of the same file.

## Mini-games

Walk up to these and press A:

- **Office computers**: SDG, lay out an air handling unit. It works with the mouse too, like any
  program: click a component (in the list or the drawing) to pick it and a button to press it,
  with Move a click puts the component where you clicked, and the wheel goes up and down the list
  - **The desktop:** each computer has its own program's icon first, then Galaxy Guard, Sales Ski
    Trip, Deadline and Humbugs (Humbug Sweeper), three over two. Left and Right go along the icons and
    on to Exit, Up and Down go between the rows (and from the bottom row to Exit), and A opens the one
    that's picked. The bar along the bottom says which that is, and has Exit. With the mouse, click an
    icon to open it. It's `ComputerScreen` in `js/game.js`, with the programs in `PROGRAMS`.
- **Galaxy Guard** (every office computer, beside its own program): a neon space shooter over a
  glowing grid floor. Rows of aliens march back and forth above you, a step lower each time they
  reach the side and quicker the fewer are left. Steer your ship along the bottom with the arrows
  and hold Space to fire (three shots in the air at once, so aim). Their bombs are big glowing orbs
  with trails, and a shot knocks one out of the sky. From the second wave the odd alien breaks away
  and swoops at you, worth double if you get it on the way; if it gets past you it comes round from
  the top to its place again. Squids are worth 30, the ones in saucers 20 and the bugs and blobs 10.
  The commander in the middle of the top row takes two hits (it goes yellow after the first) and is
  worth 100, and a pink saucer crosses the top now and then for 50 to 300.
  - **Waves:** there's no last one. Each gets harder up to the 20th, and then it holds there. New
    things come in along the way: yellow darts aimed at you from the 3rd wave, the commander firing
    three at a time from the 6th, two divers at once from the 6th and three from the 12th, divers
    dropping darts from the 8th, and gold-armoured saucer riders that take two hits from the 11th.
  - **The mothership** comes instead of the rows every 5th wave. It sweeps from side to side, taking
    turns at a fan of shots, a burst aimed at you, escorts that dive at you, and a rain from its side
    guns. It has a bar of hits along the top, more each time it comes, and below half it turns red
    and attacks harder. Down, it's worth 1,000 for each time it's come and drops three power-ups.
  - **Points:** hits in a row build a multiplier on everything you score, x2 after 8 and up to x5
    (the bar under your score). A shot that misses takes it down a step, and being hit takes it back
    to x1, so careful aim pays. Each wave cleared is worth 50 times the wave, and twice that again
    if you lost no hearts in it (PERFECT).
  - **Power-ups:** a downed alien now and then drops one to catch, and the commander always does. Spread
    shot (three ways at once), rapid fire and the laser (it goes on through everything in its way)
    last twelve seconds, with a bar by the bottom right, and a miss with one of them costs nothing.
    A shield takes one hit for you. Slow-mo slows everything but you for seven seconds. A nova
    clears every bomb on the screen (10 points each) and takes out the divers. A heart is another
    heart, and you can hold five. You start with three, and every third wave you clear gives you one.
  - **The end:** lose your last heart, or let the rows get down to you, and it's over. Space plays
    again; Enter or X brings up the menu (keep going, a new game, leave). It keeps to the keys, like
    Humbug Sweeper.
  - **The code:** it's `GalaxyGame` in `js/game.js`. `hard()` is how hard a wave is, `motherTick` is the
    mothership and `GG_POWERS` the power-ups. The pictures are in `GG_SPRITES`, `GG_PLANETS`,
    `GG_SHOTS` and `GG_BOMBS`, drawn with paths at double resolution and given their glow by
    `ggGlow`. Its songs are `galaxy` and `galaxyboss` (the mothership) in `js/music.js`
- **Sales Ski Trip** (every office computer, beside its own program and Galaxy Guard): the sales
  team's day on the slopes. You ski down a hill that never ends, in whatever you wear in the office,
  looking down on it from above, and from 600 m down an abominable snowman in a red toque is after
  you.
  - **Skiing:** Left and Right turn you a step at a time, and keep turning while you hold them.
    Straight down is quickest, a little across nearly as quick, well across slower, and side on
    stops you. Down points you straight down again, and held while you're going straight it tucks
    you in for a quarter more speed. Up snowploughs. Deep snow slows you right down, and on ice
    you can't turn.
  - **What's on the hill:** pines, bare birches, rocks and stumps, busier the further down you go
    (the first 60 m straight down from the start are clear). Space hops, high enough to clear a
    rock or a stump but not a tree. The sales team is out too (Mike H., Howard, Tho, Wade, JP,
    STEPHEN, Mike Friesen and Mauro, on skis, snowboards and a toboggan), and from 1,500 m so is
    the odd moose. Ski into anybody and they have something to say about it. Hitting anything is
    a crash: you're down in the snow for over a second, and then you can't crash again for a
    moment while you get going.
  - **Jumps and tricks:** a ramp throws you up and out, further the faster you hit it. Space in
    the air off a ramp does a trick, each named after a part of the job (the Cold Call, the Upsell,
    the Closer and so on). There's time for two if you start straight away, and three going flat
    out with a coffee in you. Land in the middle of one and it's a wipeout, the same as a crash.
  - **Points:** every metre down the hill is worth your multiplier, x1 to x10 (the badge beside
    your score). It goes up one for every 150 m without a crash (the bar under it), every pair of
    flags you ski between and every trick you land, and a crash puts it back to x1. So your score
    is how far you got, times how cleanly you skied it.
  - **The abominable snowman:** "Something big is following..." from 450 m, and at 600 m it comes
    roaring down the hill behind you, white and shaggy. The ABOMINABLE bar is how close it is, and
    while it's off the top of the screen a red arrow shows where. It starts out a little slower
    than you, but it gets quicker the further down you go, and it's never more than 60 m behind,
    so every crash or slow stretch lets it close in. A coffee is four seconds of extra speed. You can carry up to three
    doughnuts, and X throws one back to it: it sits down to eat it for three seconds.
  - **The end:** in the end it catches everybody, so there's no top score. It scoops you up and
    carries you off back up the hill, leaving your skis in the snow, and your score goes on the
    SALES SKI TRIP board. Space skis again, and X or Enter leaves. During a run Enter brings up
    the menu (keep skiing, start again, leave), since X is for doughnuts. It keeps to the keys,
    like Galaxy Guard.
  - **The ski goggles:** get 3,000 m down the hill in one run and they're yours, with your head
    things in the character editor (see **Special items**).
  - **The code:** the rules are `js/ski.js` (`SKI`), with no drawing or keys, so the same hill could
    be raced live one day, and `server/test/ski.test.js` plays them. `SkiGame` in `js/game.js` draws
    it: the pictures are `skPinePic`, `skYetiPic` and the rest, painted with paths at double
    resolution, and you're your own character on red skis. Its songs are `ski` and `yeti`
    (once it's after you) in `js/music.js`. It was tuned by simulation, not by hand: a computer
    skier that sees the whole screen scores about 28,000 and is caught about 3.6 km down, and one
    that only sees 6 m ahead scores about 4,000 and is caught about 1.6 km down.
- **Deadline** (every office computer, beside its own program, Galaxy Guard and Sales Ski Trip):
  the walls are closing in. A clock sits in the middle of the screen, and your pointer (the one on
  every office computer) goes round it. Walls come in from the edges on all six sides, and one that
  reaches you on your side catches you.
  - **Playing:** hold Left or Right to go round the clock to the gaps (Right goes the way the hands
    go). A wall on the side next to you only stops you going that way until it's gone past. The whole
    thing turns as it goes, every so often back the other way, and pulses gently to the beat of the
    song. Nothing flashes.
  - **The days:** you start on Monday. Tuesday comes at 10 seconds, Wednesday at 20, Thursday at 30,
    Friday at 45, overtime at 60, the weekend at 90 and an all-nighter at 2 minutes, each in its own
    colours. Each day the walls come quicker, with less time to spare between them, it turns faster,
    and new patterns come in: the gap going round a side at a time on Tuesday, the spiral you keep
    ahead of on Wednesday, the long way round on Thursday and the quick zigzag on Friday. After the
    all-nighter the walls keep on getting quicker, every 10 seconds, so there's no top score.
  - **Fair walls:** every pattern is laid out in beats, a beat being long enough to cross a side with
    time to spare, so each one can be got through however quick the walls are. Between two patterns
    there's always time to get from wherever you could be to the next gap.
  - **The end:** once you're caught your pointer turns into an hourglass, and your time, to the
    hundredth of a second, goes on the **DEADLINE** board. Space plays again and X leaves. During a
    game X or Enter brings up the menu (keep going, start again, leave), which stops the clock. It
    keeps to the keys, like Galaxy Guard.
  - **The code:** the rules are `js/deadline.js` (`DEADLINE`), with no drawing or keys, so two players
    could face the same walls live one day, and `server/test/deadline.test.js` plays them.
    `DeadlineGame` in `js/game.js` draws it: the clock is `dlClock`, the walls `dlWall`, your pointer
    `dlPointer` and each day's colours `DL_DAYS`. Its song is `deadline` in `js/music.js`. It was
    tuned by simulation, not by hand. A computer player that sees everything and never hesitates is
    never caught, which shows every pattern can be got through. One that thinks again every fifth of a
    second lasts about 75 seconds, one that's a fifth slower about 50, and one at nearly half a second
    about 30.
- **Zin's computer** (office 126): Spring Roll Hold'em, no-limit Texas Hold'em against Cody and Dmitriy, played for spring rolls. The arrows pick Fold, Call, Raise or All in and A does it; or click, or tap, the button (see **The mouse** and **Tapping the screen**)
- **Cody's casino** (cubicle 142): see below
- **Your Secret Lair** (the empty room by the ground floor's elevator): see below
- **Coffee machine** (lunch room): catch the coffee in your cup. Over the first 150 drops the nozzle gets quicker and twitchier, then it keeps that pace, pouring until 100 drops have gone on the counter (the SPILL meter on the right); you're scored on how many you catch. Every 50 fills a cup, and you get an empty one
- **Jenn's cookies** (the lunch room counter, by the sink): after the note on the plate, Jenn's
  Cookie Showdown, an eating contest against Nik and Dmitriy, with Jenn judging and Bandit under
  the table hoping for crumbs.
  - **Eating:** Space takes a bite of the cookie in your hand, which fills your mouth (MOUTH, along
    the bottom). You chew it down by yourself, quicker the fuller your mouth is, so keep it nearly
    full: bite whenever the level is in the green, which is as much room as the next bite needs.
    Bite with no room and you choke, and cough for a while with no chewing, so mashing gets you
    nowhere.
  - **Milk:** every bite dries your mouth out (DRY), and a dry mouth chews far more slowly. Down
    takes a gulp of milk, which puts that right. The glass holds three gulps, and Jenn tops it up
    by one every five and a half seconds.
  - **The cookies:** chocolate chip, oatmeal raisin (chewy, so slower, but not so drying),
    shortbread (three big bites, and very drying), gingersnaps (three small ones) and, after the
    first few, now and then a giant one worth two. Every so often Nik or Dmitriy slips one of
    their own burnt cookies into your hand: X pushes it away, while biting it means a long
    coughing fit, and only Jenn's count. Pushing one of hers away just wastes it.
  - **The end:** Nik and Dmitriy each eat at a pace that keeps going up (Dmitriy starts slower but
    speeds up more), and you're out the moment either of them has eaten more than you, so there's
    no top score. Your score is how many you'd eaten, on the COOKIE SHOWDOWN board. Enter brings
    up the menu (keep eating or give up), since X is for pushing cookies away.
    "Eat 15 cookies in Jenn's contest" can turn up on Linda's list: a first go gets about 13, and
    most people get there in a few tries.
  - **The code:** the rules are `js/cookies.js` (`COOKIES`), with no drawing or keys, so they could
    run on the game server one day for a live contest, and `server/test/cookies.test.js` plays
    them. `CookieGame` in `js/game.js` draws it (each cookie, bites and all, is `cookiePic`), and
    its song is `cookies` in `js/music.js`. It was tuned by simulation, not by hand: a computer
    player that bites the moment there's room eats about 47, one a third of a second slow about 34,
    and one twice as slow about 22.
- **Recycling bin** (lunch room): toss crumpled paper into the bin; watch the wind
- **Chess** (the lunch room table with the board on it): a whole game against whichever coworker happens to be looking for one. Pick white or black first. Each coworker always plays the same way, from Beginner to Shark, as it says under their name. The arrows move the cursor, A picks a piece up and puts it down, and B lets go of it, or with nothing in your hand opens the menu (keep playing or leave). With the mouse or a finger, click or tap the piece and then where it goes (see **The mouse** and **Tapping the screen**). A pawn reaching the far end asks what it should become. Stalemate, not enough pieces left, the same position three times and fifty moves with no capture or pawn move are all draws. Every piece is the shape you'd expect, so you can always tell which is which, with some air handling on top: a pawn's head is a little fan, a rook's walls are damper blades, the queen's collar is a copper coil and the king has the supply fan in his crown. Can also be played against another player (see **Playing together**)
- **Checkers** (the lunch room table under the chess one): a whole game against whichever coworker happens to be looking for one, played just like chess. Pick black or red first (black goes first). You have to jump if you can, and the pieces that must are lit up orange; a double jump goes one jump at a time, with the piece staying in your hand until it's done. A man reaching the far side is crowned, and his turn stops there. You win by taking everything or leaving them no move; the same position three times, or forty moves each with no jump and no man moved, is a draw. Each checker is a fan wheel in its round housing, seen from above, and a king has a gold crown on top. Can also be played against another player (see **Playing together**)
- **Fridge**: keep your eye on your lunch while the containers shuffle
- **Candy table**: hold A to reach for candy, and freeze when your coworker turns around
- **Photocopier**: drop each copy onto the pile; anything hanging over gets cut off
- **Electrical panels** (Instrument Room 168 and both electrical rooms): repeat the light sequence with the arrow keys
- **Punching bag** (fitness room): 5 punches; the closer to dead centre, the more points
- **Squat rack** (fitness room): mash A to stand up with the bar before time runs out; it gets heavier every lift
- **Treadmill** (fitness room): jump over the gym clutter (hold A to jump higher) and duck under hanging stuff with Down
- **Big TVs**: play Pong against the TV, first to 5
- **Wade's putting green** (2nd floor, office 137): 9 holes of top-down mini golf with sand and water (you can challenge another player to it too; see **Playing together**)
- **Air handling fan** (Boardroom 114): hold the wheel inside the target CFM band without tripping the motor, for long enough to balance the branch, then the next. The bands narrow, and from the 4th branch the load shifts and the band drifts, quicker each branch, until a branch runs out of time or the motor trips
- **Cooling coil** (Boardroom 114): hold the superheat in the green while the load wanders; frost it or flood it and you lose
- **Dampers** (Boardroom 114): three branches share one fan, so balancing them is a puzzle, not three dials
- **Haakon After Hours** (the games console on a cart in front of the TV in Boardroom 114): a
  first-person shooter in the spirit of the old ones, flat monsters in a 3D world, drawn at the
  game's own resolution. You stayed late, and the office came to life: dust bunnies, mould blobs,
  office chairs and printers. Fight your way round the ground floor, up the stairwell, and across
  the 2nd floor to the elevators, where something big is waiting.
  - **On a keyboard:** W and S (or Up and Down) walk, A and D step aside, and Left and Right turn,
    slowly at first. Space fires (J too), E opens doors and presses switches, 1, 2 and 3 pick a
    weapon and Q goes to the next. M is the map of what you've seen so far, and Enter pauses (keep
    playing, the mouse speed, start again, leave). The mouse speed goes from 1 to 10 (4 to start
    with) and is saved in this browser.
  - **With the mouse:** click the picture and it keeps the pointer. Moving the mouse turns you and
    looks up and down, the left button fires, the right one opens doors and the wheel changes
    weapons. Esc gives the pointer back, and pauses. Looking up and down slides the picture, the way
    the old games that let you look up did, and it's only for seeing: a shot still finds whatever's
    in line with you, up or down, so the keys and a phone don't need it.
  - **With A and B** (a phone or a controller): on a phone the thumbstick walks and turns, as far as
    you push it, A fires, and B tapped opens doors. Held, B makes the stick step aside instead, and
    Up or Down change weapons. A controller's left stick walks and steps aside, its right stick
    turns and looks up and down, its D-pad walks and turns, the triggers fire and the bumpers
    change weapons.
  - **Weapons:** the stapler, up close, which never runs out; the foam dart pistol, with 50 darts to
    start; and the foam scattergun, seven slugs at a time, which is waiting in the lunch room (and
    upstairs in meeting room 179). Like the old games you only aim left and right: a shot finds
    whatever's in line with you, up or down, as long as you can see the middle or the top of it, so
    a dust bunny can hide behind a cubicle wall.
  - **The monsters** wait until they see you or hear a shot, then come for you. Dust bunnies bite,
    mould blobs spit spores, office chairs charge, and printers stay put and fire sheets of paper.
  - **The boss,** at the end of the 2nd floor: a vending machine, on its way up in the broken
    elevator. It throws cans of pop three at a time, and charges you and knocks you back, but if it
    runs into a pillar or a wall instead it's dazed for a moment. Down to half, it gets mad: its
    lights go red and it throws five at a time, more often. While it's after you, its name and how
    much it has left show along the bottom of the view.
  - **The pop can hat:** beat the vending machine and it's yours, with your head things in the
    character editor (see **Special items**): a white helmet with a can of its pop on each side,
    and a straw from each one round to your mouth. You're asked whether to wear it when the floor's
    tally comes up, or as you leave if you go before then. This is `popHatTell` in `js/game.js`.
  - **What you pick up and shoot:** coffee and first aid kits for health, doughnuts (which go past
    100), hard hats and the hi-vis vest for armour, darts and slugs, and the red, blue and yellow
    security fobs, which open the doors of their colour. Pressurized fire extinguishers explode when
    shot, blasting nearby monsters (and you, if you're too close) and setting off any other
    extinguishers nearby.
  - **Points:** every monster (100 for a dust bunny up to 300 for a printer, and 5,000 for the
    vending machine), 25 for everything you pick up and 1,000 for each secret. At the end of the
    level come bonuses for time to spare under par (25 a second), the health you have left, and
    getting every monster, every item and every secret. The total goes on the HAAKON AFTER HOURS
    board, when you finish or when you're done for. Done for, Space tries the floor you're on again,
    or from the elevator hall if you got that far, with what you had and the points you'd scored
    when you got there (the boardroom from scratch); at the end it brings up PLAY AGAIN and LEAVE.
  - **Levels:** two, and what you're carrying goes up with you, all but the fobs.
    - **THE BOARDROOM** (the ground floor): grab the blue fob in the copy room to unlock reception's
      security office for the red fob, which opens the server room. The switch in there opens both
      the stairwell and a service shortcut back to the cubicles, and the switch at the top of the
      stairs ends the level. Its three secrets are behind a slightly ajar locker in the fitness room,
      a loose boardroom panel and the lunch room fridge.
    - **THE 2ND FLOOR**: you come up into the stairwell, and the door back down is jammed. The blue
      fob is in the copy room, among the printers, and opens the haunted office. Go for the yellow fob
      in there and the racks along its wall swing open, with something in each. The yellow fob opens
      the electrical room, where the main breaker puts the power back on and lifts the shutter to the
      elevator lobby. Past it is the elevator hall: walk in and the broken elevator opens, and out
      comes the vending machine. Beat it and your elevator comes, and its LOBBY button ends the
      level. Its three secrets are behind some loose boxes in Davisson's office, Joe's Lego shelf
      (there's a party going on behind it) and a loose panel at the bottom of the stairs.
  - **The deathmatch:** the console asks PLAY SOLO or DEATHMATCH (when the game server's there).
    DEATHMATCH opens the sign-up sheet, with the matches waiting for players and START A NEW MATCH
    (or straight into a new one, if there's nothing to join), and matches that are on with a spot
    free. Two to four players, every one for
    themselves on THE SHOP FLOOR, and the first to 10 knockouts wins, or whoever has the most after
    10 minutes. Whoever starts the lobby is its host, and starts the match whenever they like once
    at least one other player is there (if the host leaves, it's the next player in the list).
    A match that's on can still be joined while there's a spot free: you come in away from
    everybody, with no knockouts yet and what everyone starts with, in the place of someone who's
    left or after everyone else, and the others see you join in the top left. Nobody can join while
    the results are up. The arena doesn't change partway through, so a third or fourth player who
    joins a match that started with two plays THE SHOP FLOOR. It's mouse and keyboard only (no controller, touch or
    on-screen buttons): the mouse aims, the left button fires, W, A, S and D walk at a steady
    walking pace, Shift toggles sprint, C or Left Ctrl (held) crouches — or launches into a boosted
    slide when you're running, Space or scrolling down jumps (and wall-jumps or mantles ledges),
    R reloads, E or the right button opens and shuts doors, and 1 to 5, Q or scrolling up pick a
    weapon. Esc brings up the menu (keep playing, the mouse speed, leave the match), and the match
    goes on while it's up.
    - **The rules:** everyone has 100 health and no armour. Your health comes back by itself: once
      you've gone 5 seconds without being hit, 20 a second, so it's full again within 10 seconds of
      the last hit. The number on the status bar goes green while it does. A shot is instant and goes exactly where
      you aim, up and down too, to the first player or wall in its way, with short-window server lag
      compensation so moving targets feel crisp. Crouching makes you half as
      tall, so a crate hides you, and you walk at half speed; it's also the only way through the duct.
      Pressing Shift while moving forward (W, or W + A/D) starts sprinting and stays sprinting if
      pressed again; stopping or moving backward / purely sideways drops you back to walking pace
      until you press Shift again. Holding C or Left Ctrl while sprinting starts a fast slide with
      an initial speed burst, and jumping while sliding and holding crouch lets you bunnyhop with
      that momentum. Pressing jump again in mid-air while looking mostly at a wall wall-jumps high
      off it with momentum; if you're looking at a climbable ledge and holding forward (W), it
      mantles onto crates, the loading dock, air handlers, stacked crates, office desks
      (auto-crouching) and the mezzanine gaps even if you press jump (release W to wall-jump off a
      climbable ledge instead), dipping your weapon while you climb.
      Doors stay how they're left. Done for, you're out for a moment, then a click or Space puts you back in
      somewhere away from everybody (or you're put back after 5 seconds). You lose everything you'd
      picked up, and come back with the stapler and the pistol, with two magazines for it (one in it,
      24 darts in all). What you pick up comes back after a while: 15 seconds for ammo, 20 for bubble
      wrap or a weapon and 30 for the rifle. Picking up a new weapon while you're mid-fight loads it
      into your inventory without yanking your current gun away.
    - **Bubble wrap** is an overshield. It lies where the first aid kits and the coffee are in the
      game on your own (nothing heals you in a deathmatch, since your health comes back by itself).
      A roll is 50, up to 100, and it takes hits before your health does. It wears off slowly, 2 a
      second, and you come back in without any. It shows as a blue bar under your health. A hit that
      only reaches someone's bubble wrap pops bubbles: they flash blue, your X is blue, and the damage
      goes up in blue. What gets through to their health goes up in the usual yellow (orange for 50
      or more), under the blue. When you're the one hit, the screen and the arc go blue, not red.
    - **The weapons** each do the same every time, so you can count: the stapler 35, up close; the
      pistol 17 a dart; the scattergun 10 for each of its seven slugs; the foam blaster 9 a dart, ten
      times a second; and the foam dart rifle 75, a shot every second and a half, with long darts of its own.
    - **Reloading:** a gun holds a magazine at a time: 12 darts in the pistol, 6 shots in the
      scattergun, 30 darts in the blaster and 3 in the rifle. Once it's empty it reloads by itself,
      from what you're carrying for it, and R reloads it sooner. That takes a moment (1 second for
      the pistol, up to 2 for the others), while the gun goes down out of sight and comes
      back up, and changing weapons stops it. A gun you didn't have comes loaded when you pick it up.
      The AMMO panel shows what's in the gun, big, and what you're carrying for it, small, and says
      RELOAD while you are. Everyone near you hears you reload.
    - **What you hear:** there's no music in a match (only in the lobby), so you can hear what's
      going on. Every gun has a sound of its own, much louder than in the game on your own: the
      pistol's sharp pop, the scattergun's boom and its pump, the blaster's quick zap and the rifle's
      crack, echo and bolt. Everyone's shots are heard right across the floor, and everyone's
      footsteps out to about 20 cells: plain on concrete, a clank on the mezzanine's grating and in
      the duct, softer on the offices' carpet, and hardly at all crouching. Your own are
      quiet, so you hear everyone else's over them. All of it comes from the
      side it's on, a little duller from behind you (stereo can't tell front from back), and quieter
      and muffled from round a corner or through a wall. So do doors, reloading and things coming
      back. This is `soundAt` and `steps` in `LiveDeathmatch`, and `sfxFrom`, which sends a sound
      through a panner and a filter of its own.
    - **Hitting someone:** a white X over your sights (red for a knockout) and a ping, and the
      damage you did rises from where they were hit, added up while you keep hitting them. They
      flash white. Whoever's hit sees a red arc on the side it came from. Knockouts go up in the
      corner (ANN darted BOB), with YOU GOT BOB! or BOB GOT YOU across the middle. The scores and the
      time left are at the top right, and the status bar has your knockouts and your place.
    - **THE SHOP FLOOR (2 players):** the plant where the air handlers are built, after hours. The hall in the
      middle has crates to crouch behind, stacks of them and air handlers to stand behind, and along
      its top a mezzanine, up a flight of stairs at either end, with crates along its edge to shoot
      from behind and gaps to drop down through. The rifle's up there. Off the hall are the loading
      dock up a step on the right (with the blaster), two offices on the left with a stairwell up to
      a storeroom on the mezzanine, and the lunch room along the bottom (with the scattergun), where a
      duct you can only crawl through goes to the pump room and up again to the dock.
    - **THE SHIPPING BAY (3–4 players):** automatically picked whenever more than two players are in
      the lobby. A larger, taller warehouse (`48 x 32`) built for sprint-sliding, crouch-bhopping,
      wall-jumping and mantling: wide east-west slide lanes, four central wall-jump pillars around a
      raised catwalk island, twin north and south mezzanines with opposing rifles, west offices and a
      server room with a slide-through duct hatch, a full-length east loading dock, and a south break
      room and pump room linked by an underpass duct.
  - **The code:** the rules are `js/afterhours.js` (`AFTERHOURS`), with no drawing or keys, so the
    game server runs the same file for the deathmatch (`server/tables/afterhours.js`), and
    `server/test/afterhours.test.js` and `server/test/deathmatch.test.js` play them. A level is its rows, a character to a cell: `ROOMS` are the cells every level
    shares, and a level's own `cells` go over them for that level. A level with a boss has `boss`:
    the doors it opens once the boss is beaten (a monster with `boss` in `KINDS`, which gets the bar
    on the screen). A trigger with `checkpoint` is where you try again from once you've got that
    far. The pictures are `js/afterart.js` (`AfterArt`): the walls, floors and ceilings, the
    monsters and your weapons (in your own hands and sleeves), all in one palette with 32 shades of
    each colour for the dark. `AfterHoursGame` in `js/game.js` reads the keys, the mouse and the
    controller and draws it all: `ahView` is the 3D view, a column at a time at the screen's full
    640 x 400 pixels (looking up and down moves its horizon), `ahMap` the map and `bar` the status
    bar. `LiveDeathmatch` is the deathmatch's lobby and match, with the same `ahView`. Its song is
    `afterhours` in `js/music.js`.
- **Supply cupboard**: match filter sizes before the pressure-drop alarm tops out. Every bank of four you finish, the pressure climbs faster, up to the 9th bank. Every bank after that keeps the 9th one's pace, so it goes on until the alarm wins
- **The other TVs** (the left-hand sets): Snake, so they aren't all Pong
- **Parts on the floor** (2nd floor): sort them into bins as they come past on the belt
- **Server racks**: patch every port to its matching colour
- **First aid dummy** (170 First Aid Station): one compression on each beat of the 110 bpm song, 2 points close to it and 1 near it. Off the beat, twice for one beat, or a beat let go by is a strike, and every 10 beats the green narrows, until the third strike
- **Engraver** (2nd floor, room 193): trace the nameplate without straying off the line
- **Lat pulldown** (fitness room): pull, then release, as the marker sweeps through the sweet spot. Each clean rep makes the next sweep quicker (and the sweet spot starts wide and closes in over the first 10), until your third miss; the score is your clean reps
- **Exercise ball** (fitness room): shift your weight and stay on it
- **Front desk** (Reception): send each visitor to the right office; you have to know the building
- **Printer**: 90 seconds to ease out as many jammed sheets as you can without tearing them: the harder you pull the quicker a sheet comes, so ride close to the red, watch for snags on the rollers, keep each sheet straight, and read whatever somebody printed if you've got the time
- **Washer and dryer** (fitness room): catch the load the machine is asking for, let the rest drop
- **Joe's Lego shelf** (2nd floor, office 146): the same falling bricks as Joe's brick battle, but on your own. Rows of grey bricks push up from the bottom, slowly at first and then faster and faster, so score as many points as you can before they reach the top. The points, T-spins and holding a brick are as in Joe's brick battle (see **Joe** below)
- **Elevator**: every ride, a coworker gets in and makes conversation
- **Haakon Grand Prix** (the arcade cabinet in the lunch room, by the TV): a top-down race, three laps against three
  coworkers on one of five tracks, or live against other players; see **Haakon Grand Prix** below
- **Haakon Brawl** (the blue arcade cabinet beside it): a fighting game on a stage you can be knocked off. Take on
  coworkers one after another in the gauntlet, or fight other players live; see **Haakon Brawl** below
- **Haakon Honk** (the green arcade cabinet by the lunch room's door): ride a Canada goose over a lake at night
  and knock coworkers off their gulls, crows and loons, on your own or live with other players; see **Haakon Honk** below
- **Haakon Pinball** (the pinball machine by the lunch room's door): pinball with a career on the table.
  Sink the ball in the WORK ORDER hole for a job and get it done in time, and you're promoted, from co-op
  student all the way to president; see **Haakon Pinball** below
- **Hockey** (the parking lot's rink): one on one against a coworker (at Christmas, from whoever's minding the gate; the rest of the year, from a small sign beside the gate), or live against other players at the sign-up booth; see Christmas below
- **Humbug Sweeper** (any office computer, from Christmas 2026 on): clear a field of snow, in one of three sizes, without digging up a humbug, against the clock, and never having to guess; see Christmas below
- **Winter games** (around the parking lot at Christmas, or from the small Christmas tree on the reception desk the rest of the year): chopping wood, toasting marshmallows, decorating the big spruce, building a snowman, working the hot chocolate stand and a snowball fight; see Christmas below
- **Forklift** (Kingston plant, in the warehouse): Forklift Rush. The truck at the dock
  calls for one kind of pallet at a time (fan, coil, damper or motor); drive the forks
  into it to pick it up, and into the trailer to load it (or into an empty rack bay to
  put a wrong one back). Space sets the pallet down right where you are, anywhere but on
  the truck, and it stays there until it's picked up again.
  90 seconds, as many pallets as you can. Left and right turn the wheels a notch at a
  time and they stay turned (Space straightens them); it steers from the back, so it only
  turns while it's moving. Bringing the wrong pallet costs 3 seconds, and running into
  Steve on the crosswalk costs 5
- **Grey unit in the paint booth** (Kingston plant, in the corner of sub-assembly): Even Coat.
  Hold A to spray the job's colour and steer the gun with the arrows; a thumbstick (on a
  phone's screen or a controller) aims it any way you push it, as fast as you push it, so
  a slow pass goes on thicker. One pass leaves a stripe; passes that overlap by about half
  leave an even coat. Stay in one spot and the paint runs. Nobody masked the portholes,
  latches or nameplate, so let go of the trigger over them. Dust drifts down from the booth fans: catch it with the spray before it
  lands. 45 seconds and one can of paint; press Enter (START) to call QC over early. QC
  starts from the coverage (out of 100) and takes off 3 for each run (30 at most), 4 for
  each part with paint on it and 2 for each bit of dust (10 at most), and shows you the
  sheet. Paint that's on too thick goes darker (cream, for white) before it runs.
  Afterwards the unit in the booth stays in the colour you painted it

## Haakon Grand Prix

The racing cabinet in the lunch room (two tiles tall, in the corner by the TV, with GP lit up on top
and a steering wheel). Press A on it: **RACE COWORKERS**, or with a game server, **LIVE RACE** too.

- **Racing coworkers:** pick a track (left and right, with your best time there under it), then a car,
  and you start at the back of a grid of four. The three coworkers are picked at random, each in a car
  picked at random, some a little quicker than others. They keep it close: one well ahead of you eases
  off a touch, and one well behind pushes a touch (`think` in `js/race.js`). Three laps. Once you're
  over the line the computer drives your car round while the rest finish, and the results come up over
  the race; Space (A) brings up RACE AGAIN, NEW TRACK OR CAR and LEAVE. Enter (START) pauses, with
  START AGAIN and LEAVE.
- **Driving:** A is the gas and B the brake, and reverse from a standstill. Left and right steer: on a
  phone it's the D-pad, not the thumbstick, and a controller's stick steers as far as you push it. The car only turns on
  the move, a little less at speed. The wide bends you can take flat out, but the tight ones you can't:
  go in too fast and the tyres can't hold it, and you slide wide onto the kerb, the grass or the
  barrier. Ease off or brake before them, or drift them. Kerbs (red and white, or yellow and black at the plant) are as good
  as the road; the grass (or the plant's yard) slows you right down. The barriers (tyres round the lake,
  hay bales in the fall, snowbanks in winter, square bales on the prairie, concrete at the plant) bounce
  you off, and catching one or another car off centre spins you a little. The heavier car comes off best
  in a bump, and the truck is heaviest by far. Going backwards round the track says WRONG WAY.
- **Drifting:** keep the gas down and turn as hard as you can at speed, and after a moment (about a
  quarter of a second) the back swings out. It works the same on a phone, a controller or a keyboard,
  with nothing to press but the gas and the way you're turning. To take a bend on grip instead, turn
  less hard (tapping left or right instead of holding it, or a controller's stick pushed part way) or
  ease off the gas. The car points
  further into the bend than it's going, up to about a third of a right angle, and gets round a little
  harder than the tyres could on grip (`DRIFT_GRIP`), keeping most of its speed, but it's still the tyres
  doing it: drift into a bend much too fast and you'll still slide wide. It lasts as long as you keep turning that way, and ends a
  moment after you stop (sooner if you steer the other way), or if you slow right down or run onto the
  grass. Hold one for two thirds of a second or more and you get a burst of speed out of the end of it,
  more the longer it was: blue sparks off your back wheels once you've earned it, orange once it's big.
  Smoke comes off the tyres and they leave marks on the track for the rest of the race.
- **The cars** (the Haakon fleet, each in your colour): the **Service van** (good at everything, and
  it grips), the **Pickup truck** (quickest off the line, and heavy), the **Sports car** (fast, and loose
  at the back), the **Hatchback** (small, and it turns on a dime) and the **Flatbed truck** (slow to get
  going but the fastest of all flat out, and nothing pushes it around), carrying an air handling unit
  out of the plant. Each has something to tell it by from across the track: the van an amber light bar
  and a ladder on its roof, the pickup its dark open bed and big tyres, the sports car its pointed nose,
  white stripes and a wing wider than it is, the hatchback its white roof, short and round, and the truck
  its length, with the unit's two fans on the back (`SHAPES` in `js/track.js`). The car screen rates each
  out of five for speed, acceleration, grip and weight, from `CARS` in `js/race.js`. With the computer
  driving, they're within about 5% of each other round a lap on every track, so the one to pick is the
  one that suits how you drive.
- **The tracks**, each with 12 to 18 corners: **Lakeshore** (summer: flowing round a lake, with an S-bend
  down each side and a dip toward the water at the top, past cabins and pines and a canoe or two),
  **Maple Hollow** (fall: twisting through the maples, with a barn and hay bales), **Snowbelt** (winter:
  slippery switchbacks with kinks in the straights, past a frozen pond, with the road packed snow, so
  drift the hairpins), **Canola Flats** (summer on the prairie: the fastest, with fast S-bends, a
  hairpin and a loop back through a patchwork of canola, wheat and pasture, past a grain elevator, grain
  bins and a farmhouse) and **Kingston Plant** (round the plant's yard: square corners you have to brake
  for, a box chicane and a hairpin, past the loading dock and stacks of air handling units and shipping
  containers). Each has a
  grandstand along a straight, gravel on the outside of its tight bends and a
  gantry over the start line whose lights count you down.
- **Up on the screen:** your place and lap at the top left, the race clock and your best lap at the
  top right, and a map of the track at the bottom right with everyone on it. Everyone else has their name
  over their car, and yours has an arrow over it at the start.
- **The leaderboards:** your fastest race on each track (all three laps, against coworkers) goes on its
  own board, **LAKESHORE GP**, **MAPLE HOLLOW GP**, **SNOWBELT GP**, **CANOLA FLATS GP** and **KINGSTON
  PLANT GP** (`racelake`, `racemaple`, `racesnow`, `raceprairie` and `raceplant`), lowest first, on the
  Hall of Fame's HAAKON GRAND PRIX page. Each race's time is sent as you
  finish, and the board that comes up when you leave the cabinet is the last track you raced. Live races
  don't go on them.
- **Live racing:** LIVE RACE opens the sign-up sheet (as hockey's booth does): every race with a spot
  left in its lobby, with its track and who's in it, and START A NEW RACE, which asks which track. Two to
  four players, with nobody the computer drives. In the lobby left and right pick your car, and whoever's
  been there longest picks the track with up and down (their name's under the map; it goes to the next
  one if they leave). Once at least two of you are there and you've all pressed start, the lights go on
  five seconds later, unless someone else turns up first (straight away with all four). Changing your car
  takes your start back, and a new track takes everyone's. Nobody can join a race that's on. It's the
  same race as against coworkers, run a little ahead of the server on your screen, as live hockey is, so
  your car does what you say straight away and anyone who did something different slides over to where
  they really are. Enter brings up a menu but doesn't pause. Leave partway (or drop out for too long)
  and your car is gone, down as OUT. Once everyone left in it is over the line (or 25 seconds after the
  first, `LATE`), the results come up, and ten seconds later it's back to the lobby with the same cars.
- **How it's made:** the race itself (the tracks, the cars and how they drive, bumps, laps and how
  coworkers drive) is `js/race.js`, with no drawing or keys in it, so the game server runs the same file
  for a live race (`server/tables/race.js`) and `server/test/race.test.js` plays it with no browser. A
  track is a list of points the middle of the road goes through (`pts`), or straights and bends
  (`path`); the road's 4.8 tiles wide and the barriers are `WALL` tiles from its middle, and the test
  checks no bend is tighter than that and no two parts of the road come closer than two `WALL`s (so
  there's always a barrier between them and no way across). `js/track.js` paints each track once, as you
  start a race on it, in the parking lot's pixels (using `LotArt.kit` from `js/lot.js`): the road, the
  kerbs, the barriers and the scenery, which it places by itself round the road. It paints the cars too, a
  picture for each of 48 ways round, lit from the top left whichever way they point. `RaceGame` and
  `LiveRace` in `js/game.js` are the screens, with `raceScreen` drawing the race for both. The song is
  `race` in `js/music.js`, and the engine note rising through the gears is `engineHum`.

## Haakon Brawl

The blue arcade cabinet beside the racing one in the lunch room's corner, with K.O.! lit up on top.
Press A on it: **FIGHT COWORKERS**, or with a game server, **LIVE FIGHT** too.

- **Fighting:** everyone fights as their own character on a stage you can be knocked off. A punch is
  their own arm (sleeve and all) shooting out from the shoulder, with a white swoosh through where it
  hits. Every hit adds to your damage, the percentage along the bottom of the screen, and the more damage you've taken the
  further the next hit sends you. Knocked right off the screen (off either side, off the top, or down
  past the bottom), you lose a life, and you're back a moment later dropping in from above with no
  damage, flashing while nothing can hit you. Anyone off the edge of the screen shows in a bubble at it.
- **The controls** (A and B and the way you're holding, on every platform): **left or right** walks,
  and held for a third of a second it breaks into a run, twice as fast, for as long as you hold it (let
  go or turn round and it's a walk again). To run straight away, tap it twice (the second within a
  quarter of a second). On a phone it's the D-pad, not the thumbstick, as for Haakon Grand Prix: the
  moves need a clean up, down, left or right. **A** jumps, and again
  once in the air; hold it to jump higher, tap it for a short hop. **Down + A** on a platform drops
  through it. Holding **down** while you fall falls faster. **B** attacks, and the way you're holding
  picks the move:
  - **On the ground:** B on its own is a quick jab; left or right + B a side punch (slower, and it
    sends people furthest sideways, so it's the one that finishes them off); up + B an uppercut, up
    over your head; down + B a low sweep that hits both sides. B while you're running is a lunge:
    you lean in and slide nearly two tiles along the ground, punching as you go (it finishes someone
    off at about 160% from the middle of the stage). A move on the ground stops at the edge of what
    you're standing on rather than sliding you off it.
  - **In the air:** a spin that hits all round you; a flying punch the way you're holding; an
    uppercut; and down + B a stomp, which drops you fast and knocks anyone under you down (or, if
    they're standing on something, up).
  - **Getting back:** the first uppercut in the air each time you leave the ground carries you up,
    so knocked off the stage you jump, then press up + B. Reach just under the stage's edge and you
    climb up over it. Being hit gives you your jump in the air back.
  - **Charged punches:** on the ground, press a direction and B together (a tenth of a second apart
    either way still counts) and keep holding B. You plant your feet and draw your arm back, with a
    glow building at your fist, and the side punch, uppercut or low sweep goes when you let go of B,
    harder the longer you held it: full after a second (the glow flickers white and you shake), when it
    does 40% more damage and sends them 22% harder. Holding it longer keeps it at full. Getting hit
    while you're charging loses it. A direction you were already holding when you pressed B (running
    at someone, say) is the ordinary punch, straight away, as is anything in the air, and B while
    you're running is always the lunge. The better
    coworkers charge one now and then, and wait for you with one as you run at them
    (`CHARGE`, `CHARGED`, `CHARGE_KB` and `LEEWAY` in `js/brawl.js`).
  On a keyboard, Space, E or J jumps and X, K or Shift attacks, with the arrows or WASD to move, and
  Enter (or Esc) brings up the menu. With 0% a side punch hardly moves you; it finishes someone off at
  about 140% from the middle of the stage, or about 80% at its edge (fully charged, about 100% and
  50%), and an uppercut sends them off the top at about 145% (fully charged, about 105%).
  `server/test/brawl.test.js` checks the more-damage-further part, and the charging.
- **The stages:** **The Roof** (the office's roof in summer, its wall going straight down off the screen,
  catwalks either side and the HAAKON sign up top), **The Plant** (a mezzanine in the Kingston
  warehouse, with pallet racks to climb, two each side) and **The Dock** (a cottage dock out on a lake,
  with a sun deck over it and a piling either side, out over the water). Every platform but the stage
  itself you can jump up through.
- **The gauntlet:** coworkers come at you one round at a time, each with one life, and you have three
  lives for the whole run (one back for every 5th round you clear, up to three). Your damage goes back
  to nothing each round. They get better every round, two come at once from the 6th round and three from
  the 11th, all of them as good as they get by the 16th, and from then on they hit harder every round,
  so there's no last round. The stage goes round the three in turn. Coworkers on the same side can't hit
  each other. Your score is how many coworkers you knock out before your last life goes: the **HAAKON
  BRAWL** board (`brawl`), on the Hall of Fame's SCREENS AND ARCADE page. Clear round 5 (all
  five coworkers who come at you one at a time) and you win the title belt for your Secret Lair, there
  and then. That was set by simulating whole runs with the computer playing you: about half of average
  players get that far, almost every good one, and hardly any beginners. Enter brings up KEEP
  FIGHTING, START AGAIN and LEAVE.
- **How coworkers fight:** every so often (more often the better they are) they make up their mind: go
  after whoever's nearest (tapping twice to run when they're a long way off, and lunging as they get
  close), jump after them (by way of a platform in between if they're higher up than one
  jump), drop down through a platform to them, and once they're close enough, hit them with whatever
  suits where they are, the side punch more often once they've taken a lot. Knocked off, they head back,
  jumping and then uppercutting up to the edge, and the better ones wait at the edge for you to come back.
  A beginner sometimes leaves it too late (`think` in `js/brawl.js`).
- **Live fights:** LIVE FIGHT opens the sign-up sheet (as the racing cabinet's does): every fight with a
  spot left in its lobby, with its stage and who's in it, and START A NEW FIGHT, which asks which stage.
  Two to four players, every one for themselves, with nobody the computer plays. In the lobby whoever's
  been there longest picks the stage with the arrows (their name's under it; it goes to the next one if
  they leave). Once at least two of you are there and you've all pressed start, the fight starts five
  seconds later, unless someone else turns up first (straight away with all four). A new stage takes
  everyone's start back. Nobody can join a fight that's on. Everyone has three lives, and the last one
  standing wins; after four minutes (the clock at the top) it's whoever has the most lives left, then the
  least damage. It's run a little ahead of the server on your screen, as live racing is, so your fighter
  does what you say straight away and anyone who did something different slides over to where they
  really are. Enter brings up a menu but doesn't pause. Leave partway (or drop out for too long) and
  you're out of it, down as LEFT. The results come up as soon as it's won, with everyone's knockouts,
  and eight seconds later it's back to the lobby. Live fights don't go on the board.
- **How it's made:** the fight itself (the stages, the moves, the hits and how coworkers fight) is
  `js/brawl.js`, with no drawing or keys in it, so the game server runs the same file for a live fight
  (`server/tables/brawl.js`) and `server/test/brawl.test.js` plays it with no browser. The moves are
  `MOVES` there: each one's damage, how hard it sends you at no damage and how much harder for every
  100% (`base` and `grow`), which way, where it hits and for how long. The stages are `STAGES`, and
  they're only added to the end of (a live fight goes by its stage's place in the list). `BrawlGame` and
  `LiveBrawl` in `js/game.js` are the screens, `brawlScreen` draws a fight for both, and `brawlStage`
  paints each stage once. The fighters are everyone's own characters from the side. A punching arm is
  lifted off their own picture and stretched out (`limbsOf` and `armPic`, as for snow angels), to
  where `brawlHands` says the hand is as the move goes on, and `BRAWL_SWOOSH` is each move's swoosh.
  The song is `brawl` in `js/music.js`.

## Haakon Honk

The green arcade cabinet by the lunch room's door, beside the pinball machine, with HONK lit up on top.
Press A on it: **PLAY SOLO**, or with a game server, **PLAY LIVE** too.

- **Flying:** you ride a Canada goose over a lake at night, as your own character, with a hockey stick
  held out in front like a lance. Space (A) flaps, every press, and held it keeps flapping, a little
  slower. The arrows steer: in the air they speed you up slowly, and a flap with a direction held
  gives you a push that way; on a ledge your goose runs, and turning round skids. Off one side of the
  lake you come back on at the other, and flying up into a ledge bounces you back down. X (B) honks,
  which does nothing but make everyone hear it.
- **Jousting:** coworkers on gulls, crows and loons come in on the ledges, a few at a time. Bump into
  one and whoever's higher knocks the other off their bird; level, you bounce apart. Knocked off, a
  coworker lands dazed on a ledge (or in the water, and that's them gone). Fly into them before they
  get up and you've caught them, for 250, then 500, 750 and 1,000 for each one in a row. Leave them and
  they whistle up a tougher bird and come back: a gull rider on a crow, a crow rider on a loon. Gulls
  are worth 500 and wander about, crows 750 and come after you, and loons 1,500, quick and keen to get
  above you.
- **The waves:** each wave has more coworkers, on tougher birds, and it's cleared once all of them are
  gone. Every third wave is a survival wave: get through it without losing a goose for 3,000. From the
  second wave a pike lies in wait under the water: fly low over it for a moment and it grabs your
  goose's feet, so flap (it says FLAP!) to get free before it pulls you under. Take more than 45
  seconds over a wave and the angry swan comes for you. It knocks anybody off, unless you meet it head
  on, facing it with your stick level with it, which drives it off for 1,000 (and it's back 25 seconds
  later if the wave's still going). There's no last wave.
- **Geese and points:** you have three geese, and another for every 20,000 points (five at most). Lose
  one (knocked off, in the water, to the pike or to the swan) and you're back on the island a moment
  later, safe until you move, or for two and a half seconds. Your points and geese are on the sign on
  the front of the island. On your own, your best goes on the **HAAKON HONK** board (`honk`), on the
  Hall of Fame's SCREENS AND ARCADE page. Enter brings up KEEP FLYING, START AGAIN and LEAVE.
- **Live:** PLAY LIVE opens the sign-up sheet (as the other cabinets' do): every game with a spot left
  in its lobby, and START A NEW GAME. Two to four players share the waves: the same coworkers come for
  all of you, each of you has three geese, and you can knock each other off too (750 for it). Once at
  least two of you are there and you've all pressed start, it starts five seconds later, unless someone
  else turns up first (straight away with all four). Nobody can join a game that's on. It goes on until
  everyone's out of geese, run a little ahead of the server on your screen as a live fight is. Enter
  brings up a menu but doesn't pause. Leave partway (or drop out for too long) and you're out of it.
  The results come up with everyone's points, and eight seconds later it's back to the lobby. Live
  games don't go on the board.
- **How it's made:** the game itself (the ledges, the flying, who knocks who off, the waves, the pike,
  the swan and how the coworkers fly) is `js/honk.js`, with no drawing or keys in it, so the game
  server runs the same file for a live game (`server/tables/honk.js`) and `server/test/honk.test.js`
  plays it with no browser. `HonkGame` and `LiveHonk` in `js/game.js` are the screens, and
  `honkScreen` draws the lake for both. The birds are painted with paths at double resolution
  (`hkBirdPic` and `hkWingPic`, in the colours in `HONK_BIRDS`), each rider is their own character
  sat on top, and the lake and its granite ledges are `hkLakePic`. The cabinet is `honkTop` and
  `honkBottom` in `js/art.js`, and the song is `honk` in `js/music.js`. It was tuned by
  simulation, not by hand: a computer player at its sharpest averages about 21,000 points and gets to
  wave 3 or 4, and a middling one about 4,600, on wave 1 or 2.

## Haakon Pinball

The pinball machine by the lunch room's door, with a fan lit up on its backglass. Press A on it and
**PLAY**. It's pinball with missions, like the old computer pinball tables, but the table and the missions
are all Haakon's own: it's drawn on a blueprint, the bumpers are fans, the drop targets are filters and the
missions are jobs that get you promoted.

- **The controls:** **left** (or B) and **right** (or A) work the flippers. Hold **down** to pull the
  plunger back, and let go to shoot the ball: a little way back drops it into the lanes at the top, and
  all the way sends it right round. A does it too while a ball's waiting on the plunger. **Up** shoves
  the table, to save a ball, but shove it three times close together and it's TILT: the flippers go dead,
  nothing scores and that ball's bonus is lost. On a keyboard that's the arrows (or A and D) with X and
  Space for the flippers too, and Enter (or Esc) brings up KEEP PLAYING, NEW GAME and LEAVE.
- **The screen:** the table down the left, and the backbox down the right: the score display (the ball
  you're on, the bonus and messages), the job you're on, what's left of it, its time and where on the
  table it's done, and the ladder of ranks. Lamps on the table show what to shoot for.
- **The table:**
  - **FAN** bumpers, three of them, with the **A-I-R** lanes over them. Roll through all three lanes for
    10,000 and the bonus goes up a times (up to six times). The flippers move which lanes are lit, so you
    can line up the ones you still need.
  - **FILTERS**, four drop targets across the middle. Knock them all down for 15,000, and they light the
    **BACKDRAFT** kickback in the left outlane again, which sends one ball back up instead of letting it
    drain (it's lit when the game starts). They stay down for six seconds, with the way to the fans open.
  - the **WORK ORDER** hole on the left, the **DUCT** ramp on the right (clear, so you see the ball go up
    it), the **DAMPER** spinner in the left orbit, and the **LOOP**: up one orbit, round the top and down
    the other.
  - the **WARRANTY**: for the first ten seconds of every ball, the first one that drains comes straight back.
  - a **skill shot**: plunge into any of the lanes for 25,000, or the flashing one for 75,000.
- **The career:** shoot the WORK ORDER hole for a job. The ball's held there for four seconds while the
  flippers flick through the jobs you haven't done yet, and you get the one showing when it lets go. Do
  what it says before its time runs out (a minute, then more for bigger jobs) and you're promoted, up ten
  ranks from **CO-OP STUDENT** to **PRESIDENT**, with 50,000 for the first job, 100,000 for the second and
  so on. The jobs: BALANCE THE FANS, CHANGE THE FILTERS, RUN THE DUCT, SET THE DAMPER (spin it),
  SUPPLY LOOP, AIR TEST (every lane) and SHIP IT (the duct, the loop and the work order, in that order).
  Every three jobs, each asks for more. Every third job you do is a **RUSH ORDER**: two more balls come
  out, all three under the WARRANTY for ten seconds, and the duct pays a jackpot, 100,000 and 2,500 more
  for every fan you hit. The second and fifth jobs light **OVERTIME** on the loop: shoot it for an extra
  ball.
- **The score:** three balls (and any OVERTIME), with the bonus counted up after each one. Your best is
  the **HAAKON PINBALL** board (`pinball`), on the Hall of Fame's SCREENS AND ARCADE page. A game
  you leave before the last ball's gone doesn't count.
- **How it's made:** the table and its rules are `js/pinball.js` (`PINBALL`), with no drawing or keys in
  it, so `server/test/pinball.test.js` plays it with no browser, and it could go on the game server one
  day. The ball moves in small steps, against walls, posts, fans and flippers that are all circles and
  lines with round ends, so it never slips through anything. At full speed that was ten steps every 60th
  of a second, and the ball dropped to the flippers in under a second, which was hard to follow, so it all
  runs at three quarters of that (`SPEED`): seven and eight steps in turn, each one the same as ever, so
  every shot goes just where it did, only slower. The timers (WARRANTY, the jobs and so on) still count
  real seconds. The flippers gather speed
  as they go up, and the ball comes off one with however fast its face was moving where the ball touched
  it, so the tip throws hardest. Up the duct, the ball follows a curve instead. `PinballGame` in
  `js/game.js` reads the keys and draws it all in the screen's real pixels, each thing painted once a
  pixel at a time (`pinPaint`): the table, each flipper at 49 angles, the fans as they turn and every lamp
  lit and not. The song is `pinball` in `js/music.js`.

## Morale Madness

The office's card game. You each start with 20 Morale and try to get the other player's down to 0, with
a deck of 20 coworkers and office things. **How to play** is in the menu B opens during a game. Each
card is one line of `js/cardlist.js`, its rules are in `js/cards.js`, and its picture is in `js/cardart.js`.

- **Starting:** who goes first comes up big in the middle as the game begins (YOU START, or KIKI STARTS),
  over the cards you can swap. Then each turn says whose it is, smaller (`banner`, `drawBanner`).
- **Close-ups:** leave the cursor on a card or a worker for a moment and it comes up big on the other half of
  the table, with its special words explained, then goes again after 3 seconds (`CLOSE_FOR`), so it isn't
  always in the way. Move onto something, by key or mouse, and it comes up again. One of the last moves
  down the left shows straight away, for the same 3 seconds.
- **With the mouse:** point at a card, a worker, END TURN or one of the last moves down the left and the
  cursor goes there, with the close-up coming up as it does with the keys. With the pointer over nothing
  that has one, no close-up shows. Click to play a card, start an attack or pick who it's aimed at; while
  aiming, a click on anything you can't aim at puts it back. A click while a card's being played hurries
  it along, and the right button is B (the menu, or putting an aim back).
- **By touch:** tap a card, a worker or one of the last moves to pick it: the cursor goes there and
  the close-up comes up. Tap it again to do it, as A would. Then tap who it's aimed at, which takes
  just the one tap. A tap on anything you can't aim at puts the aim back. END TURN takes one tap
  too: there's nothing on it to look at first. A tap on an empty part of the table puts the
  close-up away. A tap on whatever the cursor's on already does it straight away, however it got
  there: by a tap, by the keys, or by itself at the start of your turn. The swap at the start and the
  menu B opens work the same way: a tap picks, and a tap on what's picked does it. The swap's KEEP
  THESE button (SWAP 2 and so on, once you've marked some) takes just one tap. While a card's being played a tap hurries it along. On a touch screen, HOW TO PLAY has a
  line about tapping at the end (`CARD_TAPS`).

- **Your cards:** everybody starts with the same 20. Open **MY CARDS** in the Start menu to see them.
  The first time, it explains the game, and from then on coworkers offer you a game when you talk to
  them. Until you've opened it you're told about the game once as you come in (`cardNewsTell`), once per
  name in each browser, and coworkers don't ask you anything new.
- **Winning more:** talk to a coworker and pick MORALE MADNESS. It says how good they are and what
  they're playing for. Beat them and their card is yours. Some are holding something rarer as well, which
  you'll see played against you, and it's yours if you beat them again (`heldBy` in `js/cardlist.js`).
  You can't lose a card. To give one out some other way, call `cardEarned(id)`.
- **Your deck:** any 20 of your cards, one of each and at most one legendary, and once you've earned it, one
  version of your own card as well. In MY CARDS the D-pad moves
  round the page (hold a direction and it keeps going, though going up to the tabs takes a press of its
  own) and Up reaches the tabs, and A puts a card in or takes it out. While your deck isn't full, the
  MY DECK page has a FILL button after DECKS, which tops it up with the best of what you have. Go
  with a deck that isn't full and you're asked whether to finish it yourself or fill it. With the mouse,
  point at a card to see it big, click it (or FILL) to put it in or take it out, click a tab for its page,
  and scroll the page with the wheel. On a phone, tap a tab for its page, tap a card to see it big and
  tap the one showing big to put it in or take it out, and drag the page up or down to scroll. Along the bottom is the coffee curve: what your deck costs. A card
  you win never goes in your deck by itself: it's only there once you put it there. Until you build a
  deck yourself, you play the best one the cards you had could make, and winning a card keeps that one
  as yours (`deckSettle`).
- **Five decks:** you can keep up to 5 decks and switch between them between games. The first thing on the
  MY DECK page is the DECKS button, and with the cursor on it the name of the deck you're playing shows big
  on the left. Press A on it (or click it, or tap it twice) for the list of all five, with how many cards
  each has and which is IN USE: pick one to play it, or RENAME at the bottom to name the one you're playing
  (up to 12 letters, typed into the bar along the top, as saying something is; an empty name puts it back
  to Deck 1 and so on). The deck you're playing is the one MY DECK shows and the other pages put cards in,
  so to change another deck, switch to it first. A deck you switch away from keeps whatever's in it, even
  half built. An empty deck asks whether to start from nothing or as a copy of the one you were playing.
  The one you're playing is always a full 20: going with it half built asks you to finish it or have it
  filled, as above, even if you've only just switched to it. Coworkers and other players always get the
  one you picked here: there's no switching anywhere else.
- **Classes:** where people really work, which is also how their cards tend to play. Plant is everybody
  at a plant, whatever their job (big and tough). Sales is sales (fast, and straight at the other player).
  Office is the front office, accounting, purchasing and IT (clever). Engineering is designers, programmers
  and R&D (keeps everything running). Team-up cards reward sticking to one or two, and things that belong
  to everyone, like Pizza Friday, go in any deck.
- **The cards:** everyone who works in the game has one, plus the things they're known for, 159 in all, and 6
  versions of your own card. 7 of the 159 are legendaries, which keep moving and land in their own way (`LANDS` in `CardsGame`).
  A card that asks you to pick can be kept to one department, as Jack's is: he makes another Office worker a
  Gatekeeper (`dept` on the pick in `js/cardlist.js`). Giving a worker Keen lets it attack this turn even if it
  already has, so Max and Gran Fondo can give a worker a second go.
- **Where to find them:** most people are at their desks in Richmond. Plant people are at the Kingston plant
  (see "Eugene's phone and the Kingston plant"). Ali, Garrett, Jill and Ryan are only ever in the visitor office
  (182), where people take turns of about 45 seconds. In MY CARDS a card you haven't won is face down, and
  picking it says who to beat for it and where.
- **Rewards:** winning cards earns you these, out of the 135 you can win (`CARD_PRIZES`). A quarter, 34, gives
  your cards sparkling gold backs, for you and whoever you play (`goldOf`, `sparkle`). Half, 68, gives you the card
  crown. Three quarters, 102, gives you the card storm, a flair of five cards going round you that other players
  see too (`deckOrbit`). All 135 gives you your own card. MY CARDS and each new card say how far off the next one is.
  They're special items (see "Special items"), so adding cards later moves where they come but doesn't take any away.
- **Your own card:** it has your name on it and your character in it, as you look now, big head things and all
  (`faceOf`, `ownFrames`), and other players see it that way too. Your picture is made from your look's pixels
  (`Art.lookPixels`), not read back off a canvas, because Brave, and Firefox with fingerprinting protection, add
  noise to what a page reads back. There are six versions, cards like any other
  in `js/cardlist.js` (`own`, `style`): pick one under YOU in MY CARDS, and pick another whenever you like. Which you
  play is just which is in your deck, so it's kept with your deck. It isn't a legendary: it's a rarity of its own
  (`Y` in `js/cardlist.js`), so it goes in a deck with a legendary, and picking another version takes the place of
  the one in your deck. Because the two can go together, each version is only about as strong as a good rare. Its
  numbers were tuned with the computer players (as for the legendaries: the same 19 cards with only one changed, at
  levels 3 and 4), to win about as often as Reorg or The Big Order do, and less than any legendary. It looks like no
  other card: purple, with a star at the bottom and a row of light bulbs round the big card that chase each other
  (`starShine` in `js/cardart.js`). Playing it is a show of its own (`starAnim` in `CardsGame`): the lights go down
  and it comes up face down to a drumroll, a spotlight clunks on, it turns over to a fanfare with confetti from both
  corners while a sign drops in with your name going up in lights, it takes a bow to applause, and it steps down
  onto the table in a pink flash (`landStar`, with a bit more for each version in `LANDS`). Nobody can win it, and coworkers and decks built for you never use it. Everywhere the
  game draws a card it goes through a face id (`faceOf`), because two players can have the same version. Adding a
  version is a line in `js/cardlist.js` and a room in `OWN_ROOMS` in `js/cardart.js`.
- **Leaderboards:** the Hall of Fame has CARDS COLLECTED and MORALE MADNESS WINS, under Board and Card Games.
  CARDS COLLECTED counts the cards you've won, out of the same total MY CARDS shows, and not the 20 everyone starts
  with. A win counts when you beat another player, including when they resign or run out of time. It doesn't
  count if they just leave the game, and games against coworkers don't count.
- **Against a player:** see **Playing together**. Your deck goes with you. The server checks that it's
  legal, not that you own the cards, the same honour system as scores and items.
- **Saved:** your cards go in the database with your special items, at `items/<world>/<name>/c_<id>`, so
  there's nothing to set up (see "Special items"), and in the browser. Your decks go with your name too,
  so the ones you built last, on any device, are the ones you have everywhere (see "Saved decks").
- **Leaderboards:** cards collected, and wins against other players.

## Cody's casino

From the hallway Cody's cubicle (142, upstairs) looks like any other, but it's bigger on
the inside: step through the gap in its partition and it opens out into a casino about
three cubicles across, with nothing but black around it. Walk back out through the
doorway and you're in the office again, right where you went in. Cody deals at the
blackjack table and Zin at the poker table, and the lounge tune from the poker game
plays the whole time you're in there. Everything is played for spring rolls, and you
start each game with 200:

- **Blackjack table**: Spring Roll Blackjack against the house. Blackjack pays 3 to 2,
  the dealer stands on all 17s, and you break the bank at 1000
- **Poker table**: Spring Roll Hold'em, no-limit Texas Hold'em. PLAY SOLO is against
  Cody and Dmitriy (the same game as on Zin's computer). PLAY LIVE (only when there's a
  game server) lists the live tables with a seat free and who's at each, so you can pull up
  a chair at one or start a new table (with none going, you go straight to a new one).
  There can be any number of tables at once, up to four at each: you get
  200 spring rolls, the blinds stay at 2/4, and if a hand is going you're dealt in from
  the next one. On your own you wait for somebody to join. You have 30 seconds to act
  (run out twice in a row and you lose your seat), and running out of rolls gets you up
  from the table; sit back down for another 200. START types a line to everyone at the
  table (see **Chat at a live game**). The live table has its own leaderboard
  (see **Leaderboards**), which comes up when you get up from the table
- **Slot machines**: Spring Roll Slots. Left and right pick your bet (5, 10, 25, 50 or
  100) and A pulls the lever; the reels stop by themselves one after another, or press
  A to stop the next one. Three of a kind on the line pays 100 times your bet for
  sevens, 40 for bars, 20 for bells, 12 for spring rolls, 10 for cherries and 5 for
  lemons; any two cherries pay 4 times, and a cherry on the left reel gives you your
  bet back. Clean out the machine at 1000

The two card games are the same games as on the computers, only laid out on a table
instead of a computer screen, and they share the computers' leaderboards. The casino
is its own map (the end of `tools/build_maps.py`), the same size as the second floor
and lined up with it, so walking in keeps you in the same spot.

## Your Secret Lair

The empty room below the ground floor's washroom, by the elevator, is bigger on the inside,
like Cody's cubicle: step through its door and it opens out into your Secret Lair, a room
twelve tiles by nine with nothing but black around it. Walk back out of its doorway and
you're in the office again. Everybody has their own, and nobody else is ever in yours: other
players who walk in are in theirs, so you don't see them in there and they don't see you
(they show as being in "Their Secret Lair" in WHO'S HERE). They can look round it, though,
with OTHER LAIRS (see **Other people's lairs**, below). Nothing in the game tells you it's
there: you find it by going in. The first time you step in, it tells you what it's for, along
with any furniture you've already earned for it.

**Decorating.** In your lair the Start menu has **DECORATE**. The whole room comes into view
with a cursor on it, and along the top is what's under the cursor:

- The arrows move the cursor (hold one to keep going).
- A on an empty tile opens the **catalogue**: first the floor and the lights, each showing what
  it's set to now with an arrow at the end, since each opens a list of its own, then (below a line)
  everything there is for a lair, what you have first. Pick one of yours and you're carrying it. The ones you don't have
  yet are greyed out, with what earns each one. Everything you have can go in as many times as
  you like.
- **The floor** is carpet, wood, dark wood, parquet, tiles, a checkerboard, stone, concrete or
  the casino's carpet (which gives you the casino's walls too). Picking it from the catalogue or
  the menu lists them all, and each one is laid in the room as you go past it: A keeps it, and B
  goes back to the one you had.
- A on a piece picks it up (what's standing on a rug before the rug). Carrying something, A puts
  it down if it fits, and B puts it away (it's still in the catalogue). If it won't go there, the
  top of the screen says why: it's in the way of something, it would block the doorway, you're
  standing there, or it would shut you in.
- **Rugs** lie on the floor: you walk over them, furniture goes on top of them, and they can go
  over the doorway. The only thing a rug can't go on is another rug. To put something on a rug,
  carry it over and put it down.
- Carrying something, START turns it (so does the scroll wheel). A chair faces any of the four
  ways, and the desk, the table and the red and plaid rugs run either way. Everything else is only
  drawn facing you, so it only goes one way, and the top of the screen says so.
- **The lights** are on or low. With them low, the room's dark except where the lamps light it.
  Picking them from the catalogue lists the two, shown in the room as you go past each one, the
  same as the floors, and the catalogue's picture of them is your floor with two lamps on it.
- START with nothing in your hand has **ADD SOMETHING** (the catalogue), **FLOOR**, **LIGHTS**
  and **DONE**. There, A on LIGHTS switches them straight over.
- B with nothing in your hand is done, and it's saved.
- With the mouse, the cursor goes where you point, a click is A and the right button is B.

**Other people's lairs.** In a lair the Start menu also has **OTHER LAIRS**: everybody else
who's decorated theirs (put furniture in it, or picked a floor or the lights of their own), A to Z.
The one you're on is shown in a picture on the right, half as big as in the game, with its lamps
lit, and under it how many pieces of furniture are in it, its floor and lights, and when it was
last changed. Up and down go through them (or point with the mouse, and the wheel scrolls),
A goes in, and B goes back. Going in puts you in their doorway, with their name across the top of
the screen for as long as you're in there. You can walk round it, switch their lamps off and on
and press A at their keepsakes, and their computer has its desktop, but the Start menu has **BACK
TO YOURS** where DECORATE was, so their lair is never changed. OTHER LAIRS is there too, starting
on whoever's you're in. Walk out of their doorway and you're in the office, and yours is there the
next time you go in. Nobody's told you've been round, and you still don't see each other: you're
looking round their lair as they left it, not in it with them. Anything that's been taken away from
somebody on the Data tab is left out of theirs, the same as it is for them.

**Lamps** light up a pool of the floor round them and their shades glow (a lava lamp's light is
orange, and swells and fades). Walking round, A at a lamp switches it off, and again on. That's
only until you leave: they're all on each time you come in.

**The furniture.** Everybody has a desk, a computer (with its desktop, like the office's), a
chair, a plant, a bookshelf, a table, a cardboard box, three rugs (a red one with a gold border
and a fringe, a red and black flannel plaid and a round braided blue one) and three lamps (a
floor lamp, a table lamp and a lava lamp, the last two on little side tables). Everything else is
a keepsake you earn in a game: not the game's own machine but something that stands for it, to
show off. They don't play anything. Press A at one and it says something about itself (the
service bell dings, and the big red button buzzes).

| Keepsake | From | How you get it |
| --- | --- | --- |
| Giant coffee mug | Coffee machine | Catch 75 drops of coffee |
| Ping pong paddle | Pong | Beat the TV at Pong |
| Toy snake | Snake | Score 20 at Snake |
| Boxing gloves | Punching bag | Punch the bag for 350 points |
| Running shoes | Treadmill | Run 300 m on the treadmill |
| Kettlebell | Squat rack | Squat 175 lb |
| Dumbbells | Lat pulldown | Do 10 clean lat pulldowns |
| Yoga mat | Exercise ball | Stay on the exercise ball for 30 seconds |
| Laundry basket | Laundry | Sort 8 things in the laundry |
| Paper tower | Photocopier | Stack 15 copies at the photocopier |
| Giant paper clip | Printer | Unjam 6 sheets from the printer |
| Desk hoop | Recycling bin | Get 3 of your 10 throws in the recycling bin |
| Lunch box | Fridge | Find the right lunch 4 times |
| Gumball machine | Candy table | Sneak 15 candies off the candy table |
| Big red button | Control panel | Get 8 rounds on a control panel |
| Service bell | Front desk | Send 6 visitors the right way at the front desk |
| First aid kit | CPR dummy | Score 50 on the CPR dummy |
| Nameplate | Engraving machine | Engrave a nameplate 70% on the line |
| Gold trophy | Nathan's trophies | Grab 12 of Nathan's trophies |
| Golf bag | Wade's putting green | Go round Wade's green in 30 strokes or fewer |
| Chess king | Chess | Checkmate a coworker at chess |
| Stack of checkers | Checkers | Beat a coworker at checkers |
| Lucky seven | Slot machines | Win 200 spring rolls at the slots (400 or more) |
| Giant ace | Blackjack | Win 200 spring rolls off Cody at blackjack (400 or more) |
| Poker chips | Hold'em | Win every spring roll at a game of Hold'em (600) |
| Racing helmet | Haakon Grand Prix | Win a race |
| Title belt | Haakon Brawl | Clear round 5 of the gauntlet (5 knockouts in one run) |
| Giant Lego brick | Joe's Lego shelf | Clear 8 rows |
| Cable reel | Server room cables | Patch 5 panels tidying the cables |
| Desk fan | Fan balancing | Balance 3 branches on the fan |
| Block of ice | Cooling coil | Watch the cooling coil for 45 seconds |
| Duct tape | Dampers | Solve 3 duct layouts at the dampers |
| Air filter, in a gold frame | Filter change | Fit 20 filters |

The targets were picked from the real leaderboards in November 2026: about what half the
players had already done. What you did before there was a lair counts too: as you come in, your
best on each game's board (and in this browser) gives you whatever it's already earned. Until
you've found your lair (in that browser, or you have one saved from another), earning a piece is
quiet, so nothing gives the lair away: it's just there in the catalogue, and the message as you
first step in shows you what you've got. After that, a piece's message comes up once you're back
walking round, with a picture of it.

**How it works.** It's "your Secret Lair" in `js/game.js`. The lair is a map of its own (the
end of `tools/build_maps.py`), the same size as the ground floor and lined up with it like the
casino, with bare walls and floor. The game lays your floor and furniture over it
(`lairBuild`) and paints that part of the map again (`Art.renderFloorPart` in `js/art.js`).
The pieces are `LAIR_PIECES`: each one's letters on the map, what earns it, what it says, and
the other ways it can turn (`turns`). A chair turned is a tile of its own, with its own picture
(`<`, `"` and `>`, and `chairLeft`, `chairUp` and `chairRight` in `OBJ32` in `js/art.js`). The
keepsakes are pictures in `DECOR32` in `js/art.js`, each a tile of its own on the lair's map, a
character from U+0100 on (`Art.DECOR_CH`): only the lair's map has them, and a saved lair goes by
the piece's id, so they can be given out in any order. A rug (`rug`) isn't
a tile: the map has a list of them (`rugs`) that `renderFloorPart` lays on the floor before
anything standing there (`RUGS32` and `rug32` in `js/art.js`), so it never gets in the way. The
lamps (`floorLamp`, `tableLamp` and `lavaLamp` in `OBJ32`, on the map as `(`, `)` and `|`) are
lit by `lairLight`, which also puts the lights down (each lamp's light is `lampGlow`, which the
catalogue's picture of the lights uses too). The floors only for lairs are `W` (dark
wood), `H` (parquet) and `X` (the checkerboard) in `floor32`. Games report results
through `questNote`, `boardNote` and `questBoard` as before, and `lairNote` checks them
against the pieces. A piece you've earned is a special item named `f_` and its id, like
`f_mug` (see "Special items"), so you can give it to somebody or take it away on the Data
tab. One that's taken away comes out of their lair the next time they come in.

OTHER LAIRS is `LairList`, which `lairsAll` fills. That reads everybody's lair at once, as
`lairs/live` (so the database's rules have to let that whole part be read: see "Leaderboards"),
and reads each one as yours is read (`lairRead`), so one that's been tampered with only ever has
real pieces in places they fit. A lair is kept under its owner's key, which has lost their capitals
and spaces, so the names come from `playtime/live`, which has everybody's. A key nobody has played
under gets a name made from it (`maya_j_` is "Maya J"). As the list gets to each one,
`lairItems` asks for that player's special items, to leave out anything that's been taken
away. Going in is `lairGo`: while you're in someone else's, `lairVisit` says whose it is,
`lairBuild` lays theirs out instead of yours (`lairShown`), and yours stays in `lair` the whole
time, so nothing of theirs is ever kept as yours. Coming in or going out of the doorway
(`lairDoor`) puts yours back. The banner saying whose it is stays up by being given a `stay`
(`showBanner` in `js/game.js`). The doorway also switches the lamps all back on, yours too.

What's in your lair is kept as a line of text, the floor (with `,low` if the lights are down) and
then each piece with where its top left corner is from the room's, and which way it's turned if
it isn't the first way, like `wood,low;mug:9,1;redrug:3,3;chair:4,4,2`. It's kept in the browser
and under your name in the database, as `lairs/live/<name>` with `r` (the text) and `at`
(when it was changed). The newer one wins, the same as for decks, so your lair is the same on
every phone and computer. Until the database's rules have the `lairs` part (see
"Leaderboards"), each browser keeps its own. A lair that comes in from somewhere else is
checked piece by piece, and anything that isn't a piece or doesn't fit where it says is left
out.

To add a piece, put it in `LAIR_PIECES` with an id of 10 letters at most (the database's item
names stop at 16, with `f_` in front and `Told` after). A keepsake for a game gets a picture at
the end of `DECOR32`, 32 x 32 in the office's style (a 2-pixel outline, the light from the top
left), and `rows: decor('itsid')`. Give a piece `turns` if its picture works the other way round
too, or if you draw it facing the other ways. Only ever add a turn to the end of a piece's
`turns`, since saved lairs say which way a piece is turned by its place in that list.

## Eugene's phone and the Kingston plant

The phone on Eugene's desk (office 163) never stops ringing: you can hear it from
his office (and faintly from the hallway outside), and the handset rattles on the
cradle. The music stops while you're in his office, so all you hear is the phone.
Answer it and someone from the plant reads you a list of everything going
wrong, until it all gets too much and you black out.

You wake up in the **Kingston plant**. The plant floor takes up the north half,
with sheet metal, wall panels, bases and fans, sub-assembly, the assembly line,
electrical, the test bay, finishing, the warehouse, and shipping along the east
wall at the loading dock, where five finished air handling units of different designs
wait for the truck (one shrink-wrapped on a skid, one stacked, one rooftop unit and so on),
and the paint booth, walled off in the corner of sub-assembly, with a grey unit waiting
to be painted. The front offices run along the south either side of a
corridor (the plant manager, HR, purchasing, the production office, engineering,
IT, health and safety, and the training room), with two halls up onto the floor
and reception in the south-east corner by the entrance. Everyone who works there is
in their own area to talk to. The fans, coils, dampers, filters, test bench
controls and parts on the floor are the same mini-games as in the office.

To go back, open the Start menu (Esc or START) and pick **Leave plant**. You pass
out, and wake up beside Eugene's phone with the office just as you left it. The
phone is ringing again, so you can go back any time.

What the caller says is `CALL` (and the shouting at the end is `PANIC`) in
`js/game.js`. The people at the plant, their looks and their lines are `PLANT_CREW` in
`js/people.js`; which area each one works in, and the plant's layout, are in the
Kingston plant section at the end of `tools/build_maps.py`. Alex and Courtney also
take turns in the Richmond visitor office, looking the same as they do at the plant.

## Leaderboards

When you finish a game that has a score, you see the top ten of everyone who has
played it on the website, under the name they typed at the start, with your own row
picked out (and added underneath if you didn't make the top ten). Each name has one
row per game, holding its best score, so the same name on a phone and a computer is
one person. Richard's duel, Wade's match and Kiki's jar are win-or-lose, so
they have no board. Pong's board counts how many times each name has beaten the TV:
each win adds one and shows the board, and a loss leaves it alone. Chess's and checkers'
boards (on the Hall of Fame's Board Games page) count the same way: each checkmate you give, or
each game of checkers you win by taking everything or leaving them no move, against a coworker
or another player, adds one. Winning because someone resigned, left or ran out of time doesn't.

CPR, the lat pulldown, Dmitriy's carrots, Patrick's dance-off, the costume contest and Nik's wok
used to have a most you could score (30 perfect compressions, 20 clean reps, 100%, 30 from the
judges, or as many dishes as can be cooked in a minute), so the best players all tied on it. Now
the first five go on, getting harder, until you've made too many mistakes, and the wok counts
every piece of food you plate, so a better player can always get further. Since the old scores
don't compare, those six moved to new boards on 10 November 2026 and started again: `cprpts`,
`pullreps`, `carrotpts`, `dancepts`, `costumepts` and `wokpieces`. The old rows are still in the
database under `cpr`, `pulldown`, `carrotpct`, `dance`, `costume` and `wokdishes`, which nothing
shows any more, and they can be deleted on the Data tab.

The air handling fan and Mummy Wrap had the same trouble (3 branches; and the paper tore if you
went faster than 6 wraps a second, so nobody could beat about 10.8s). The fan's branches now keep
coming, and the paper loosens as you keep a run going, so your own hands set the pace. They kept
their boards, `fan` and `mummy`: the fan's first three branches are just as they were, and an old
Mummy Wrap time is still a real time, it's only easier to beat now.

The filter change sped up with every bank for as long as you lasted, so the best players all ran
out of hands at the same place (two tied at 36, all of the 9th bank). Since 13 November 2026 it
stops speeding up after the 9th bank, so a quicker player can keep going. It kept its board,
`filter`: the first nine banks are just as they were.

The coffee machine poured 150 drops and stopped, so the best you could do was 150 (the top was
144). Since 13 November 2026 it keeps pouring at the 150th drop's pace until 100 have gone on the
counter. It kept its board, `coffee`: the first 150 drops pour just as they did, so anyone who
spills fewer than 100 of them scores at least what they did before.

Joe's brick battle and his Lego shelf counted lines, so four at once was worth no more than four
on their own. Since 2 December 2026 they score points (see **Joe**), and you can hold a brick. The
old scores don't compare, so they moved to new boards and started again: `brickpts` (Joe's brick
battle) and `legopts` (Lego Building). The old rows are still in the database under `legolines` and
`legosolo`, which nothing shows any more, and they can be deleted on the Data tab. Linda's list and the
lair's giant Lego brick still go by lines at the shelf.
The database takes scores up to 10,000,000 so that neither has a top (it was 1,000,000, and a very
quick player could have got near it).

The live poker table's board (**Live Hold'em**) is a running tally rather than a best
score. Every hand you're dealt into counts: if you end it with more spring rolls than you
were dealt in with, the difference goes on your total won, and if you end it with fewer
(getting up partway through a hand loses what you'd put in), it goes on your total lost.
The board shows each name's total won, total lost and the difference between them, and
it's in order of that difference, so 1st is whoever is furthest ahead overall, not
whoever has won the most. It comes up when you get up from the table (once you've played
a hand), and the Hall of Fame has a page of its own for it as well as listing it with
the other casino games.

### The Hall of Fame

The tall gold-framed board on the left wall of **Reception** (opposite the candy table)
shows every leaderboard at once. Left and right flip between its pages:

- **Champions**: the race for Office Champion. Every board's top ten earn points
  (10 for 1st, down to 1 for 10th), and holding 1st on a board is a crown. It shows 8 names
  at a time: up and down scroll through the rest, and your own row stays in view just below
  the list if it's scrolled out of sight. Underneath
  you see your place, how many points it takes to pass the person above you, and how
  many crowns, top tens and games you have. Whoever is on top, the Office Champion,
  gets a sparkling crown and a star trail: wherever they walk, a short trail of twinkling
  gold stars is left on the ground behind them, fading away in half a second (other players
  see both). They start wearing both the moment they get to number 1, with a message to say
  so. The crown is one of their head things in the character editor from then on and the trail
  is under FLAIR, so they can change either for anything else and back again, and the game
  remembers what they chose, on any device, for as long as they stay on top. What they picked
  last stays saved underneath. Losing the title takes both away, out of the editor too, and
  the next time they get there they start in both again. They're also special items (see
  "Special items"), so a name whose number for one is 1 can pick it in the editor at any
  time, champion or not, and keeps it for good.
- **Latest scores**: the newest scores on any board, who set them and where they rank now.
- **Quests**: everyone who has set Linda free and everyone who has been Employee of the
  Month, side by side, with how many times each name has done it (up and down scroll
  when the lists get long). If you're first at one, your row has a crown. Each time you finish one, that quest's leaderboard comes up
  once you're back walking around, with your count one higher. Each quest's board earns
  Office Champion points and a crown like any game's (so doing one can make you Office
  Champion), and they earn something to wear as well: see **Linda's list** and
  **Employee of the Month**.
- **Most played**: everyone who plays, from most played to least (up and down scroll). It only
  shows each name's place, never how long they've played. Whoever is first has the crown, and it's one
  of the crowns on the Champions page like any board's, but time played earns no points and isn't in the
  latest scores. They get **bunny slippers** too, under SHOES in the character editor: pink and
  fluffy, with ears that flop as they walk. Those work just like the Office Champion's crown: they start
  wearing them, with a message to say so, the next time they come in or look at the Hall of Fame,
  they can change them for other shoes and back, and they lose them when somebody passes them.
  The order comes from play time (see "Play time").
- **Live Hold'em**: the live poker table's top ten, with each name's spring rolls won,
  spring rolls lost and the difference, in order of the difference. Underneath you see
  your place and your own totals. (Live Hold'em is on the Cody's Casino page too, like the
  other games.)
- **One page per area** (Office, Fitness Room, Screens and Arcade, Cody's Casino, Boardroom and 2nd
  Floor, Coworkers and Dogs, Board and Card Games, Haakon Grand Prix, Kingston Plant, Halloween and Christmas):
  each game's champion and their score, or "up for grabs" if nobody has played it.
  Up and down pick a game, which shows what it takes to climb: the score to beat for the
  next place up, or how far ahead you are if you hold the crown. A opens that game's
  full top ten.

The pages are `FAME_GROUPS` in `js/game.js`; a board you add to `BOARDS` without putting
it in a group shows up on an "Other" page. A holiday's games stay out of the Hall of Fame
altogether (their page, Champion points and Latest scores) until the day that holiday first
starts (`SEASON_FROM`: Halloween on Oct 1 2026, Christmas on Nov 27 2026), even if scores
were put in earlier, and from then on they stay for good. Forcing the holiday on in a link
(`&christmas=1`) shows them early, on that screen only. When you finish a game and you're 1st on its
leaderboard, it tells you you hold the crown.

### Since you last came in

As you come in, after anything else you're being told, a screen lists the boards where somebody
has gone past you since last time. For example: **COFFEE MACHINE 1st ▶ 2nd**, then "Cody took the
crown, 2h ago" underneath. It shows up to six boards, with lost crowns first, then your best places, and
says how many more there are. If nobody has gone past you, it doesn't come up at all.

It only covers boards where you were in the top ten, the ones that earn Office Champion points.
Live Hold'em is left out, since your own losses there move you down it. The game uses the boards
it already fetches as you come in to see whether you're Office Champion (`crownCheck`), so this
costs no extra trips to the database.

How it knows: for each of those boards, the browser keeps who was ahead of you, as of when you
last came in, or when that game's leaderboard last came up after you played it
(`away.<name>` in its storage, or `test.away.<name>` from a test address). Anybody ahead of you
now who wasn't then has gone past you. The list is kept when the screen comes up, so it's never
news twice. It's per browser, so after playing on your phone, your computer may show you
something you've already seen there. It only starts working from each name's second visit in a
browser, because the first visit has nothing to compare against. The code is "since you last
came in" in `js/game.js` (`awaySeen`, `AwayNews`).

Only the name and the score are sent. If the leaderboard can't be reached the game
says so and carries on, and best scores are still kept in the browser as before.

Scores are only sent from the hosted copy (haakonlife.com). Opening `index.html` straight from the folder still shows the boards, but your score isn't
added, so testing locally never posts anything. The same goes for an address on haakonlife.com
with anything after a `#` (all the testing shortcuts: see **Shortcuts**): it acts like a copy
on your own computer, so it posts no scores, saves no characters or items for real, and is in
the `test` world, where you won't see anybody on the live site.

The scores live in a free Firebase Realtime Database. To set one up:

1. Go to console.firebase.google.com, sign in with a Google account and create a
   project (any name; Analytics can stay off).
2. Build → Realtime Database → Create Database, pick a location, start in locked mode.
3. On the Rules tab, replace what's there with the rules below and press Publish.
4. Copy the database's web address from the top of the Data tab (it looks like
   `https://something-default-rtdb.firebaseio.com`) into `BOARD_URL` near the top of
   `js/game.js`. While that is empty there are no leaderboards.

```json
{
  "rules": {
    "scores": {
      "$game": {
        ".read": true,
        ".indexOn": ["score"],
        "$player": {
          ".write": "newData.exists() && (!data.exists() || newData.child('score').val() > data.child('score').val()) && ($game !== 'humbug26' || (now >= 1795766400000 && now < 1798790400000))",
          ".validate": "$game.matches(/^(afterhours|ball|blackjack|bob|brawl|brickpts|cable|candy|cards|cardwins|carrotpts|carve|catchrun|checkers|chess|chop|cocoa|coffee|coil|cookies|costumepts|cprpts|damper|dancepts|dark|deadline|desk|engrave|eotm|fan|filter|forklift|forms|galaxy|ghosts|golf9|hockey|honk|humbug|humbug26|jam|laundry|legopts|linda|lunch|mallow|mummy|paint|parts|pinball|poker|pokerlivelost|pokerlivewon|pong|pullreps|punch5|racelake|racemaple|raceplant|raceprairie|racesnow|run|simon|ski|slots|snake|snowball|snowman|spruce|squat|stack|toss|treat|trophy|wokpieces)$/) && $player.length <= 12 && $player.matches(/^[a-z0-9_]+$/) && newData.hasChildren(['name','score','t']) && newData.child('score').isNumber() && newData.child('score').val() >= -100000 && newData.child('score').val() <= 10000000 && newData.child('t').val() == now",
          "name": { ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 12 && newData.val().toLowerCase().replace(' ', '_').replace('.', '_').replace(\"'\", '_').replace('-', '_') === $player" },
          "score": { ".validate": true },
          "t": { ".validate": true },
          "$other": { ".validate": false }
        }
      }
    },
    "mp": {
      "$world": {
        ".validate": "$world === 'test'",
        "players": {
          ".read": "$world === 'test'",
          "$id": {
            ".write": "$world === 'test'",
            ".validate": "$id.length <= 16 && newData.hasChildren(['n','f','x','y','p','t']) && newData.child('t').val() == now",
            "n": { ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 12" },
            "$other": { ".validate": "newData.isNumber() || newData.isBoolean() || (newData.isString() && newData.val().length <= 16)" }
          }
        },
        "inbox": {
          "$id": {
            ".read": "$world === 'test'",
            ".write": "$world === 'test' && $id.length <= 16",
            "$msg": {
              ".validate": "newData.hasChildren(['k','from','t']) && newData.child('t').val() == now",
              "$other": { ".validate": "newData.isNumber() || newData.isBoolean() || (newData.isString() && newData.val().length <= 16)" }
            }
          }
        }
      }
    },
    "looks": {
      "$world": {
        ".validate": "$world === 'live' || $world === 'test'",
        "$player": {
          ".read": true,
          ".write": "newData.exists()",
          ".validate": "$player.length <= 12 && $player.matches(/^[a-z0-9_]+$/) && newData.hasChildren(['name','a','t']) && newData.child('t').val() == now",
          "name": { ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 12 && newData.val().toLowerCase().replace(' ', '_').replace('.', '_').replace(\"'\", '_').replace('-', '_') === $player" },
          "a": { ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 16" },
          "t": { ".validate": true },
          "$other": { ".validate": false }
        }
      }
    },
    "items": {
      "$world": {
        ".validate": "$world === 'live' || $world === 'test'",
        "$player": {
          ".read": true,
          ".validate": "$player.length <= 12 && $player.matches(/^[a-z0-9_]+$/)",
          "$item": {
            ".write": "!data.exists() && newData.val() === 1",
            ".validate": "$item.length <= 16 && $item.matches(/^[A-Za-z0-9_]+$/) && (newData.val() === 0 || newData.val() === 1)"
          }
        }
      }
    },
    "decks": {
      "$world": {
        ".validate": "$world === 'live' || $world === 'test'",
        "$player": {
          ".read": true,
          ".write": "newData.exists() && (!data.exists() || newData.child('at').val() > data.child('at').val())",
          ".validate": "$player.length <= 12 && $player.matches(/^[a-z0-9_]+$/) && newData.hasChildren(['d','at'])",
          "d": { ".validate": "newData.isString() && newData.val().length <= 500 && newData.val().matches(/^[a-z0-9,]+$/)" },
          "at": { ".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= now + 600000" },
          "s": { ".validate": "newData.isString() && newData.val().length <= 2500" },
          "$other": { ".validate": false }
        }
      }
    },
    "lairs": {
      "$world": {
        ".read": true,
        ".validate": "$world === 'live' || $world === 'test'",
        "$player": {
          ".write": "newData.exists() && (!data.exists() || newData.child('at').val() > data.child('at').val())",
          ".validate": "$player.length <= 12 && $player.matches(/^[a-z0-9_]+$/) && newData.hasChildren(['r','at'])",
          "r": { ".validate": "newData.isString() && newData.val().length <= 2000 && newData.val().matches(/^[a-z0-9:;,]*$/)" },
          "at": { ".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= now + 600000" },
          "$other": { ".validate": false }
        }
      }
    },
    "playtime": {
      "$world": {
        ".read": true,
        ".validate": "$world === 'live' || $world === 'test'",
        "$player": {
          ".write": "newData.exists()",
          ".validate": "$player.length <= 12 && $player.matches(/^[a-z0-9_]+$/) && newData.hasChildren(['name','s','t']) && newData.child('t').val() == now && newData.child('s').isNumber() && ((!data.exists() && newData.child('s').val() > 0 && newData.child('s').val() <= 600) || (data.exists() && newData.child('s').val() > data.child('s').val() && newData.child('s').val() <= data.child('s').val() + 600))",
          "name": { ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 12 && newData.val().toLowerCase().replace(' ', '_').replace('.', '_').replace(\"'\", '_').replace('-', '_') === $player" },
          "s": { ".validate": true },
          "t": { ".validate": true },
          "$other": { ".validate": false }
        }
      }
    }
  }
}
```

The `mp` part was for playing together through the database (see "Playing together"). The game
server does that now, so these rules shut the database's `live` world: nobody can read or write
it. The `test` world stays open, so you can still try the old way out with `&mp=` (see
**Testing**). If you ever empty `GAME_SERVER`, change each `$world === 'test'` in the `mp` part to
`($world === 'live' || $world === 'test')` and publish them first, or nobody sees anybody else.

With these rules anyone can read the boards and add or improve a row, but nobody can
lower or delete one. Each row has to be under the name it holds, squashed the way the game
does it (`boardKey`: lower case, with each space, `.`, `'` and `-` made `_`). So "Warren" can only
go under `warren`, nobody can add a second "Warren" under another key, and nothing a name
can't have gets in. A score can only go to a board in the `$game.matches` list. Saved
characters, special items, decks, Secret Lairs and play time work the same way: each one is under the
name's own key, with nothing in it the game wouldn't send.

If your rules were published before the Secret Lair (November 11 2026), add the `lairs` part
and press Publish again. Until then the database turns lairs down, and each browser keeps its
own (see **Your Secret Lair**). The furniture you earn needs nothing new: it's special items.

If they were published before OTHER LAIRS (November 19 2026), move the `lairs` part's `".read": true`
up from under `$player` to under `$world`, as it is above, and press Publish again. Every lair
could already be read one at a time; this lets the whole list be read at once. Until then OTHER
LAIRS says it couldn't reach the other lairs, and everything else about lairs works as before.

If your rules were published before November 6 2026, publish these ones instead. The game works
with either, but the old ones take anything under any key, and leave the `live` world of `mp`
open to anybody. Then delete `mp/live` on the Data tab, since nothing uses it now.

Nobody signs in, and the game runs in the browser, so a determined person could still send a
made-up score or use somebody else's name. To remove a row (or wipe a whole
board), delete it on the Data tab in the Firebase console: rows are under
`scores`, then the game, then the name. The games where lowest wins (golf, Damir's
lights, mummy wrap, Humbug Sweeper, the five Grand Prix tracks) are stored as negative numbers.

The game stops sending scores to the Christmas Cup's board (`scores/humbug26`) after
December 31 2026 by the device's date. The database holds it to the dates as well, so a phone
with its clock set wrong can't add to it: that's the `$game !== 'humbug26'` part of the scores'
`.write` line, and the times in it are midnight Pacific at the start of November 27 2026 and of
January 1 2027.

Which games have a board, and their titles, is the `BOARDS` list in `js/game.js`. A new
board also goes in the `$game.matches` list in the rules above, and then they need publishing
again: until they are, the database refuses that board's scores. `tools/check_games.mjs` stops the
site deploying if the list here is missing a board, but it can't see what's been published. The two
quests and Pong are stored the same way, under `scores/linda`, `scores/eotm` and
`scores/pong`, with the number of times as the score, so the rules above already cover them.
So is Live Hold'em: its totals won and lost are two boards of their own,
`scores/pokerlivewon` and `scores/pokerlivelost`, each holding a name's total as the score
(so both only go up), and the game works out the difference. To reset someone's tally,
delete their row from both.

### Backups

Nothing else keeps a copy of the database, so every night a GitHub Action
(`.github/workflows/backup-data.yml`) copies it into a file, using `tools/backup_boards.mjs`.
To get one, open that night's run under **Back up game data** on the Actions tab; the file is
at the bottom of the page, and each one is kept for 90 days. **Run workflow** there makes one
now, and `node tools/backup_boards.mjs` makes one in `backup/` on your own computer. If a run
can't read everything it fails rather than saving part of it, and GitHub emails you.

It has every board's scores, everybody's play time (see "Play time") and Secret Lair (see
**Other people's lairs**), and the saved character and special items of every name on a board,
with play time or with a lair. Play time and lairs are each left out, with a note, until the
rules let all of that part be read at once. The database's rules don't let anybody list all the
names, so somebody with a saved character but none of those isn't in it. Card decks aren't in it:
anybody who lost theirs would play the best one their cards can make until they built another. It's nothing the game doesn't already show
or fetch, but the repository is public, so any GitHub user can download these files.

To put something back, go to the Data tab in the Firebase console and pick the place to restore
(`scores`, or one board inside it). Then use the three dots, **Import JSON**, and a file holding
just that part of the backup. **That replaces everything under that place**, so pick the smallest
one that covers what was lost. Never import at the top of the database: that would wipe the
`mp` part and whatever else is up there.

GitHub turns nightly runs off after 60 days with no pushes to the repository (it emails you
first), so if the game goes quiet for a while, turn it back on from the Actions tab.

### Saved characters

The `looks` part of the rules is for the character editor: each name's character is
kept in the same database, so the same name on a phone and a computer gets the same
character. They're under `looks/live` (from haakonlife.com) or `looks/test` (from any
other copy, so trying the editor out never changes anybody's real character), then the
name, keyed the same way as its scores. A character is stored as a short code (`a`,
like `f03411604`): one letter for the gender, then one digit per part (the second last says which of the Office
Champion's things, and the bunny slippers, they've chosen not to wear, and the last is their shoes). Anyone can look
one up or save over it, but not delete it, so like the scores, somebody could type
your name and change your character. To reset one, delete its row on the Data tab.

If the database's rules were set up before the character editor, replace them with the
ones above and press Publish again. Until then the game can't find or save characters
there, and just remembers yours in the browser.

### Names with a password

A name can have a password, so nobody else can come in under it. Warren has one. Pick that name on
the name screen, and OK asks for the password before you go any further. It's typed the same way as
the name, shown as dots, and it matters whether letters are capitals. B (or Esc, or BACK) goes back
to change the name. It goes by the name's letters, so
"Warren", "WARREN" and "War-ren" all need it.

Once it's been typed right in a browser, that browser remembers and doesn't ask again. A browser
that had the name saved from before, but has never had the password, forgets the name as the page
loads, so its next visit comes through the name screen. Testing shortcuts with `&name=` don't ask
(they're in the `test` world and save nothing for real).

The passwords are `LOCKED` near the top of `js/game.js`, under each name's letters in lower case.
What's kept there is the password scrambled (`passHash`: PBKDF2 with SHA-256, 300,000 rounds, salted
with `haakonlife:` and the name), since the code is public. To set or change one, run this with the
name's letters and the new password, and put what it prints in `LOCKED`:

```
node -e "console.log(require('crypto').pbkdf2Sync(process.argv[2], 'haakonlife:' + process.argv[1], 300000, 32, 'sha256').toString('hex'))" warren 'the password'
```

Every browser that remembered the old one asks for the new one. Use something that isn't easy to
guess: anybody can read the scrambled one in the code and try passwords against it on their own
computer. The box only takes letters, numbers, spaces, `'`, `-` and `.`, the same as a name.

It only keeps people off the name in the game. Somebody who knows how could still write to that
name's rows in the database themselves, as they could to anybody's (see "Leaderboards").

### Special items

The `items` part of the rules is for the head things, shirts, pants, extras, shoes and flair nobody starts with.
Each one has a number of its own for each name, under `items/live` (from haakonlife.com) or `items/test`
(from any other copy), then the name, keyed the same way as its scores:

```
items/live/warren/santa: 1
items/live/warren/antlers: 0
```

`santa` is the Santa hat, `candycane` the candy cane, `lights` the tangled lights, `antlers` the humbug antlers, `sweeper` the Sweeper, `crown` the crown,
`startrail` the star trail, `slippers` the bunny slippers, `ghostmask` the ghost mask, `ribbon` the ribbon, `goldbacks` the gold card backs, `cardcrown` the card crown, `cardstorm` the card storm, `owncard` your own card, `goggles` the ski goggles and `pophat` the pop can hat. 1 means it's theirs, so it's one of their choices in the character editor (gold backs and your own card aren't worn: the backs are simply on, and the card goes in your deck). 0 means it
isn't, and the game won't offer it to them, even at Christmas, from the elf, the present, the cup or a quest. No number
means they've never been given it.

The furniture for the Secret Lair is kept the same way, as `f_` and the piece's id: `f_mug` is the
giant coffee mug, `f_helmet` the racing helmet, and so on (the ids are in `LAIR_PIECES` in `js/game.js`).
A 1 puts it in their catalogue, and a 0 takes it out, and out of their lair (see **Your Secret Lair**).

In the game the Santa hat comes from coming in over Christmas, the candy cane from the elf in the
parking lot, the tangled lights from opening the present on Christmas Day, the antlers and the Sweeper from winning the Christmas Cup, the gold backs, card crown, card storm and your own card from winning cards in
Morale Madness, the ski goggles from getting 3,000 m down the hill in one run of Sales Ski Trip, the pop can hat from beating the vending machine in Haakon After Hours, and the mask and the ribbon from the quests (see
**Linda's list** and **Employee of the Month**), which add a 1 where there's no number. The game
never sets a number for the crown, the star trail or the bunny slippers: the Office Champion, or whoever
has played the most, wears them with no
number, for as long as they're on top, so a number is only for giving them to somebody for good.
Numbers belong to one name, so giving something to one person never changes what anybody else
gets. If you give yourself the antlers and somebody else wins the cup, they still get theirs. To give an item to
somebody or take it away, change the number on the Data tab (adding the name and the number if
they aren't there yet). It reaches them the next time they come in, and if they're wearing
something whose number isn't 1, it comes off (a head thing or an extra goes back to nothing, and a
shirt or pants to the first in its list). Use a 0 to take one away rather than deleting the number:
a browser that remembers a 1 sends it again if it finds no number there.

The rules let the game add a 1 where there's no number and nothing else, so only the Data tab
can change one that's there. Like the scores, a determined person could still add a 1 to a
name that has no number.

Having an item and being told you've earned it are two separate things, so giving somebody
something by hand never costs them the message. Each name also has a mark for each item it's been
told about, next to its numbers, which the game adds as the message comes up:

```
items/live/warren/santa: 1
items/live/warren/santaTold: 1
```

So if you put a 1 on the Data tab for somebody, it's theirs straight away, and when they earn it
in the game (by coming in over Christmas, getting it off the elf, opening the present, winning the
cup, skiing far enough or finishing the quest) they still get the message and the offer to wear it, once, on whichever device they're on.
The game never decides to tell somebody by looking at their number. You can leave the marks alone.
The crown, the star trail and the bunny slippers work the same way from the other side: being told you're
the Office Champion, or have played the most, doesn't go by your number either, and you're told again each
time you get back to the top.

To add one:

1. **Mark it.** Draw it at 32 x 32 (in `HAT32`, `SHIRT32`, `PANTS32`, `EXTRA32` or `SHOES32` in `js/art.js`) and add it
   to the end of `HATS`, `SHIRTS`, `PANTS`, `EXTRAS` or `SHOES` under the same `hd` name, with `item: 'itsname'` (the
   name its number goes by, up to 12 characters, which leaves room for `Told` on the end of its mark).
   Anything that isn't for everyone has to have this. It's what gives it a number on the Data tab, so
   it can be given and taken away, and it keeps it out of the character editor until a name's number
   for it is 1. The rules already cover it, so they don't need changing.
2. **Earn it and tell them.** Where it's earned in the game, call `itemEarned(name, 'itsname')`. That gives it
   to them unless a 0 says it's been taken away, and returns whether they still need telling. If it
   does, call `itemOffer(['itsname'], what to tell them, what to say as they put it on)`. That shows them a
   picture of themselves wearing it above the message (`itemPanel`) and asks if they want it on now.
   Don't check `items.itsname` to decide whether to tell them: a 1 might have been added by hand.

The only things worn that have no number are the haunted mask and the gold ribbon, because they're the
ghost mask and the ribbon looking grander on whoever is top of that quest's board (see `questLook`).

An extra starts at row 20 of the picture, the chest. To draw one that goes higher, like something you
hold, add `from: 9` (the row to start at) next to its `down` and `left`, as the candy cane does, and `up` if
it shows from behind. To make one move as you walk, give it a `stride` for each view, with a set of rows
for each of the two strides: the candy cane makes its own from its rows (see `CANE_STRIDES`). Extras go
over everything, hair and all, so keep them clear of the face, and keep the
whole thing inside the tile, outline included. Skates are painted on the bottom two rows of a person's
picture, leaving anything dark alone, so end it there in its outline.

Shoes go over the plain pair that's part of every pair of pants. A pair the same shape only needs a `dye`,
which says what the colours on each row of the picture turn into, like the sneakers. Anything else is
rows from row `from`, for each view standing (`down`, `up`, `left`) and mid-stride (`downWalk`, `upWalk`,
`leftWalk`), like the bunny slippers: keep columns 15 and 16 dark between the feet, where snow angels take the
legs apart. On skates the plain picture is used, so there's nothing to do for those.

Flair isn't drawn in a character's picture, so to add some, put it at the end of `FLAIRS` in
`js/art.js` (with `item: 'itsname'` if it's earned like the rest) and draw it in `js/game.js` for
anybody whose `look.flair` is that place in the list, as `glowTick` does for the star trail. Add it to
`showOff` too, so it's there in the character editor and in the picture when you're given it. Other
players get it with your look, so there's nothing else to send.

#### Head things bigger than a tile

A person's picture is one 32 x 32 tile with only 2 rows above the head, so anything bigger, like
the humbug antlers, is drawn as a picture of its own, behind them. To add one:

1. **Draw it** in `BIG32` in `js/art.js`, under a new `hd` name, as rows of colour letters at any
   size. `x` and `y` say where its top left goes, in pixels from the top left of the wearer's picture,
   so a negative `y` is above the tile. It needs `down` (the front) and `left` (side on: `right` is that
   flipped), and `up` only if the back looks different. Use a 2-pixel outline with the light from the
   top left, and only the colours in `BIG_COLS`, which don't change with the wearer's look.
2. **List it** at the end of `HATS` with the same `hd` name, and `item: 'itsname'` if it's earned.
   Don't add it to `HAT32`: the part inside the tile is cut out of your rows for you.

That's all it needs. `wornBehind` draws it, so their head and hair cover the bottom of it and
it never clashes with a hairstyle. To have part of it go over the hair, like the card crown's band, add
`over` with `down`, `left` and `up`: 32-wide rows from the top of the picture, as in `HAT32`. Other players see it with their look, names and speech bubbles
move up to clear it (`tagLift`), and the character editor draws you smaller in it so it fits
under the title (`drawEdit`). A costume hides it. A mini-game only draws the 32 x 32 picture, so
all it shows there is the part inside the tile.

If it moves, draw that in `wornBehind` or `wornOver` (behind or in front of the wearer) under a
check for that hat, as `humbugBaubles` does. If it needs to know how somebody's been moving, that's
what `followOne` is for: it keeps a little memory for each person, worked out from where they're
drawn, so nothing extra goes over the network.

An ordinary head thing can have a part that moves too, like the Santa hat's tail. Give it `loose`
in `HAT32`: its `down`, `up` and `left` rows again without that part. The sheet then has a copy of
each picture without it (`.loose`), which `freed` picks wherever a person is drawn with `wornBehind`
and `wornOver`, and everywhere else, like a mini-game, keeps the whole hat. Draw the part in
`wornBehind`, so the hat in the picture covers the top of it. It can hang outside the tile, like the
big head things.

Try it with `&have=itsname&look=...` (see "Testing") in the office, in the lot with `&yard=1`, in
hockey and in the character editor, facing all four ways and in a few hairstyles, and with a
second player to check their name clears it. The humbug antlers reach about half a tile above the
picture and are a little under two tiles wide with their baubles. Much bigger than that and it
starts to cover whoever is standing nearby.

If the database's rules were set up before special items, add the `items` part above and
press Publish again. Until then the game can't find or save them there, and just remembers
them in the browser.

### Saved decks

The `decks` part of the rules is for Morale Madness: each name's deck is kept in the database,
under `decks/live` or `decks/test` and the name, like a character. So the deck you built last, on
whichever phone or computer, is the one you play on all of them:

```
decks/live/warren: { d: "markv,steve,...", at: 1793750400000, s: "{\"u\":1,\"k\":[{\"n\":\"Plant rush\",\"d\":\"...\"},...]}" }
```

`d` is the deck you play, its 20 cards with commas between them, and `at` is when it was built, in
milliseconds, by the clock of the device that built it. `s` is all five of your decks (see "Five decks"),
as text: `u` is which one you play, counting from 0, and `k` the five, each with its name `n` (empty for
Deck 1 and so on) and its cards `d`, which can be fewer than 20 for any but the one you play. Whatever `k`
says, the one you play is `d`. `s` is only there once you've used a second deck or named one, so a row for
somebody who hasn't looks just as it did before. Switching decks and naming one count as building one. The rules only let a deck replace one with an earlier `at`,
and not one that says it's more than 10 minutes in the future. So a device that was offline when you
built a deck sends it the next time it can, and it only counts if you haven't built a newer one since.
A deck saved before this has an `at` of 0, so any deck built since beats it, and if two devices both
have one, the first to send it wins. So does the deck kept for you when you win a card before you've
built one (see "Your deck"), so a deck you built on another device that this one hasn't heard about yet
still wins.

The game asks for your deck as you come in, when you come back to the page, and just before it's
needed: opening MY CARDS, a coworker's offer of a game, and challenging or being challenged. If MY
CARDS is open and you haven't changed anything when a newer deck arrives, it shows that one. A deck
with a card you don't have (or that isn't a legal deck) isn't used, and you get the best your cards
can make instead. Like a character, anybody could save over somebody's deck, though only with a
newer `at`. Deleting a row on the Data tab doesn't reset a deck: the next device that has it sends it
back.

If the database's rules were set up before decks were saved, add the `decks` part above and press
Publish again. Until then each browser keeps its own deck. If they were set up before there were five
decks, add the `"s"` line and publish again. Until then the database turns down a row with `s` in it, so
the game sends `d` and `at` by themselves instead (`deckPush`): the deck you play still goes everywhere,
but the other four and the names stay in the browser you made them in. A device that gets a row with no
`s` takes the deck you play from it and keeps its own other four.

### Play time

The `playtime` part of the rules keeps how long each name has spent playing, under `playtime/live`
(from haakonlife.com) or `playtime/test` (from any other copy), then the name, keyed the same way as
its scores:

```
playtime/live/warren: { name: "Warren", s: 45296, t: 1793925224727 }
```

`s` is the seconds played all told (45296 is 12 hours, 34 minutes and 56 seconds), and `t` is when
it was last added to, in milliseconds. The same name on a phone and a computer adds up to one total.
In the game, players only see what order it puts everybody in, on the Hall of Fame's **Most played** page:
never anybody's time, their own included.

Warren sees it all in the game: Warren's start menu has **PLAY TIME** (`PLAY_TIME_FOR` in `js/game.js`,
which only counts once Warren's password has been typed in that browser: see "Names with a password"). It
lists every name A to Z, with how long they've played and when they last did, and the total for
everyone underneath. Up and down scroll, and B, A or a click closes it. For that and the Most played page
the game has to be able to read the whole list, so the rules let anybody read `playtime` (the `.read`
under `$world`).
Only Warren gets the menu, but somebody who knew how could read everybody's play time straight from
the database, the way they can read the scores. OTHER LAIRS reads it too, for everybody's names
(see **Other people's lairs**).

Only time spent playing counts:

- **The game has to be in front of you.** The tab has to be showing and its window the one in use,
  so a tab in the background, a minimized window, or a window on a second screen while you work in
  something else adds nothing. On a phone, it just has to be on the screen.
- **Somebody has to be there.** The time since your last press (a key, an on-screen button, a
  controller, the mouse moving or clicking) counts when you next press something, as long as it's
  under 5 minutes. Any longer and that time is dropped, so a game left open while you go for lunch
  adds nothing. So does a long stretch of only watching, like somebody else's hockey game.

The browser keeps what it's counted until it gets through to the database. It sends it every minute
and as the page is put away, so time played with no connection goes the next time there is one. Time
before you've typed a name goes to the name you pick, and while you're "New Hire" it waits for one. It
all happens in `js/game.js` under "play time" (`PLAY_IDLE` is the 5 minutes).

Like the scores, a determined person could send time they didn't play: the rules only stop any one
send adding more than 10 minutes. Delete a row on the Data tab to start a name again from nothing.
The nightly backup has it (see "Backups").

If the database's rules were set up before play time was kept, add the `playtime` part above and
press Publish again (and if they have it without the `.read` line, add that, or PLAY TIME and the Most
played page say they can't read it). Until then each browser keeps adding up its own time, and sends it all, 10
minutes at a time, once the rules are there.

## Playing together

Everyone playing at the same time is in the same office. You see each other walk
around, with your names over your heads, looking like the characters you made (in
whatever Halloween costume you picked). Somebody on a copy from before the character
editor sees you as one of the old characters until they update. They're red dots on the
map, and **Who's here** in the Start menu lists everyone and the room they're in (with
"Kingston" in front of it for anyone at the plant, whose rooms can sound like the office's). Other
players don't block your way, so nobody can stand in a doorway and trap you. You see them
where they really are, going any way, unless they're on an older copy, which only says
which tile they're on (and has them walking from tile to tile). Nor do they get in the way
of anything you use: everyone playing something stays standing where they started it, so
several can end up on the same spot, and A (or a click) on something in front of you uses it
even with another player there, if they're busy (in a game, or reading something) or
standing right where you are. You only talk to them if there's nothing there to use. So any
number can sign up at the racing cabinet, the fighting cabinet, the chess table, the rink's booth or the poker
table (`interact` and `clickUse` in `js/game.js`).

- **Say something**: from the Start menu, or walk up to another player and press A
  (anywhere within about a tile and a half in front of you will do, or right on top of
  you, and you turn to face them).
  Pick **Small talk** (Hi!, Follow me!, Good game! and so on) or **Shop talk** (Check
  the CFM!, Coil's frozen!, Is that REV C? and so on), then a line, and it pops up over
  your head for everyone near you. Or pick **Emoji talk**, then one from the rows of
  emoji along the top of the screen, and that goes over your head instead (they're
  `EMOJI` in `js/game.js`). The last two rows are Haakon's own: a unit, a plenum fan, a
  frozen coil, a dirty filter, the SDG logo and so on. Or pick **Custom** and type your own, up to 32
  characters (letters, numbers and `. , ! ? ' " - : / & ( ) + # %`), on a computer's
  keyboard or a phone's (see **Typing**), then Enter (Send on a phone, or A) to say it, or
  B to go back. The box sits along the top of the screen, clear of a phone's keyboard. Nothing filters what people type, so it's down to everyone to keep it office-friendly.
  The ready-made lines are a list (`MP_SAY` in `js/game.js`) and are sent as their place
  in it, so add new ones only at the end of the last page (or as a new page), because
  players on older versions would otherwise see the wrong line. An emoji is sent the same
  way, numbered from 1000 up, so add new ones only at the end of its list too. Each is named
  by a real emoji so that nobody can type one: for something with no emoji of its own, use
  the closest one that's free, as a damper goes by 🪟. A typed line
  goes in your record as two 16-character pieces (`w0` and `w1`). Older versions just don't
  show an emoji or a typed line.
- **Chat at a live game**: playing chess or checkers against another player, or at a Live
  Hold'em table, press START (Enter on a computer) to type a line to whoever you're playing,
  up to 32 characters, the same as **Custom** above. Enter (Send on a phone, or A) says it and B
  (Esc) puts it away. The bar sits along the top of the screen, and the game carries on under
  it (a clock keeps running), but while it's up the buttons are the bar's. A line comes up in a
  speech bubble for a few seconds: in chess and checkers under their picture (or over yours)
  in the column down the right, and at the poker table beside whoever said it. Chess and
  checkers also have SAY SOMETHING on the B menu. In the code it's `GameChat` in `js/game.js`:
  each line goes to each of the others as a message of its own (`{ k: 'chat', w0, w1 }`, the
  same two pieces as a typed line), which the game server passes along like any other, and it
  only shows if it comes from someone in your game. Older versions ignore it.
- **Challenge**: walk up to another player, press A and pick a game (each has a little
  picture beside its name, from `VS_ICONS`):
  - **Air duel**: Richard's air handling duel, against each other. You each pick a
    move in secret and the round plays out once you've both picked.
  - **Candy jar**: Kiki's guess-the-sweets, against each other, with the same jars
    on both screens. Closest guess takes the round, best of 3.
  - **Brick battle**: Joe's Lego brick battle, against each other. You both get the
    same bricks in the same order, you can see the other player's baseplate as they
    build, and clearing 2 or more rows (or a T-spin) sends grey bricks up under them.
    First to reach the top loses. There are no points, just lines, since nothing's saved.
  - **Dance-off**: Patrick's dance-off, against each other. You both get the same
    arrows and see each other's score go up as you dance; the higher score once you're
    both off the floor (five misses each) wins. If either of you is on a phone, you both
    get the gentler phone version, so it's fair.
  - **Forklift Rush**: the plant's forklift game, both of you in the same warehouse
    (yours is the orange forklift, theirs is blue with their name on it). There's one
    truck and one call at a time, so you race for the same pallets: whoever gets the
    called pallet on the truck first scores it, then there's a new call. The call is
    for a kind there are at least two of whenever there can be, so you can fight over
    the nearest one or go for another. Drive your empty forks into the pallet on their
    forks to swipe it (it can't be swiped straight back for a second). A pallet you set
    down with Space is up for grabs, for them too. The forklifts bump into each other.
    Hitting Steve stalls your forklift for 3 seconds and the wrong
    pallet for 2 (a stalled forklift flashes, and is easy to rob). Their count shows
    above the truck, and whoever has loaded more when the 90 seconds are up wins. The
    game server runs this one (`server/games/forklift.js`), so it's only in the list
    when there is one.
  - **Coffee machine**: you both get the same pour, and their cup chases the drops as a
    faint outline, with how many they've caught at the top. It goes on until you've each
    spilled 100, and most drops caught wins.
  - **Treadmill**: you both get the same gym clutter, and they run on a second treadmill
    further back, with their name over their head, where they were at that point in
    their run. If you wipe out first, you step off and watch them run on until they
    wipe out too; if they wipe out first, their belt stops and they watch you. Furthest
    wins.
  - **Snake**: your TV shrinks to make room for a small one showing theirs. The food
    turns up in the same places for both of you (unless it would land on your snake).
    Whoever crashes first watches the other's TV until they crash too. Most food wins.
  - **Control panel**: the same light sequence for both of you. You only see how many
    rounds they've cleared (not their presses, so they can't give it away). Once one of
    you is out, they watch the other's lights on their panel until they're out too.
    Most rounds wins.
  - **Mini golf**: Wade's putting green, against each other: its 9 holes, the same course
    for you both. You each putt at your own pace, you can see the other's ball whenever
    you're on the same hole and which hole they've got to, and whoever finishes first
    watches the other play on. Fewest strokes wins.
  - **Pong**: the break room TV's Pong, against each other on one table, first to 5.
    The game server runs this one (see **Game server**), so it's only in the list when
    there is one. You're always the left paddle on your own screen.
  - **Snowball fight** (from Christmas 2026): the parking lot's snowball fight, with the two of
    you behind walls of snow across the lot from each other. It plays like the one
    against coworkers: left and right move you along your wall, A throws straight across
    the lot, and holding Down ducks behind your wall, where nothing can hit you, and packs
    another snowball (you hold 5). A snowball takes a moment to get across (a little less
    as the fight goes on), so throw where they're going to be; theirs leave a mark on your
    wall where they'll land. Getting hit splatters snow over your screen, and for a moment
    afterwards the next one only brushes you. Three hits and you're out; otherwise
    whoever has been hit fewer times when the 90 seconds are up wins (the same is a draw).
    It's in the list from
    November 27 2026 on, for good (`SEASON_FROM`, as for the Hall of Fame), or early with
    `#christmas=1` on the address (which is how to try it on the live site: only the one
    challenging needs it). The game
    server runs this one (`server/games/snowball.js`), so it's only in the list when
    there is one.
  - **Chess**: the lunch room's chess, against each other. Before it starts you each pick a
    side. If you pick different ones you get them, and if you pick the same one a coin
    decides; whoever hasn't picked after 20 seconds gets whatever's left. You each have ten
    minutes for the whole game, so someone who wanders off can't hold you up: their clock
    runs out and you win (unless all you have left is your king, or a king and one small
    piece, when it's a draw). START types them a line (see **Chat at a live game**). B opens
    the menu, which is where you resign, or say something. If they
    leave, or drop out for too long, the game's yours. The game server runs this one
    (`server/games/chess.js`), so it's only in the list when there is one.
  - **Checkers**: the lunch room's checkers, against each other, and the same in every way as
    chess above: you each pick a side (black or red), with a coin if you pick the same one, ten
    minutes each, and B opens the menu. The game server runs this one too
    (`server/games/checkers.js`). If the server doesn't start either game within 10 seconds of
    being accepted (it deploys separately from the site, so it can be a few minutes behind just
    after an update), you're both told so and go back to the office, rather than waiting on each other.

  - **Morale Madness**: the card game, against each other. A coin decides who goes first, and you
    each see only your own hand. You get 75 seconds a turn, shown on END TURN, and if you run out
    three turns in a row you lose. B opens the menu, which is where you resign. The game server
    runs this one (`server/games/cards.js`), so it's only in the list when there is one, and it's
    the server that shuffles and says who won.

  **If a connection drops**, yours or theirs, the game pauses for up to 12 seconds in case it comes
  back, in every one of these games: nothing moves, clocks stop, the music stops, and a note across
  the top of the screen says who it's waiting for. Nobody can move in the meantime. Once everyone's
  back it holds on for 2 more seconds so nobody's caught out, then carries on, and in a game the
  browsers run, a move that was on its way as the connection dropped gets sent again. If it doesn't come back, the one still there is told the other player left, and
  the one who dropped out is told it was them. A tab left in the background or a laptop closed
  counts too: the game pauses after about 6 seconds with nothing from them, and it's over at 12.
  Closing the tab on purpose ends it straight away. If it ends while you're dropped out (they resign,
  say), you're told how it ended when you're back. A challenge accepted just after the challenger's
  connection dropped starts paused like this, waiting for them. It's `mpWaiting` and `mpUpdate` in
  `js/game.js`, `mpDropNote` for the note, and `step` in `server/rooms.js` for a game the server runs.

  The treadmill, Snake, the control panel and mini golf carry on until you're both done.

  They get 30 seconds to accept. Someone who's in a game has what they're playing
  over their head ("Playing Paper Toss", "Playing live poker (3 players)", "In a live race (2 players)", "Waiting for
  hockey players" in the live hockey lobby) and can't be challenged until they're done.
  Someone in a menu or a conversation has "...", and a challenge to them waits: they hear
  a ding and get a notice in the corner saying who's asking, and when they come out of it
  the usual ACCEPT / NO THANKS comes up, with 20 seconds to answer. If they take more than
  30 seconds to come out, they're told they missed it, and if they go into a game
  instead, you're told they're busy. Walking away from a match
  (or closing the page) ends it for both of you, and so does putting your phone away
  or switching apps for more than about 12 seconds. Matches against players don't go
  on the leaderboards or count towards Linda's or Kiki's lists.

Mini-games, conversations and the Halloween party are still just yours: other people
see you standing at the coffee machine, not your game. So is your Secret Lair: in there you
don't see anybody, and nobody sees you (see **Your Secret Lair**).

**Updates.** Players on different versions can still see each other, but they can only
play a match on the same version, and the game says which of you needs to reload. When
someone with a newer version turns up, an older copy says so and the Start menu gets
**Update game**. If an update changes what players send each other, bump `MP_PROTO`
in `js/game.js`. Copies on different numbers can't see each other at all, rather than
seeing each other wrong, until the old ones reload.

**Where it lives.** Everyone meets through the game server (see **Game server** below). Without
one, each player is a small record under `mp/live/players` in the same Firebase database as the
leaderboards, updated as they move (and every few seconds anyway). The database's rules shut
`mp/live` while the game server does the job, so only `mp/test` works there now (see
"Leaderboards"). A player who hasn't been heard from for 12 seconds disappears, so a phone that
goes to sleep vanishes and comes back when it wakes. Records left behind by closed tabs
get tidied up after ten minutes. A copy opened from the folder or a local server uses
`mp/test` instead, so testing never puts anyone in the real office. You can test with
two browser tabs. As with the scores, it's an honour system: the game runs in the
browser, so someone determined could pretend to be someone else.

## Game server

The `server/` folder is a small Node.js server that players can meet through instead of
the Firebase database. Everyone keeps one WebSocket open to it, so moves and messages
arrive in a few hundredths of a second instead of a few tenths, and somebody closing the
tab is gone at once. It can also run a game itself: both players' browsers send it what
they did, and it decides what happens and sends back what the game looks like. That's
the way to make a game where two people really share one game, rather than each playing
their own copy side by side. The leaderboards stay in Firebase either way.

`GAME_SERVER` near the top of the "other players" part of `js/game.js` says where the
server is (for example `'wss://play.haakonlife.com'`). While it's empty, players meet
through the database as described above, once the `mp` part of the database's rules lets
them into `live` again (see "Leaderboards"). Players on the server and players on the
database can't see each other, so change it when nobody's mid-game.

**Running it on your computer.** It needs Node.js 20 or newer.

```
cd server
npm install
npm start          # listens on port 8080 (PORT=9000 npm start for another)
npm test           # checks it works
```

Then open `tools/test.html#play&server=ws://localhost:8080` in two tabs (served by any
local web server, or straight from the folder) and you'll see each other.
`http://localhost:8080` in a browser just says `ok`, which is what the host's health check reads.

`/status` is the status page: `http://localhost:8080/status`, or
https://play.haakonlife.com/status on the real server. It has people's names on it, so your
browser asks for a password first. Leave the username blank, or put anything. The password is
the `STATUS_PASSWORD` setting, so start the server with `STATUS_PASSWORD=something npm start`
to try it. With no password set, the page stays locked.

```
ok live:3 test:0 problems:0

live active:1
  Warren
live inactive:2
  Sam
  (no name yet)

test active:0
test inactive:0
```

`live:3` counts every open connection, including yours, and each tab or device is its own
connection. **Active** means the same as the in-game list, somebody the server has heard from in
the last 12 seconds. **Inactive** is still connected but not in the office: mostly a tab in the
background, which stops running the game but keeps its connection. After 10 wrong passwords in
a minute, the page stops checking until the next minute. `problems` is how many problems browsers
have reported since the server started (see **When something goes wrong**).

Step by step, with two terminals:

```
# terminal 1: the game server
cd server
npm start

# terminal 2: the web server, from the top folder
python3 -m http.server 8000
```

Then open `http://localhost:8000/tools/test.html#play&server=ws://localhost:8080` in two
tabs. Each tab's player walks around in the other, and `http://localhost:8080` says
`test:2`. Add `&game=pong` to the address to try a game the server runs.

To stop them, press Ctrl+C in each terminal; the prompt coming back means it's stopped.
To check nothing is still running:

```
ss -ltnp | grep -E ':8080|:8000'    # prints nothing if both are stopped
fuser -k 8080/tcp 8000/tcp          # stops whatever is still on those ports
```

A tab that's already open keeps playing after both are stopped: the game runs in the
browser, the web server only hands it the files, and without the game server it just
plays on your own (and keeps trying to reconnect). Reloading is what fails.

**Hosting it.** It runs on any host that runs Node.js and keeps it running (Railway,
Render, Fly.io, a VPS); not on the haakonlife.com shared hosting, which doesn't allow
that. Point the host at the `server/` folder (start command `npm start`), and set the
`ORIGINS` setting to `https://haakonlife.com,https://www.haakonlife.com` so only the game
can connect, and the `STATUS_PASSWORD` setting to a password of your own for the status page
(set it on the host, and never put it in this repo). The host tells it which port to use. Restarting it (which deploying a new
version does) drops everyone for a moment; they reconnect on their own, but a game the
server was running is lost.

**A game the server runs.** Pong (`server/games/pong.js`, drawn by `PongGame` in
`js/game.js`) is one, and a good one to copy. Write it as a module in `server/games/` and
list it in `server/games/index.js` under a key. `server/rooms.js` describes what it exports: the
starting state, what to do with a player's input, one tick of the game, and what each
player gets sent. Then add an entry with the same key and `server: true` to `VERSUS` in
`js/game.js`. Its `Game(m)` draws `m.view` (the latest state from the server), sends
what the player does with `m.input(...)`, and finishes when `m.result` is set (or
`m.gone`, if the other player left, or `m.lost` as well if it was you who was gone too long). Challenging somebody works just like the other
head-to-head games, and these games only show up in the list when there's a game server.

Chess and checkers (`server/games/chess.js` and `server/games/checkers.js`) are two of these. They're
played the same way, so they share nearly everything: `tableGame` in `server/games/table.js` runs
them on the server, and `tableGame` in `js/game.js` is the screen for both, which `ChessGame` and
`CheckersGame` each call with what's particular to their game. Their rules are in `js/chess.js` and
`js/checkers.js`: the same files the browser uses to play a coworker, with no drawing or keys in
them, and used in the same way. `server/test/chess.test.js` and `server/test/checkers.test.js` play
them with no browser, and count every legal move from well-known positions against the numbers every
program has to get. The server reads those files when the first game starts, so like live hockey it
needs the whole repository there. If it can't read them, the game stops as soon as it starts and
nobody wins. Your own move shows the moment you make it and is sent to the server, which checks it:
if it ever disagrees, the board goes back to what the server says. On Render a change to just
`js/chess.js` or `js/checkers.js` wouldn't redeploy the server, so `VERSION` in
`server/games/chess.js` and `server/games/checkers.js` is what does that: `tools/check_games.mjs`
stops the site deploying until each is the same as its rules say, and tells you what to set it to. To try one, open `tools/test.html#play&server=ws://localhost:8080` in two
windows, walk up to each other and pick CHESS or CHECKERS from CHALLENGE.

Morale Madness (`server/games/cards.js`) is another, with its own module rather than `table.js`
because a card game has things to hide. Its rules and cards are `js/cards.js` and `js/cardlist.js`,
the same ones the browser plays a coworker with, and `CardsGame` in `js/game.js` is the screen for
both. Each player is only sent `g.view(their seat)`: the other hand and both decks are just counts.
The shuffle comes from a seed of the server's own, because the room's `rng` comes from the
challenger's browser. A browser first sends `{ deck: ids }`: the server checks that it's legal, and
if it isn't, or doesn't come, that player gets the starter deck. It can't check that you own the
cards, which is the same honour system as the scores. With nothing happening it sends just the clock,
with the whole view every couple of seconds in case one went missing.

A change to `js/cards.js` or `js/cardlist.js` has to touch `server/` as well, because Render only
redeploys the server when something in there changes. `VERSION` in `server/games/cards.js` is what
does that: `tools/check_games.mjs` stops the site deploying until it's the same as the rules say, and
tells you what to set it to. The browser checks it too, so a browser whose rules aren't the same as
the server's (while the server's still updating, say) says so instead of starting. To try it, open
`tools/test.html#play&server=ws://localhost:8080&deck=sales` in two windows, side by side so that
neither is in the background: `&deck=` is `plant`, `sales`, `office`, `engineering`, `starter` or a version of your own card (`youwall`, say).
Give the entry `christmas: true` as well (as the snowball fight has) and it's only in the
list from the day Christmas first starts (`SEASON_FROM`), then for good.

**A game that's also played alone.** Pong keeps a second copy of its rules, one in the browser
for playing the TV and one on the server, and the two have to be kept in step by hand. For a new
game that might ever go live, keep the rules in a file of their own instead, as hockey does:
`js/hockey.js` has the rules with nothing about drawing or keys, so the browser plays it against
a coworker, the server runs the same file for a live game, and `server/test/hockey.test.js`
plays it with no browser at all. The steps are in `CLAUDE.md`.

**A table anyone can join.** The live poker table (`server/tables/poker.js`, drawn by
`LivePoker` in `js/game.js`) isn't a match two people agree to: people sit down and get
up whenever they like. `server/tables.js` describes what a table game exports, and
`server/tables/index.js` lists them. To try it, open
`tools/test.html#play&game=pokerlive&server=ws://localhost:8080` in two tabs.

A world can have any number of tables of each kind at once, up to `TABLES_MAX` (40) in all;
past that, starting another is refused until one's put away, and joining one still works. Games
the server runs between two players are kept the same way: one at a time for each player, and up
to `ROOMS_MAX` (40) in a world. A
table starts when the first person sits down and goes when the last one has got up. Its
name is its kind's key, on its own or followed by `:` and whatever the browser that started
it made up (`hockey2:x3kf9a`). That way a browser knows what to call a table before it's
there, reconnecting works as before, and a copy from before there were many tables, which
only knows the plain names, still gets a game. `{ k: 'ls', g }` asks what's on at the tables
whose names start with `g`, and each comes back with what the game's `brief` says about it,
which is how the sign-up sheet (`SignUp` in `js/game.js`) fills itself in. Sitting down with
`j` set only works if the table's still there, for someone picking it from that list.

Live hockey is three kinds of table, `hockey1` (one on one), `hockey2` (two on two) and
`hockey3` (three on three), all `server/tables/hockey.js`: a lobby, then `js/hockey.js`'s game played 60 ticks
a second, with the game sent out 30 times a second. (Tables tick on a clock of their own
that makes up late ticks, so a game really is 60 ticks a second.) The server reads
`js/hockey.js` and `js/maps.js` (for the rink) from the site's files, so it needs the
whole repository there, not just `server/`. If it can't find them, it says so in its log,
live hockey is off (players are told so) and everything else carries on.

Each browser runs live hockey a little ahead of the server, so your own skater answers
your keys at once. It sends what you're doing every tick (two ticks to a message), the
server takes them one a tick, in order, and each view it sends back carries the whole
game (`save()` from `js/hockey.js`) and the last of your ticks it had taken. The browser
loads that into a game of its own and plays your later ticks on top, with everyone else
carrying on as they were. It only does this when the server's `js/hockey.js` is exactly
the same file as its own (`HOCKEY.VERSION`, a fingerprint of the file); otherwise it
falls back to drawing the server's views a little behind, as before. On Render, with
`server` as the root directory, a change to just `js/hockey.js` wouldn't redeploy the server,
and players would get the slower fallback until it did. So `VERSION` in `server/tables/hockey.js`
is what does that, as for racing (below): `tools/check_games.mjs` stops the site deploying until
it's the same as the rules say, and tells you what to set it to. To try it, open
`tools/test.html#play&yard=1&christmas=1&game=hockey1&server=ws://localhost:8080`
(or `hockey2`, or `hockey3`) in two tabs (four for two on two and six for three on three, or
two and wait for the computer). These all sit down at the one table with the plain name;
`game=signhockey` and `game=signpoker` open the sign-up sheet instead.

Live racing is one kind of table, `race`, in `server/tables/race.js`: a lobby, then `js/race.js`'s
race at 60 ticks a second, sent out 30 times a second, with each browser running it ahead just as
live hockey does (above), every view carrying the whole race (`save()`) and the last of your ticks
the server had taken. It reads `js/race.js` from the site's files the first time anyone sits down,
so like hockey it needs the whole repository there; if it can't, live racing is off and players are
told so. Unlike hockey there's no fallback for a browser whose rules aren't the server's: the
server's views say which rules it has (`rv`, `RACE.VERSION`), and a browser with different ones says
so (reload, or try again in a few minutes) rather than racing. So a change to `js/race.js` has to
redeploy the server: `VERSION` in `server/tables/race.js` is what does that, and
`tools/check_games.mjs` stops the site deploying until it's the same as the rules say, and tells you
what to set it to. To try it, open `tools/test.html#play&game=signrace&server=ws://localhost:8080` in
two tabs, one a few seconds after the other (a sign-up sheet that opens with nothing to join goes
straight to starting a new race), or `game=racelive&track=1` in both for the one race with the plain
name.

Live fights are another, `brawl`, in `server/tables/brawl.js`, made the same way as live racing:
`js/brawl.js`'s fight at 60 ticks a second, sent out 30 times a second, each browser running it ahead,
the server's views saying which rules it has (`bv`, `BRAWL.VERSION`), and `VERSION` in
`server/tables/brawl.js` kept the same as the rules by `tools/check_games.mjs`. To try it, open
`tools/test.html#play&game=signbrawl&server=ws://localhost:8080` in two tabs, one a few seconds after
the other, or `game=brawllive&stage=1` in both.

Live Haakon Honk is another, `honk`, in `server/tables/honk.js`, made the same way as live fights:
`js/honk.js`'s game at 60 ticks a second, sent out 30 times a second, each browser running it ahead,
the server's views saying which rules it has (`hv`, `HONK.VERSION`), and `VERSION` in
`server/tables/honk.js` kept the same as the rules by `tools/check_games.mjs`. To try it, open
`tools/test.html#play&game=signhonk&server=ws://localhost:8080` in two tabs, one a few seconds after
the other, or `game=honklive` in both.

The Haakon After Hours deathmatch is another, `ahdm`, in `server/tables/afterhours.js`, made the same
way again: `js/afterhours.js`'s match at 60 ticks a second, sent out 30 times a second, each browser
running it ahead (you're always just where your own keys and mouse put you, and everyone else carries
on as they were going until the server says otherwise), the views saying which rules the server has
(`av`, `AFTERHOURS.VERSION`), and `VERSION` in `server/tables/afterhours.js` kept the same as the
rules by `tools/check_games.mjs`. What happened (shots, hits, knockouts, doors, pickups) comes in each
view as `ev`, so the hits you see are the server's. The lobby has a host, who sends `{ go: true }` to
start, rather than everyone pressing start. Sitting down at a match that's on (`sit` with `ph`
`'play'`) puts you in it straight away with the rules' `g.join`, and `brief` counts its free spots
too, so the sign-up sheet lists it; a browser that sees somebody new in `who` starts its copy of the
match afresh from the next view. To try it, open
`tools/test.html#play&game=signahdm&server=ws://localhost:8080` in two tabs, one a few seconds after
the other, or `game=ahdm` in both.

For what it costs: bots playing every game flat out against a copy of the server on a
desktop (i7-14700K, November 2026) took about 1 to 2% of a core per game with a few games
on, and 33% with 40 full three on threes (240 players, 137 MB of memory), every one still
getting all 30 views a second. Each player is sent 20 KB a second in one on one, 30 in two on
two and 40 in three on three, so an hour of a full game is about 0.14, 0.41 and 0.85 GB out.
Render's Starter plan has half of a slower core, so it probably wouldn't manage all 40 (this
hasn't been measured there), but that would take 240 people at once.

## When something goes wrong

A bug in a game ends that game, not the whole thing:

- **In a mini-game or a menu**: it closes, you're back where you were, and it says "Sorry,
  something went wrong there." If it was a game against another player they're told you left,
  and at a live table you get up from it.
- **Anywhere else** (the office itself, say): a one-off carries on. If it happens 20 times in
  30 seconds the game stops and the page offers a reload.
- **While the game is starting**: the page tries again by itself, three times, 5 seconds apart,
  then asks. That covers somebody loading it partway through a deploy, when the files go up
  one at a time and they can get old ones mixed with new ones.
  It also covers a browser still using a saved `index.html` after an update, which can leave
  a new script off its list (`FILES`) while the rest of the game is new: `js/game.js` checks for
  everything it needs before it does anything else, and a reload gets the newest `index.html`.
- **On the game server**: something broken or too big coming down a connection drops that one
  connection, and a bug while handling someone's message goes in the log. Everybody else
  carries on. (Bugs in a game the server runs end that game: see `crash` in `server/rooms.js`
  and `server/tables.js`.)

**Finding out about it.** Browsers send word to the game server (`reportProblem` in `index.html`,
`server/problems.js`). Each one is a line in the server's logs on Render, so search them for
`browser problem`:

```
browser problem {"m":"the error","at":"play / laundry / floor 0 / touch","v":1793668083000,"ua":"Mozilla/5.0 (iPhone...","s":"where in the code"}
```

`at` is what they were doing, then which floor and whether they were on a touch screen; `ua` is
their browser and device; `v` is which version of the game they had, in milliseconds since
1970, the same date as "Updated ..." on the title screen; and `s` lists the code they were in, with line
numbers. It doesn't say who it was.

A script that wouldn't load at all reads like `js/chess.js would not load. First try: js/maps.js, HTTP 503`.
The page first fetches every script at once, and if one doesn't come it loads them one by one
the ordinary way, so the report names the file that stopped each try. After "First try", `HTTP` and
a number means the site answered with an error. Anything else (`Load failed` on an iPhone, `Failed
to fetch` on Chrome) means the browser couldn't reach the site at all, which is usually their
connection, and "The browser says it is offline" on the end means it knew.

A browser sends each different error once, and at most five
a page load, and the server logs at most 60 a minute. For a quick look, open
https://play.haakonlife.com/status: `problems:3` on the end of the first line is how many have come in
since the server last restarted. Only the hosted copy with nothing after a `#` in the address
reports anything, so your own testing doesn't show up. Errors go to the browser's console
either way.

## Coworker games

Some coworkers have a game for you. Walk up to them and press A:

- **Damir** (office 108, with the lights off): if you dare, he cuts the power,
  and you have to find three fuses with only a flashlight while shadows creep
  closer whenever they're out of the beam. A thumbstick (on a phone's screen or a
  controller) walks and aims any way you push it, as fast as you push it.
- **Richard** (office 122): say yes to test your air handling knowledge in a
  turn-based duel where you and Richard each pick a move and the winner knocks
  1 off the other's 3 HP. Fan Gust beats Coil Freeze, Coil Freeze beats Damper
  Block, and Damper Block beats Fan Gust.
- **Patrick** (office 171, the one with the disco floor): a dance-off. Arrows
  rise up four lanes in time with the office's rave tune, and you hit each one
  as it reaches the top: 2 points spot on, 1 close. It goes on until your fifth
  miss, the arrows coming thicker and, from the fourth set of 4 bars, the timing
  stricter each set. Patrick's score, somewhere from 25 to 64, shows dimmed under
  him. Beat it and he calls the whole office in for a few seconds of dance party.
- **Nathan** (office 115): grab the trophy he names off his crowded shelf
  before the sweeping hand runs away with you.
- **Wade** (2nd floor, office 137): a nine-hole putting grudge match.
- **Kiki** (Reception): guess how many sweets are in the candy jar, closer than
  she does, over 3 rounds. A round where you're both equally close goes to
  nobody, and if no one wins 2 rounds it's a draw and you play again. The first time you talk to her she hands you her Employee of the
  Month list instead (see below); after that she offers the bet.
- **Jhonna** (office 118): fill in her Manulife dependant forms, at last.
- **Nik** (2nd floor, office 106): he taught his younger brother Dmitriy
  everything about being a chef, and shows you at the wok. Toss the stir-fry
  with Space and slide the wok to catch it. Food cooks in the wok (faster over
  the flame) but scorches if you don't keep it moving. Serve more than Nik's 4
  dishes in a minute. The leaderboard counts the pieces of food you plate, so
  every piece you drop counts against you there.
- **Dmitriy** (2nd floor, cubicle 173): says he ran the line, not Nik, and
  tests your knife skills. Carrots slide under the knife, the first five each
  faster with more lines; chop on the dotted lines, for 3 points spot on, 2 close
  and 1 sloppy. A missed line or a cut with no line is a botch, and after the
  fifth carrot each one gives you less leeway, until your third botch. Beat his 70.
- **Joe** (2nd floor, office 146, with the Lego shelf): a Lego brick battle.
  Falling bricks on two baseplates, you against Joe, with the same bricks in
  the same order. Clear 2 or more rows at once to push grey bricks up under
  Joe (2 rows send 1, 3 send 2, 4 send 4, and a T-spin sends 2 for 1 row and 4
  for more); his clears do the same to you. Your bricks reaching the top loses.
  Left/right move, Up turns, Down drops faster, Space (A) drops straight down and
  X or Shift (B) holds a brick for later: you get back the one you were holding, or
  the next one, and can't swap again until that one has landed. Enter or Esc (START)
  brings up the menu, which stops the game and hides the bricks, but not against
  another player. A brick that's landed waits half a second before it sticks, even
  with Down held, and moving or turning it starts that again (up to 15 times a row),
  so you can spin one in under something. It only turns clockwise.

  The points are the usual modern ones for falling bricks (tetris.wiki's Scoring
  page), times the speed you're at (1 to 10):

  | | No rows | 1 row | 2 rows | 3 rows | 4 rows |
  | --- | --- | --- | --- | --- | --- |
  | Plain | | 100 | 300 | 500 | 800 |
  | Small T-spin | 100 | 200 | 400 | | |
  | T-spin | 400 | 800 | 1200 | 1600 | |
  | Leaving the baseplate empty, on top of that | | 800 | 1200 | 1800 | 2000 (3200 back to back) |

  Four rows, or a T-spin that clears something, is worth half as much again straight
  after another one (back to back: only a plain 1, 2 or 3 rows breaks it). Each clear
  in a row after the first adds another 50. Holding Down is 1 point a row and dropping
  straight down 2, whatever the speed. A T-spin is a T that was turned into place with
  three of the four corners round its middle taken; it's a small one if one of the two
  beside its point is free, unless it got there by the last, biggest of the jumps in
  `KICKS`. The turning is the Super Rotation System.

## Linda's list

One of the lockers in the **fitness room** is open a crack. Inside is a list
left by Linda, the ghost in the rack room: 7 things she never got round to,
picked at random from about 20 each time you take it (beat the TV at Pong, win
100 spring rolls off Cody, fix Damir's lights, and so on). Read it any time
from the Start menu; each task crosses itself off when you do it. Linda has
new things to say once her list is done. The list isn't saved: every visit
starts fresh. It never includes a Halloween or Christmas game, and nor does
Employee of the Month, even though the Halloween games can still be played after
Halloween.

Linda also lost her **red stapler**. It turns up on a different desk, counter,
shelf or table every visit, and Linda drops hints about which room. Finding it
or finishing the list makes the air feel a little lighter; do both and go and
see her, and she's finally free: she rises up a beam of light and floats away.

She leaves a white **ghost mask** behind, the first time. It's one of your head things in the
character editor from then on, on any device, since the leaderboard says you've done it: everyone
on the `linda` board gets one as they come in, including the people who set her free before the
mask existed. The editor tells them it's new, and so does a message as they walk in. Whoever is 1st on the board (most times, with the
first to get there ahead in a tie) wears it haunted, with little ghosts going round their head,
for as long as they stay there. It's the same one choice in the editor either way: it just looks
grander when they wear it. Other players see all of it. A costume hides it, and as a head thing it
can't be worn with another one, like the Office Champion's crown.

## Employee of the Month

Talk to Kiki at reception and she hands you a list of the coworkers who could
use a hand (anyone you've already beaten comes pre-ticked). Like Linda's list,
you can read it from the Start menu and each one ticks itself off as you win.
Beat them all and Kiki names you **Employee of the Month**, with your picture on
an easel by the front entrance and the name you entered at the start. Like
Linda's list, it isn't saved.

She gives you a **ribbon** to go with it, the first time: a blue rosette, under EXTRAS in the
character editor, pinned over whatever shirt, sweater or overalls you've got on (not a costume).
Like the ghost mask, it's for everyone on the `eotm` board, whenever they did it. Whoever is 1st
there (most times, with the first to get there ahead in a tie) wears it in gold, and it sparkles,
with the same one choice in the editor. Anyone earning it from the board is told the same way as for the mask.

- **Nathan** (office 115): grab the trophy he names off a crowded shelf, before the sweeping hand runs away with you (get 8)
- **Wade** (2nd floor, office 137): a nine-hole putting grudge match (win 5 holes)
- **Kiki** (Reception): guess how many sweets are in the jar, closer than she does (win it)
- **Jhonna** (office 118): her Manulife dependant forms, at last (tick 15 fields)
- **Richard** (office 122): his air handling duel (win it)
- **Damir** (office 108): fix the lights in his dark office
- **Patrick** (office 171): out-dance him in his dance-off
- **Nik** (2nd floor, office 106): out-cook him at the wok
- **Dmitriy** (2nd floor, cubicle 173): pass his knife skills test
- **Joe** (2nd floor, office 146): win his Lego brick battle

## Halloween

All through October (by your device's date) the office does Halloween:

- After your name you pick a **costume**: Clown, Vampire, Skeleton, Witch, Pumpkin,
  Mummy, Haakon Fan or SDG Sign. You wear it all game, and the game remembers it.
- A note at the entrance sends you to the downstairs boardroom (114), which is
  decorated. Press A on any **boardroom chair** to start the party.
- The lights dim, the doors shut, and Lam, Linda and eight coworkers picked at random
  turn up in costume. Talk to them to hear about their outfits.
- While the party is on there are five **party games** around the room (and the
  boardroom's usual games, the fan, coil, dampers, fridge, TVs and games console, are switched off):
  - **Tub of water** (bottom-left corner): bobbing for apples. Slide along the tub and
    dunk when an apple is under you. Golden apples are worth 3; a rubber duck costs 2 seconds.
  - **Toilet rolls** (top-left corner): mummy wrap. Alternate left and right to wrap a
    coworker faster than the other team, but mash too fast and the paper tears. Every wrap
    in a row loosens the paper so it takes a faster pace, and a tear starts it stiff again.
  - **Pumpkin on the counter**: pumpkin carving. Remember the face, then carve it one
    feature at a time. One wrong cut and the knife slips.
  - **Candy bowl** (on the table, door side): trick-or-treat catch. Sweets in the bag;
    spiders, toothbrushes and dropped sweets are strikes. Three and you're out.
  - **Bookshelves** (by the doors): ghost in the cupboard. Press the arrow for the
    cupboard a ghost pops out of, before it floats off. Leave Linda alone.
- Talk to **Lam** when you're ready for the **costume contest**: three coworkers walk
  the catwalk, then you strike pose after pose, the ring closing faster each time. Press the
  arrow shown as the ring closes onto the mark (5 spot on, 4 close, 2 near); a wrong arrow or
  a late one is a miss, and your turn ends on the third (the pumpkins top right). Three judges
  then score you out of 10 each, from your score (about 60 gets a 10), and the cards decide the
  contest. Your score goes on the leaderboard.
- Then it's "Happy Haakon Halloween", and you're back by your chair with the office
  as it was. Sit down again to run the party again.

The rest of the year a **jack-o'-lantern** sits on the left end of the reception desk.
Press A on it to pick any of the five party games or the costume contest, without the
party (each has a little picture beside its name, from `PARTY_ICONS`). For the contest you change into the costume you last picked (the Clown if you
never picked one), and back again afterwards. The scores go on the same leaderboards.

The costumes are drawn in `COSTUME32` in `js/art.js`. What people say about their
costume is `COSTUME_LINES` at the bottom of `js/people.js`, and anyone in `PEOPLE` can
have a `halloween:` line of their own.

## Christmas

From November 27 to December 31 (by your device's date) the office does Christmas:

- Strings of lights run along the walls on both floors, at the Kingston plant and in
  Cody's casino; the exits have wreaths, and so does the wall beside each of the office's
  doors; the potted plants have baubles; and there's a tree by the front doors in
  reception and in the plant's reception, and a gold tinsel one in the casino (press A on
  any of them). Mistletoe hangs over the doors into the lunch room, the boardroom and the
  meeting rooms, stockings hang off the front of reception's desk, poinsettias sit along
  the counters, the candy table has candy canes and the lunch room has a gingerbread
  house. At the plant the finished units waiting in shipping are tied up in red ribbon
  with a bow on top, and in the casino so are the slot machines.
- After the character editor you pick an **ugly Christmas sweater**: Gingerbread,
  Reindeer, Snowflakes, Xmas tree, Candy cane, Santa suit, Snowman, Moose or Ho Ho HVAC (or
  NONE, for the shirt you made). It goes on over your look in place of your shirt (your
  hair, head thing and pants stay), and you wear it all game, indoors and out.
  Other players see it, and the game remembers it. About half your coworkers come in
  wearing one too (a random half each time the game loads, separate from who wears one
  out in the parking lot).
- **The Santa hat**: the first time your name comes in over Christmas, you're given a **Santa
  hat**. It's marked as new in the character editor, and as you walk in a message from everyone at
  Haakon shows you wearing it and asks whether you want to put it on now. From then on it's one of
  your head things in the character editor, for good (not just at Christmas). It belongs to your
  name, not the browser: being given it sets your `santa` number in the database to 1 (see
  "Special items"), so typing the same name on another phone or computer brings it with you, and
  you're only told once. A name whose number is 0 isn't given one.
  It's alive when you walk: the tail streams out behind you, or swings from side to side if
  you're going up or down the screen, and swings back and settles when you stop. The pom-pom
  and the gold bell on the end of it hop with each step, the bell glints and jingles every other
  stride and when you turn, and little snowflakes shake off it and drift down behind you. Other
  players see all of that, but only you hear your own bell. It's `santaStep` and `santaTail`. In a
  mini-game, which only draws your 32 x 32 picture, it's a still hat with the bell on it.
- **Christmas Day**: from December 25, the present under reception's tree that rattles has a
  tag with your name on it. Press A on the tree to open it: it's the **tangled lights**, a sweater in
  your shirt colour knotted up in Christmas lights, and it asks whether you want to put it on now. From
  then on it's one of your shirts in the character editor, for good. Three big bulbs, red, yellow and
  blue, hang across your chest on a dark green wire, with your sweater showing round them, the wire
  running down your arms and a ribbed hem. They blink like real lights: as you walk the colours chase
  along the string and down the cord, when you stand still they fade slowly in and out one after
  another, and every 10 to 25 seconds the whole lot cuts out and stutters back on. Each lit bulb
  throws a soft pool of its colour on the floor round your feet, and has a little halo of its own. In
  the dark (Damir's office, the rave, or a lair with its lights low) the pool is bigger and the
  bulbs shine through. The cord, a thin wire not quite a tile long with one more bulb on it and a
  plug on the end, trails along the floor behind you, stopping where you stop. Other players see
  all of that. In the character editor the bulbs fade in and out with no glow, and in a mini-game,
  which only draws your 32 x 32 picture, it's the sweater with the bulbs all on and no cord. Nothing goes over it: an
  ugly sweater doesn't cover it, so you aren't asked to pick one while it's on, and it goes over the
  bib of a pair of overalls. Having been given it by hand doesn't open your present for you: it's still
  there until you do. Before the 25th the presents just say not to open them, and after the 31st the
  tree is gone, so this is the one Christmas item you can miss. It's `openPresent`, `lightsCord`,
  `bulbLevel` (the blinking), `lightsTwinkle`, `lightsFloor`, `lightsHalo` and `lightsInDark` in `js/game.js`, and
  `SHIRT32.lights` and `BULBS` in `js/art.js`.
- The music changes too: indoors the office tune gives way to Deck the Halls, outside
  it's Jingle Bells, and out on the ice a slow skating waltz.
- The first time your name comes in during that year's Christmas event (remembered in this
  browser), a welcome note lets you know the office is decked out and points you out to the
  parking lot through the fitness room's side doors.
- The fitness room's side doors (on its left wall) open onto the **parking lot**, a map
  of its own in the same pixels as the office: snow falling, lights strung round the rink,
  the office's brick front along the top, a rink running down the middle, and room to
  spare all round. Walk back into the doors to go inside again.
- **Skating**: step onto the ice and you're on skates, and skate the way you do in
  hockey. Push to pick up speed (up to twice walking pace), turn and you lose some (turn
  right round and you brake first), let go and you glide on, slowing down little by
  little until you come to a stop (about 10 tiles from full speed). The boards stop you
  dead.
- **Out in the snow**: anyone walking through the deep snow (the park east of the lot,
  not the plowed lot itself) leaves footprints, which the falling snow fills back in over
  a minute and a half. **B throws a snowball** the way you're facing; it flies about eight
  tiles and bursts on whoever or whatever is in the way. A coworker you hit turns round
  and says something, and more often than not throws one back at you, and every so often
  two of them start a snowball fight of their own. Get hit and there's snow on your screen
  for a moment. Press A facing a clear patch of deep snow and you can lie down and make a
  **snow angel**: you go over backwards, sweep your arms and legs three times and get up,
  and the angel stays behind you for a few minutes. Other players see your snowballs and
  snow angels and you see theirs (a snowball hits whoever it hits on each screen, so a near
  miss can look different to the person it missed). It's "out in the snow" in
  `js/game.js`, drawn by `drawYard`, the arms and legs you sweep are lifted off your own
  picture (`limbsOf`), and the snow angel's shape is `ANGEL` in `js/lot.js`.
- **Reindeer**: four of the eight (`REINDEER` in `js/people.js`), picked at random each time
  the game loads, are loose in the deep snow between the hot chocolate stand and the fire
  pit. They stroll a few tiles at a time, stop and look around, and leave hoofprints. Walk
  up to one and press A for a line about what it's up to (`REINDEER_LINES`). Hit one with a
  snowball and it bolts, away from whoever threw it. They aren't dogs, so there's no catch
  and they aren't on the frisbee leaderboard. Like the coworkers out there, they're only on
  your own screen, so other players see them somewhere else. It's "the reindeer and the elf"
  in `js/game.js`, and the pictures are `renderReindeer` in `js/art.js`.
- **The elf** runs around everywhere east of the rink, carrying a candy cane nearly as tall as he
  is. He stops for a moment every few tiles, comes back toward you if he's got far away, and
  takes off if you get within a few tiles, so it's no good chasing him. Walk up to him anyway
  and he'll tell you it'd take a snowball. Hit him with one and he sits down dazed for 7
  seconds, seeing stars, with the candy cane in the snow beside him. Press A on him then and the
  **candy cane** is yours, the size of a walking stick: it's one of your extras in the character
  editor from then on, for good, held in one hand and in your picture, so it comes with you into
  mini-games too. It swings as you walk, like a walking stick: planted out in front on one stride,
  lifted off the ground on the next. He carries on without it. After that he only tells you you've already taken everything he has. If you've been
  given a candy cane by hand, he still has one for you to win, and the message that goes with it.
  His lines are `ELF_LINES` in `js/people.js`, and the pictures are `renderElf` in `js/art.js`.
- Eleven coworkers, picked at random each time the game loads, have gone out there and
  stand around the lot: one minding the gate in the rink's boards, at the fire pit, the
  hot chocolate stand, a car, the snowman and the big spruce, and two pacing along the
  rink's boards. About half of them have an ugly Christmas sweater on (a different one
  each, picked afresh each time too). The ice is all yours. Anyone with a part to play indoors (the Employee of
  the Month list, Lam, Linda, Jenn, Cody, Zin, Eugene) stays in. The hot chocolate
  stand pours as many as you like (or you can work it: see the winter games below).
- **Winter games**: walk up to these around the lot and press A. Each has its own
  leaderboard, on a Christmas page of the Hall of Fame.
  - **Chopping block** (the east end of the woodpile): split each log down the crack
    across its top in 60 seconds. Arrows slide the axe over the crack; hold A to heft it
    and let go to bring it down. The higher it goes the harder it lands, but the more it
    sways, and it sinks again if you hold it up too long. Each log wants a swing between
    the two gold marks on the power meter (higher for bigger logs; the bar goes green
    there). Too soft and the axe sticks: mash A to work it free, then let go a moment
    before the next swing (mashing never starts one, and nor does a quick tap). Too hard
    (the bar goes red) and the log splinters and doesn't count. A swing off the crack
    only opens the crack up a little, and a knot bounces the axe off. The logs get bigger
    and your arms more tired as you go.
  - **Fire pit**: five marshmallows, 20 seconds each, each scored out of 100 for being
    golden brown all the way round. Up and down raise and lower the stick (lower is
    hotter), left and right give it a quarter turn, and A takes it off to eat. The side
    facing the fire toasts fastest, the two beside it a little, the top hardly at all;
    the circle on the right shows the marshmallow end on, with the bottom side facing the
    fire. The fire never holds still: it keeps dying down and building up again (the heat
    meter on the left follows it), and now and then it crackles and flares right up. Let
    a side go black and the marshmallow catches fire: blow it out with A, quick, or it's
    charcoal.
  - **Big spruce**: 60 seconds to deck the tree off a ladder that has seen better days.
    Down at the bottom, left and right carry the ladder along the tree; up and down climb
    it. Your hand goes to any branch tip in reach (the twinkling ones), and holding A hooks
    a decoration on: +10 on the bottom tier, +20 on the middle, +30 on the top. You get
    whatever the box hands you (it's in your hand), and it's worth half next to one the
    same: the points beside the tip go orange, with the one it matches ringed in red, so
    you might want a different tip. The star is +100, from the very top rung, but wiring it
    on takes about a second and a half and shakes the ladder harder and harder as you go:
    let go of A and you start again, once it's settled. Left and right lean the ladder, so
    you can reach further without going all the way down to move it. Lean far enough and it
    comes up on one foot and creaks; past the tipping point (a red **!** over your head,
    and it comes sooner the higher you are) it stops pulling back and starts going over by
    itself. Lean back hard straight away and you might save it. If not, you land in the
    snow, the clock keeps running, and up to three of the nearest decorations come off and
    smash (you lose what they earned, and those tips can be hung again; the star stays
    on). Climbing rattles the ladder, and
    gusts of wind blow it about, more the higher you are: the snow streaks across and a
    message warns you just before each one hits, and they get stronger as the minute goes
    on. Each one you hang on the same trip up the ladder makes the next worth one times
    more (**x2**, **x3** and so on, shown beside your score, and that goes for the star
    too, so keeping it for the end of a long climb can be worth hundreds), back to x1 when
    you touch the ground, fall, or hang one next to one the same. Hang every tip and the
    star before time's up and each second left is worth 20 more. At the end you climb down, carry the ladder out of the way and the lights come on,
    from the bottom of the tree up.
  - **Snowman**: roll the bottom, then the middle, then the head, in 60 seconds. A ball
    picks up the fresh snow it rolls over, leaving bare ground behind, and slows down as
    it grows; A stands it where it is and starts the next one. Then they're stacked, and
    you're scored on how tall your snowman stands, in centimetres. A ball has to be
    smaller than the one it goes on or it rolls off (the next one goes on whatever is
    still standing). You judge the size you're rolling by eye: you're only told how big
    a ball is once it's stood up, and the top of the screen keeps the size to beat.
  - **Hot chocolate stand** (WORK THE STAND): coworkers line up with their orders for 90
    seconds. Hold A to pour up to the red line on the mug (the last of the stream still
    falls after you let go), then Left drops in a marshmallow, Up adds whipped cream,
    Right a candy cane, and Down hands it over. The right toppings earn a star, and the
    fill earns two more if it's spot on (one if it's close). Pour over the rim and you
    start a new mug. Keep anyone waiting too long and they walk off; three walk-offs and
    the stand shuts.
  - **Snowbanks**: a snowball fight against five coworkers, behind three forts across the
    lot and two further back, for 90 seconds or until you've been hit three times (the
    hearts beside your hits are what you've got left: one goes each time). Left
    and right move you along your wall; A throws straight up the lot, hitting whoever is
    standing up at a fort as it passes (the near forts stop it). Holding Down ducks
    behind your wall, where nothing can hit you, and packs another snowball (you hold
    5). They pop up, wind up and throw at where you're standing, with a mark on your wall
    where each will land, so duck or get out of the way. More of them pop up at once, and
    they throw faster and straighter, as it goes on. To have a snowball fight with another
    player instead, challenge them (see **Playing together**).

  They're in `js/game.js` after `yardTalk` (ChopGame, MallowGame, SpruceGame, SnowmanGame,
  CocoaGame and SnowballGame), and `YARD_GAMES` says which prop starts which.
- **Humbug Sweeper**: from the day Christmas first starts (`SEASON_FROM`, November 27 2026)
  every office computer has an icon for it on its desktop, **Humbugs**, and it stays there
  for good, all year round, after the holidays are over.
  Humbugs (grumpy little green gremlins out to spoil Christmas) are hiding under a field of
  snow. Each time you come in you pick how big: **Small** (9 by 9 with 10 humbugs, on bigger
  squares), **Medium** (16 by 16 with 40) or **Full** (30 by 16 with 99). It starts on the
  one you last played, or on Small your first time, and CHANGE SIZE on the Enter / START menu
  brings the choice back up. Open a square and it shows how many humbugs are in the eight round
  it; if there are none, those all open too, and so on out. Plant a **candy cane** on a
  square you know has a humbug under it (the counter on the left is how many canes you've
  still to plant). Open a number that already has that many canes round it and the rest
  of the squares round it open in one go. The first square you open never has a humbug in
  it or next to it. Open every square without a humbug and Christmas is saved; open one
  with a humbug and it's spoiled. It's all played with the arrows, the D-pad or a
  controller's D-pad (no mouse or tapping, so the times are fair between a computer and a phone):
  they move the cursor, the square with the blinking border (hold one and it keeps going), A opens
  and B plants or picks up a cane.
  Pick NEW BOARD from the Enter / START menu for a fresh field. The clock runs
  from the first square you open to the last, by the real clock, and doesn't stop for the
  menu. Only **Full** counts: your quickest time there, to the tenth of a second, goes on the
  **HUMBUG SWEEPER** leaderboard on the Christmas page of the Hall of Fame (lowest wins); it
  comes up once you leave the game, with the quickest board you cleared while you were in it.
  Every full field is the same size with the same 99 humbugs, so the times stand up against
  each other all season. Small and Medium are practice: your best on each shows in the game, in
  this browser, and goes nowhere else, on no leaderboard and not on the Christmas Cup.
  **You never have to guess, on any size.** Wherever you open first, you can always work out a
  safe square from what's showing. `SWEEPER.board` in `js/sweeper.js` lays the humbugs at random
  when you open your first square, plays the field the way a person would without looking under
  the snow, and throws it away and lays another if it ever gets stuck, before the clock starts.
  It only uses what a good player looks for: one number at a time, two numbers side by side
  (the 1-1 and 1-2 at the edge of a patch), and the counter. About 1 in 10 random full fields pass,
  which takes a few thousandths of a second. `server/test/sweeper.test.js` checks fields with a
  separate, more thorough solver that tries every way the humbugs could be hiding.
  It's `HumbugGame` in `js/game.js`, with the desktop in `ComputerScreen`.
- **The Christmas Cup**: Humbug Sweeper's Christmas champion. From November 27 to
  December 31 2026 (by your device's date), every full field you clear goes on a second
  leaderboard as well, **CHRISTMAS CUP 2026** (`scores/humbug26`), and that's the one that
  comes up after you play; after New Year's Eve nothing more is sent to it, so it's frozen.
  The cup itself (gold, with candy canes for handles, on a wooden plinth) stands in
  reception, under the Hall of Fame board, from the 27th on and for good. Press A on it:
  over Christmas it says who's leading and offers the standings, and from New Year's Day
  it has the champion's name and time engraved on its plaque, with the final board. The
  champion (1st on the cup's board; on a tie, whoever got there first) wins two things.
  **Humbug antlers**: a great gold rack hung with three of the humbugs you beat, as baubles. They
  swing as you walk and when you turn, glare and blink, and the top one mutters BAH! now and then
  (`humbugBaubles`). The rack goes well outside your tile (see "Head things bigger than a tile"),
  so names and speech bubbles sit higher over it, and in a mini-game, which only draws your
  32 x 32 picture, you just have the bottom of it. **The Sweeper**: one of the humbugs you
  beat follows your path with a broom, kicking up dust, and when you stop it folds its arms and
  huffs (`followTick`, `drawSweeper`). It only ever goes where you've been, so it turns up once
  you've walked far enough to have it behind you. From New Year's Day they're with the champion's
  head things and under FLAIR in the character editor, for good, on any phone or computer with the
  same name: winning sets their `antlers` and `sweeper` numbers in the database to 1 (see "Special
  items"), and nobody else can pick them unless they're given a number by hand. Other players see
  both.
  The first time the champion is walking around after New Year's, a message tells them
  they've won and offers to put them on (once for each name); pressing A on the cup
  offers them too, until they're wearing them. Everyone else, the first time they're
  walking around after New Year's, gets a banner across the top of the screen for eight
  seconds: CHRISTMAS CUP CHAMPION, with the champion's name and time (once in each
  browser). The cup board
  isn't in the Hall of Fame (the all-year Humbug Sweeper board is, on the Christmas page).
  It's "the Christmas Cup" in `js/game.js`.
- **Hockey**: talk to whoever is minding the rink's gate and they'll take you on, one
  on one, three minutes, no goalies. Arrows skate (diagonals too, and you carry on
  coasting when you let go); a thumbstick (on a phone's screen or a controller) skates
  whichever way you push it, faster the further you push. With the puck, tap A to shoot, or hold A to wind up a
  slapshot (harder, but wilder); B sends it the way you're steering (straight ahead if
  you aren't), to bank it off the boards or get it past them. Without it, A is a poke
  check and B a body check, a burst of speed the way you're steering that wears off over
  a second or so: come in hard, head on or from the side at speed, and you knock them
  flat and the puck off their stick; catch them up from behind or from a standstill and
  it's only a shove (which might jar it loose). Either way it dribbles off nearby,
  there for whoever gets to it first, though whoever lost it can't take it straight
  back. Miss and you're off balance for a moment. Each faceoff starts you both 4 metres
  either side of the puck, racing for it when it drops. Enter (or Esc) pauses,
  and you can give up from there. Tied at the buzzer, it goes to overtime, next goal
  wins. You're the yellow ring, they're the red, and whoever has the puck has theirs
  filled in. The ice is 14 by 30 metres, and the view follows the play (mostly the
  puck). If that leaves you off the screen, an arrow at the edge points to where you are,
  with your name on it. The most goals you've
  scored in one game (played to the end, win or lose) go on the **HOCKEY GOALS**
  leaderboard, on the Christmas page of the Hall of Fame.
- **Live hockey**: with a game server, go up to the sign-up booth just outside the rink's
  gate. (Whoever's minding the gate only plays you one on one.) With nothing going, it asks
  what size of game to start: **1 ON 1**, **2 ON 2** or **3 ON 3**. Otherwise it lists every
  game you could join, with who's in it, how many spots are open and, once it's on, the
  score and the time left, and **START A NEW GAME** underneath. There can be any number
  going at once, each with its own lobby and clock. The first one there waits in the lobby, which
  shows each team's spots (YELLOW on the left, RED on the right; in two on two and three on
  three, the numbers go across and then down, with players 1 and 2, who take the faceoffs,
  in the top row) and START
  underneath. Left and
  right move you to the other team, swapping places with whoever's level with you if
  it's full (up and down swap rows with your teammate). Once every spot is taken and
  everyone has pressed start (moving means pressing it again), the puck drops. In two
  on two or three on three, the players there needn't wait for the rest: once at least two
  have turned up and they've all pressed
  start, the computer takes the empty spots five seconds later (unless someone else turns
  up first), playing them as coworkers, the same ones on everyone's screen. Press start
  again to take it back and wait for more players. It's
  the same game as against a coworker, played on the game server: you always shoot up
  the ice on your own screen (the red team's view is turned end for end), your team is
  on the left of the scoreboard, and everyone else has their name over their head.
  Your skater does what you say straight away, even on a slow connection: your screen
  runs the game a little ahead of the server, and if it turns out someone else did
  something different, they slide over to where they really are rather than jumping.
  B with the puck passes to a teammate if there's one the way you're steering. Enter
  (or Esc) brings up a menu but doesn't pause, since the others are still playing.
  Leave partway through (or drop out for more than about 12 seconds) and the computer
  plays your skater for the rest of the game, marked (CPU); if everyone leaves, the game
  is called off and the lobby is open again. Picking a game that's on from the list puts you
  straight onto the ice, in place of a skater the computer's playing, and the others are told
  you've joined. After the final score,
  everyone still there goes back to the lobby, on the same teams, for another.

The rest of the year (outside November 27 to December 31):

- A **small Christmas tree** sits on the right end of the reception desk (opposite Halloween's
  jack-o'-lantern). Press A on it to pick any of the six winter games (wood chopping,
  marshmallows, deck the spruce, snowman, hot chocolate stand or snowball fight), each with
  a little picture beside its name (`WINTER_ICONS`). The scores go on the same leaderboards.
- The **parking lot** stays open through the fitness room's side doors, but all the snow,
  falling snow, snowballs, snow angels, Christmas lights, wreaths, Christmas props (hot
  chocolate stand, snowman, big spruce, fire pit, benches, woodpile and snowbanks), coworkers
  and critters are gone: it's green grass, clean cars and green pines, with the office tune
  playing.
- The rink is a **concrete hockey rink** ("Hockey Rink") rather than ice: walking onto it
  walks normally without skates or gliding. The **sign-up booth** beside the gate still starts
  live multiplayer hockey, and a **small sign** beside the gate starts a one-on-one hockey
  game against a coworker.

The parking lot is painted by `js/lot.js`, in the same pixels as the office: 16 to a tile
(32 at double resolution), a 2-pixel outline round everything and the light from the top
left. It's laid out from the Parking Lot's rows in `js/maps.js`, so moving a car or a lamp
post there moves it here too. It's all painted once, the first time you go out. Everything
lying flat or no taller than its own tiles goes on one big picture (the snow or grass, the
asphalt, the office, the rink, the cars), and anything you can walk behind (the lamp posts,
the trees, the sign-up booth, and at Christmas the snowman, the hot chocolate stand and the
flames, or the small 1v1 sign the rest of the year) is a picture of its own that `drawYard`
in `js/game.js` sorts in with the people by where their feet are. At Christmas it's dusk out
there, with the windows, lamps and strings of lights all on, and snow coming down; the rest
of the year it's daylight, with green grass and a concrete rink.

Everyone is drawn with the same sprites as in the office, each placed from where they
really are, to the nearest real pixel, and on the ice they're on skates (`onSkates` paints white boots and steel over their feet). Coworkers
look just as they do in the office, in the colours they already have (`js/people.js`).
Players wear just what they made in the character editor, with their ugly sweater over the
top. The sweaters are `SWEATERS` and `SWEATER32` in `js/art.js`. What they say out there is
`CHRISTMAS_LINES` at the bottom of `js/people.js`, and anyone in `PEOPLE` can have a
`christmas:` line of their own. The rink's layout is in `tools/build_maps.py`.

The hockey game's rules, skating, puck and the coworker you play against are in
`js/hockey.js`, which only works out what happens (`js/game.js` reads your keys into it,
plays the sounds and puts up the score, and `drawYard` draws it). It's
the same every time from the same seed and never reads keys or draws, so the game server
runs it as it is for live hockey (`server/tables/hockey.js`, drawn by `LiveHockey` in
`js/game.js`), and a game saved part way through (`save()`, `load()`) carries on exactly
the same, which is how each browser runs a live game ahead of the server. The
coworker reads the play a few ticks late, skates a little slower than you, goes round you
rather than shooting into you, and sees a check coming about half the time.

Players on a copy from before Christmas existed can't tell the parking lot from the
ground floor: until they reload, someone outside shows up on their ground floor at
the same x and y.

## Shortcuts

Add these to the end of the address (after `index.html`) and press Enter. They work on
haakonlife.com too, but anything after a `#` makes it act like a copy on your own computer:
nothing gets saved for real, and you're in the `test` world, away from live players (see
**Leaderboards**).

**Halloween outside October**

- `index.html#halloween=1`: the whole game with Halloween switched on, from the title
  screen: character, name, costume picker, then the party waiting in the boardroom.
- `index.html#play&halloween=1&party=1`: skip straight to the boardroom party.
- `index.html#play&halloween=1&game=contest`: skip straight to the costume contest.
- Add `&costume=witch` (or `clown`, `vampire`, `skeleton`, `pumpkin`, `mummy`, `fan`,
  `sdg`) to a `#play` link to pick what you're wearing.
- `#halloween=0` switches it off during October (and puts the jack-o'-lantern on the
  reception desk).

**Christmas outside its dates**

- `index.html#christmas=1`: the whole game with Christmas switched on.
- `index.html#play&yard=1`: start outside the parking lot's doors (add `&christmas=1` or `&christmas=0` to pick the season).
- `#christmas=0` switches it off during the holidays (puts the small Christmas tree on the
  reception desk and turns the parking lot into its year-round concrete-rink version).
- Add `&champion=Ada` to make the Christmas Cup's season over with Ada as its champion (add
  `&name=Ada` to be Ada, and you're told you've won and offered the humbug antlers and the
  Sweeper, for this visit only; any other name sees the banner instead).
- Add `&xmasday=1` to make it Christmas Day (the present under the tree can be opened), and
  `&santahat=1` to have the Santa hat for this visit. Add `&look=m100a00000000` to be wearing it,
  and walk around to see the tail swing. A `#play` address skips the name screen, so it's never
  given the hat by itself: to see that for real, use `#christmas=1` and come in through the title.
- Add `&unlock=santa` (or `candycane`, `lights`, `ghostmask`, `ribbon`, `cup`, `champion`, `slippers`, `pophat`, `lair`, `lairpiece`, or several with commas) to a
  `#play` link to bring up the message you get when that becomes yours, with the picture of you in it.
  Add `&have=candycane&look=m20000000300` to be holding the candy cane, and `&have=lights&look=m20008200000`
  to be in the tangled lights (add `&visit=ada` too to see them shine in a lair with the lights low).
- Add `&sweater=moose` (or `gingerbread`, `reindeer`, `snowflake`, `tree`, `candycane`,
  `santa`, `snowman`, `hvac`, `none`) to a `#play` link to pick your ugly sweater, and
  `&sweaters` to open the sweater picker. In October add `&halloween=0` too, or you're in
  a Halloween costume instead.
- `&keys=up:30,b:1` holds each key for that many ticks in turn as the game starts (a key
  name that isn't one, like `wait:60`, just lets time pass), and `&freeze` then holds
  everything still (still drawing): for a screenshot of a snowball in mid-air, say, or a
  snow angel.

**Double resolution**

The screen is drawn at twice the resolution (640 x 480 pixels for the same 320 x 240
view), and every person and animal is drawn at 32 x 32: your character (`renderLook` in
`js/art.js`: the head and face `HEAD32`, the hairstyles `HAIR32`, head things `HAT32`,
shirts `SHIRT32`, pants `PANTS32`, extras `EXTRA32` and ugly Christmas sweaters `SWEATER32`), the coworkers
(`renderSprites`: the same parts, short hair, shirt and tie and trousers for a man, long
hair and a blouse for a woman, in their own colours), the dogs and the cat
(`renderDog`), and the Halloween costumes and ghosts (`COSTUME32`, `GHOST32`). The
office is drawn at 32 x 32 too (`renderFloor`, "the office at 32 x 32" in `js/art.js`):
the floors (carpet, reception's stone, white tile, wood, concrete, the casino's carpet),
walls, doorways, desks and counters and cubicle partitions (a desk's outline is worked
out from its whole shape, so its corners join up cleanly), and the things standing on the
floor (`OBJ32`: chairs, plants, monitors, papers, the copier,
printer, fridge, sink, toilet, recycling, shelves, cupboards, the microwave, the coffee
machine, candy and boxes; the fitness room's treadmill, punching bag, washer, dryer, lockers,
lat pulldown, dumbbells, ball, trophies and showers; the HVAC kit and tech: the fan, coil,
dampers, electrical panels, server and computer racks, engraver, parts shelves, junk and
floor parts, and the plant's forklift; the casino's slot machines; the Secret Lair's lamps and the chair
turned the other ways), the Secret Lair's keepsakes (`DECOR32`) and rugs (`RUGS32`), and the things drawn by
code (`PAINT32`: exits, the elevator, stairs, TVs, the Hall of Fame, the putting green, the
squat rack, railings, curtains, the stretcher and Joe's Lego shelf and desk; the plant's
work tables are drawn as desks; the plant's finished units, keeping their layouts, with the
32 x 32 parts `ahu32`, and the casino's card tables). The things the game draws over the
office itself are at 32 x 32 too (`PROPS32` in `js/game.js`): the desk phones, the panels'
lights, the portal, the stapler, the cookies, the Employee of the Month easel, the
jack-o'-lanterns and bats, the Christmas Cup, the Christmas lights, wreaths, trees,
stockings, mistletoe, poinsettias, candy canes, the gingerbread house and the ribbons and
bows, and the Halloween party's bunting, cobwebs, spider, candy, candles, apple tub, toilet
rolls and the rest.
The text is drawn with smoothed letters (`FONT.glyphs2` in `js/font.js`), and the
mini-games are laid out in the same 320 x 240 view, with their finer detail drawn by `fine()`
(a rectangle that can be half a pixel across), `fineDisc()` and `roundBox()`. That goes for
all of them: the locker, Linda's and Kiki's lists, the Employee of the Month certificate, coffee, paper toss,
the copier, lunch, candy, lights, punch, treadmill, squat, golf, snake, pong, fan, coil,
dampers, filters, parts, patch panel, CPR, engraving, pulldown, balance ball, battle, front
desk, paper jam, laundry, forms, Nathan's trophies, wok, carrot, Wade's golf, dance, dark, Lego,
candy jar, poker, blackjack, slots, forklift, paint, the costume contest and the Halloween
games (bob, mummy, carve, treat, ghosts), catch, Humbug Sweeper, the SDG app and desktop,
the elevator, the winter games, the parking lot and hockey, and the menus and title screen.
Linda's departure keeps its timing and places too, with its beam, streaks and twinkles
redrawn (`freeingLight`).
Anything new is built this way only, with no 16 x 16 version and no lower resolution to fall
back to: lay it out in the 320 x 240 view and its 16-pixel tiles, and draw it as a 32 x 32
picture (a canvas marked `hi: 2`) or with `fine()` and the rest.

A look code, as in `&look=m20000000`, is the body, then the
skin 0 to 7, the hairstyle 0 to 8, the hair colour, the head thing, then the shirt and
pants and their colours.

**Straight into a mini-game**

`index.html#play&game=NAME` skips the title screen and opens that game, for example
`index.html#play&game=punch`. The names:

| | |
| --- | --- |
| Office and lunch room | `coffee`, `cookies` (Jenn's Cookie Showdown), `pinball` (Haakon Pinball), `toss`, `lunch`, `candy`, `chess` and `checkers` (against a coworker; add `&fen=` and a position to start from there), `stack`, `jam`, `desk`, `filter`, `simon` |
| Fitness room | `punch`, `squat`, `run`, `pulldown`, `ball`, `laundry` |
| TVs and computers | `pong`, `snake`, `galaxy` (Galaxy Guard), `ski` (Sales Ski Trip), `deadline` (Deadline), `poker`, `blackjack`, `computer` (the desktop) |
| Boardroom and 2nd floor | `afterhours` (Haakon After Hours; add `&level=2` to start on THE 2ND FLOOR), `signahdm` (the deathmatch's sign-up sheet) and `ahdm` (straight into a deathmatch lobby), both with `&server=`, `fan`, `coil`, `damper`, `parts`, `cable`, `cpr`, `engrave`, `golf`, `build` (Joe's Lego shelf) |
| Coworkers | `dark` (Damir), `battle` (Richard), `dance` (Patrick), `nathan`, `wade`, `jar` (Kiki), `forms` (Jhonna), `wok` (Nik), `carrot` (Dmitriy), `lego` (Joe) |
| Morale Madness | `deck` (MY CARDS), and `cards` (a game). `&deck=` is your deck (`plant`, `sales`, `office`, `engineering` or `starter`, the usual, or a version of your own card, like `youwall`, for the best deck of every card with that and a legendary in it), `&foe=` who you play, `&level=` how good they are (1 to 4), `&first=0` or `1` who goes first, `&seed=` the same deal every time |
| Dogs | `catch`, `dogs` (the dogs' leaderboard) |
| Kingston plant | `forklift`, `paint` (Even Coat) |
| Leaderboards | `board` with `&key=snake` (or any name from `BOARDS` in `js/game.js`), `fame` (the Hall of Fame) |
| Halloween | `contest`, `bob`, `mummy`, `carve`, `treat`, `ghosts`, `hsplash` (the closing screen) |
| Haakon Brawl | `brawl` (the gauntlet; add `&round=` to start a run at that round, for trying the later ones), `signbrawl` (the live sign-up sheet) and `brawllive` (straight into a live fight's lobby, `&stage=` 0 to 2 for a new one's stage), both with `&server=` |
| Haakon Honk | `honk` (on your own), `signhonk` (the live sign-up sheet) and `honklive` (straight into a live game's lobby), both with `&server=` |
| Haakon Grand Prix | `race` (add `&track=` 0 to 4 and `&car=` 0 to 4 to go straight into a race, and `&auto=1` to have the computer drive your car too, for trying the end of a race), `signrace` (the live sign-up sheet) and `racelive` (straight into a live race's lobby, `&track=` for a new one's track), both with `&server=` |
| Christmas | `chop`, `mallow`, `spruce`, `snowman`, `cocoa`, `snowball`, `humbug` (Humbug Sweeper: it asks what size, or add `&field=small`, `medium` or `full` to go straight in), `hockey` (against whoever's minding the gate; add `&yard` to see the rink) |

Plain `index.html#play` skips the title screen and drops you at the entrance. `&naming=1` opens the
name screen instead, for trying the typing (add `&touch` to see it as a phone does), and `&title=1`
the title screen.

**Eugene's phone and the plant**

- `index.html#play&phone=1`: stand at Eugene's phone (`&call=1` answers it too).
- `index.html#play&plant=1`: wake up in the Kingston plant.

**Your Secret Lair**

- `index.html#play&lair=1`: stand just inside your Secret Lair (add `&dir=up` to face another way,
  or `&x=` and `&y=` to stand somewhere else in it).
- `&lair=all` instead has every piece of furniture yours, for this visit, and `&decorate=1` opens
  DECORATE straight away.
- `&lairs=1` opens OTHER LAIRS there, and `&visit=ada` stands you in Ada's lair instead (any
  name, as its key: `&visit=maya_j_`). The test page makes up a few lairs, under some of its
  made-up names (`LAIR_DEMO`): Ada, Grace, Linus and Radia.
- `&unlock=lair` brings up the message you get stepping into your lair for the first time, as if
  you'd already earned three pieces, and `&unlock=lairpiece` the message for one piece earned in
  a game once you've found it.

## Testing

`node tools/check_games.mjs` makes sure every game is hooked up everywhere it needs to be:
it has a shortcut, something starts it, its tile is really on the map, it says what you're doing, its
score has a board and that board is on a Hall of Fame page, and a head-to-head game the server
runs is on the server. It says what's missing and where to add it. The site's deploy runs it
first and won't upload if it fails. If something is missing on purpose (Kiki's jar has no board,
since it's win or lose), it goes in the exceptions at the top of that file with the reason.
The steps for adding a game are in `CLAUDE.md`, which is also where the rules and testing recipes
for working on the game live.

Best scores are saved in the browser, and sent to the online leaderboards when
`BOARD_URL` is set. For testing, `index.html#play&game=punch`
(or `run`, `pong`, `toss`, `stack`, `simon`, `lunch`, `candy`, `squat`, `golf`,
`dark`, `coffee`, `battle`, `afterhours`, `fan`, `coil`, `damper`, `filter`, `snake`, `galaxy`, `ski`, `deadline`, `parts`,
`cable`, `cpr`, `engrave`, `pulldown`, `ball`, `desk`, `jam`, `laundry`,
`forms`, `nathan`, `wade`, `lego`, `wok`, `carrot`, `jar`, `dance`, `party`, `race`, `brawl`, `honk`, `pinball`, `poker`, `pokerlive`, `hockey1`, `hockey2` and `hockey3` (live hockey, with `&yard=1` to be out at the rink), `racelive`, `brawllive`, `honklive`, `ahdm` (the Haakon After Hours deathmatch), `signhockey`, `signpoker`, `signrace`, `signbrawl`, `signhonk` and `signahdm` (the sign-up sheets; all of these from `pokerlive` on need `&server=`), `blackjack`, `build`, `forklift`, `paint`,
`chop`, `mallow`, `spruce`, `snowman`, `cocoa`, `snowball`, `hockey`, `chess`, `checkers`) opens a game straight away. With `chess`, `&fen=` and a position in the usual chess notation starts from there, which is the quick way to try a checkmate or a promotion. It works with `checkers` too, for trying a double jump or a crowning: the ranks from 8 down to 1 written the same way (`M` a black man, `K` a black king, the same in lower case for red), whose turn (`b` or `r`), a `-` and a count of moves since a jump or a man moved, like `7k/8/5m2/8/3m4/2M5/8/6M1 b - 0`.
`&dog=Bella` puts that dog right in front of you; `game=catch` plays catch with it
and `game=dogs` shows the frisbee leaderboard.
For Linda's list, `&quest=1` hands you the list (`&quest=4` with 3 tasks done,
`&quest=done` finished), `&name=Sam` sets your name, and `game=locker`, `list`
or `eotm` opens those screens. `&stapler=found` gives Linda her stapler back,
and `&stapler=near` puts it right in front of you. `&helped=5` counts the
first 5 coworkers as helped, and `&eotm=1` hands you the award, `&kikilist=1` gives you Kiki's list, and
`game=kiki` opens it.
`&havecards=all` or `&havecards=markv,steve` makes those cards yours in the card game, just for that visit, and `&havecards=33` makes the first 33 you can win yours, so that winning one more earns the gold backs (67 for the card crown, 101 for the card storm, 134 for your own card). `&have=owncard&game=deck` makes your own card yours, under YOU, and `&deck=youbruiser&game=cards&look=m100e0000000` (or any other version) gives you a deck with it in, to see it played. `&have=cardcrown&look=m100e0000000` wears the card crown, `&have=cardstorm&look=m10000000030` wears the card storm, and with `&have=goldbacks&game=cards` your cards have gold backs. `&have=ghostmask,ribbon` makes those special items yours for the character editor (`&santahat=1`
the Santa hat), and `&top=linda,eotm` puts you on top of those boards, whoever you are.
`&look=m100c00001` wears the mask and the ribbon, so with `&top=` that's them haunted and gold.
`&crown=1` makes you the Office Champion, in the crown and the star trail, and `&played=1` whoever has
played the most, in the bunny slippers.
`&away=1` brings up "Since you last came in" as if whoever's just above you on each board had
gone past you since last time (it needs `&name=`, or a name saved in that browser).
`&have=antlers,sweeper&look=m100b0000020` wears the humbug antlers and the Sweeper (walk a little for
the humbug to turn up), and `&have=crown,startrail&look=m10090000010` wears the crown and the star trail
without being the champion (`&have=slippers&look=m100000000003`, the bunny slippers). Add `&zoom=2` for a closer look, which is handy for screenshots.

`&zoom=2` starts you zoomed in on your character (1 MID, 2 CLOSE, 0 FAR), as **Zoom** in the
Start menu does, for this visit only.
Away from haakonlife.com, `game=board&key=snake&score=40` opens that board as if you'd just scored 40, sending nothing.
`&halloween=1` turns Halloween on outside October (`&halloween=0` turns it off),
`&costume=witch` (or `clown`, `vampire`, `skeleton`, `pumpkin`, `mummy`, `fan`, `sdg`)
wears that costume, `&costumes` opens the costume picker, `&party=1` starts the
boardroom party (add `&f=0&x=43&y=13` to stand somewhere particular), and `game=contest`,
`bob`, `mummy`, `carve`, `treat`, `ghosts` or `hsplash` opens the contest, a party game
or the closing splash screen.
`&phone=1` stands you at Eugene's phone, `&call=1` answers it, and `&plant=1` starts
you in the Kingston plant.
`&visitor=Alex` puts that visitor in the visitor office, and `&visit=120` has
whoever is there leave through the portal in 120 ticks (2 seconds).

`game=board&key=snake` opens that game's leaderboard without sending anything (`key=pokerlive`
is the live poker table's), and
`game=fame` opens the Hall of Fame (in `tools/test.html` it's filled with made-up rows,
with `&name=Sam` among them on some boards). `game=playtime` opens Warren's PLAY TIME list (made up
too in `tools/test.html`; anywhere else it reads `playtime/test`, as the Hall of Fame's Most played page
does).

To try a head-to-head game on your own, add `&vs=1` with `game=duel`, `jar`, `lego`,
`dance`, `coffee`, `run`, `snake`, `simon` or `golf`. It plays against "Echo", a stand-in who
sends back everything you send a second later (not Pong, chess, checkers or the snowball fight, which need the game server). That's for seeing the screens, not
for a fair game: the score races always end in a dead heat (`&seed=5` deals a
different game).

`tools/test.html` has no other players unless you add `&server=` and a game server's
address (for example `&server=ws://localhost:8080`, see **Game server** below) or `&mp=` and
a database address (for example `&mp=https://haakonlife-d4ef2-default-rtdb.firebaseio.com`).
Then it joins the `test` world like any local copy.

`tools/shot.sh out.png "play&game=snake&ticks=60"` screenshots a game headlessly
(it uses `tools/test.html`, which stubs the audio and can pin `Math.random` with
`&rand=0.4` so a run is repeatable). Add `&sound=1` to keep the sound and the music, for trying
something in a real browser (a headless one can hang on it). In `tools/test.html` the leaderboards show
made-up rows and send nothing (`&score=40` adds you to the made-up rows as if you had
just played). `&board=live` shows the real boards instead, still without sending.

## People

Everyone with an office or cubicle wanders around it. Walk up to someone and
press A (E / Space) to talk. Their appearance and what they say live in
`js/people.js`: set `body` to `'male'` or `'female'`, change the colours, and
add your own `lines`. The starting appearances are random placeholders.

Office 182 on the 2nd floor is the visitor office. The visitors from out of town
take turns in it: about every 45 seconds the one who's there walks into the
portal in the corner and the next one steps out, so you can meet all of them in
one sitting. They come in a different order every time the game is launched, and
nobody leaves while you're talking to them. Their names and lines live in
`VISITORS` at the top of `js/people.js`; add a name there and they join the
rotation.

## Dogs

Eight office dogs wander in and around their owners' offices: Cashew (Walker),
Bella (Desirae), Birdie (Diane), Bandit (Jenn), Louie (Rob), Mocha (Sidney),
Nala (Jhonna) and Frankie (Avery). Kim's cat Felix just sleeps in the middle of her office, and
you can try to play catch with him too. Walk
up to one and press A: it barks, and you can play catch. The dog runs out while
the power meter swings; throw so the frisbee comes down near where the dog is going.
The dog doesn't stop for the throw: it keeps running the same way at the same speed,
and turns back at the edge of the park. The arrows lean on it, to sprint or to skid
round the other way, and A jumps, carrying it on at the speed it left the ground, with
no steering in the air. It goes on until the first frisbee the dog
misses, and every catch makes the next throw harder: more wind, a faster meter, a dog
that's harder to read, faster and slower to turn, and a frisbee that's down sooner. Then you
see the leaderboard of every dog's longest run. (Felix doesn't play: two throws, he
sleeps through both, and that's the end of it.) Names, owners, breeds, colours, barks and running speed live in
`DOGS` at the bottom of `js/people.js`.

## Editing the map

`js/maps.js` is generated. To change it, edit the coordinates in
`tools/build_maps.py` (the legend is at the top of that file), then run:

```
python3 tools/build_maps.py   # regenerate js/maps.js
python3 tools/check_maps.py   # make sure every room is still reachable
```

The Kingston plant is a third map in the same file. It isn't linked to the office
floors, so the checker also starts from where you wake up in the plant. The parking
lot (Christmas) is a fifth, with glyphs of its own (listed in the legend); the
checker starts from its doors too. Cody's casino (the fourth) and your Secret Lair (the
sixth) are lined up with the floor each opens off, and the checker walks into them the way
you do.

1 tile is about 0.1" on the printed plan (roughly half a metre).

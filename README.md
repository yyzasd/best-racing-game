# Ember Ridge GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/yyzasd/best-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/yyzasd/best-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Ember Ridge GP** — an original top-down 2D racing game. Three laps around
the Ember Ridge circuit against three rivals who drive differently: Vex in
the long-nosed dart, Moss in the punchy compact, Iris in the broad-winged
wide-body. Brake early for the Ember Hairpin, slide the tail out for drift smoke, sparks and twin skid marks, ride the glowing cyan boost pads, and stay off
the grass — it dulls your steering and bleeds your speed. The final lap
is called out in gold, and every pass you make gets a shout on screen.

A close chase camera follows your car and looks ahead into the next corner,
pulling back a little at full speed; the start gantry reads EMBER RIDGE over
the chequered line, grandstands full of fans line the start straight and the
hairpin, tyre stacks guard the sharpest apexes, and the countdown
punches in giant 3-2-1-GO numerals over the grid.

## How to play

| Control | Action |
| --- | --- |
| WASD / arrow keys | Drive — up accelerates, down brakes |
| Space | Brake |
| Mouse | Menus and buttons |
| P / Esc | Pause |
| R | Restart the race |
| M | Mute |

The HUD shows your lap (of 3), position, race time, best lap and speed, with
a live position tower and a minimap of the ridge. The field is kept close by
rubber-banding, so the fight for the lead lasts all three laps. Cross the
chequered line after lap 3 and the results table shows every driver's best
lap and total time.

The circuit is a paperclip with a sting: a long start straight, a fast
right-hander up the right side, the tight Ember Hairpin doubling back across
the top, an S through the middle and a sweeping left-hander back onto the
straight — the hairpin and the esses are the braking corners, the straights
are where the boost pads live.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files, all art is drawn
on canvas and all sound is synthesised in the browser with WebAudio.
Screenshots in `screenshots/` are real renders of the game's own code
(staged with `?shot=race|title|drift|finish&seed=7`, see `shots.json`).

## Entry

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with the vendored make.fun
library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=rma1sy1g&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

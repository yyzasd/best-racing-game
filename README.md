# Ember Ridge GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/yyzasd/best-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/yyzasd/best-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Ember Ridge GP** — an original top-down 2D racing game. Three laps around
the Ember Ridge circuit against three rivals who drive differently: Vex in
the long-nosed dart, Moss in the punchy compact, Iris in the broad-winged
wide-body. Brake early for the hairpin, slide the tail out for drift sparks,
ride the glowing cyan boost pads, and stay off the grass — it dulls your
steering and bleeds your speed.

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

# When the Mountain Calls

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/trtglhdry-commits/mountain-calls-20261211/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/trtglhdry-commits/mountain-calls-20261211/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike for the desktop browser. One adventurer `@`
climbs a seeded mountain pass of nine connected regions on keyboard turns.
Each seed sets exactly one quest — recover a relic, break a curse, or drive
out a beast — with a true clue to find, gear (torch, rope, ward-charm) that
gates the dangers, encounters that ask for a real choice, and a pass that
changes on the way back. Death ends the run, and the run reports its outcome.

Play it: `node serve.ts`, then open http://localhost:8080. Move with arrows
or WASD, `.` waits, `E` eats a ration, `B` breaks the curse, `1/2/3` answer
a choice, `P` pauses. `?seed=N` fixes the pass; `?shot=start|play|back|end`
stages a screenshot scene.

`main.ts` hands the game in: it copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the kit's game library.

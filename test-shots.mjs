// Node-only autopilot probe: runs each ?shot scene's staging against the
// real world rules and prints where the run ended, so a stuck or dying
// autopilot can be fixed without opening a browser.
// Run: node test-shots.mjs [seed]
import { createRandom } from './game/src/random.js';
import { createWorld } from './game/src/world.js';
import { stageShot } from './game/src/shots.js';

const seed = Number(process.argv[2] || 1);
for (const name of ['play', 'back', 'end']) {
  const world = createWorld(createRandom(seed), seed);
  const scene = stageShot(name, world);
  const s = world.state;
  console.log(`--- ${name} (seed ${seed}) ---`);
  console.log(`screen=${scene.screen} outcome=${s.outcome || 'none'} turns=${s.turns} hp=${s.player.hp}/${s.player.maxHp} rations=${s.player.rations}`);
  console.log(`quest=${s.quest.type} target=${s.quest.targetName} done=${s.quest.done} clueFound=${s.quest.clueFound}`);
  console.log(`regions visited=${s.regions.filter((r) => r.visited > 0).length} changed=${s.regions.filter((r) => r.changed).length} kills=${s.kills} choice=${s.choice ? s.choice.kind : 'none'}`);
  console.log(`gear torch=${s.gear.torch} rope=${s.gear.rope} ward=${s.gear.ward} at=(${s.player.x},${s.player.y}) region=${s.currentRegion + 1}`);
  console.log(`outcome: ${s.outcomeText || '(none)'}`);
  console.log(`log tail: ${s.log.slice(-4).join(' | ')}`);
}

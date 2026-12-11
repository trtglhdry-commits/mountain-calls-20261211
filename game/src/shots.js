// The screenshot scenes behind ?shot=play|start|back|end. Each one plays
// the real rules forward from a fresh world, steered by an autopilot that
// walks a breadth-first path to its next objective and fights whatever
// stands adjacent, so every frame is what a real run looks like and the
// same seed always gives the same frame.
//
// Objectives, in order: the clue tablet, the three pieces of gear, an
// encounter with a choice, the quest's target, then the walk home.

import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { act, choose, findPath } from './world.js';

const MAX_TURNS = 900;

/** True only while the autopilot is deliberately fighting the beast for
 *  the quest; otherwise it walks past the guardian instead of duelling it. */
let huntingBeast = false;

function monsterNear(state) {
  const p = state.player;
  return state.monsters.find((m) => Math.abs(m.x - p.x) + Math.abs(m.y - p.y) === 1) || null;
}

function nearestItem(state, chs) {
  const p = state.player;
  let best = null;
  let bestDist = Infinity;
  for (const it of state.items) {
    if (!chs.includes(it.ch)) continue;
    const d = Math.abs(it.x - p.x) + Math.abs(it.y - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = it;
    }
  }
  return best;
}

/** One autopilot turn toward `target` (an {x, y} tile). Returns false when
 *  it cannot move at all (then the caller changes plan). A target tile a
 *  monster stands on is approached to an adjacent tile, never stepped on. */
function stepToward(world, target) {
  const state = world.state;
  const p = state.player;
  if (state.choice) {
    choose(world, 1);
    return true;
  }
  if (p.hp <= 12 && p.rations > 0) {
    act(world, { type: 'eat' });
    return true;
  }
  const foe = monsterNear(state);
  if (foe && !(foe.ch === 'B' && !huntingBeast)) {
    const dx = Math.sign(foe.x - p.x);
    const dy = Math.sign(foe.y - p.y);
    act(world, { type: 'move', dx: dx !== 0 ? dx : 0, dy: dx !== 0 ? 0 : dy });
    return true;
  }
  let dest = target;
  if (state.monsters.some((m) => m.x === target.x && m.y === target.y)) {
    let best = null;
    let bestLen = Infinity;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const path = findPath(state, p.x, p.y, target.x + dx, target.y + dy);
      if (path && path.length < bestLen) {
        bestLen = path.length;
        best = { x: target.x + dx, y: target.y + dy };
      }
    }
    if (!best) return false;
    dest = best;
  }
  const path = findPath(state, p.x, p.y, dest.x, dest.y);
  if (path && path.length > 0) {
    const [nx, ny] = path[0];
    act(world, { type: 'move', dx: Math.sign(nx - p.x), dy: Math.sign(ny - p.y) });
    return true;
  }
  // No path: a monster is holding a narrow way. Step toward the target so
  // it comes within reach and can be fought, instead of waiting forever.
  const W = state.grid[0].length;
  const H = state.grid.length;
  let best = null;
  let bestD = Math.abs(p.x - dest.x) + Math.abs(p.y - dest.y);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
    const t = state.grid[ny][nx];
    if (t === '#' || t === '^') continue;
    if (t === '~' && !state.gear.rope) continue;
    if (state.monsters.some((m) => m.x === nx && m.y === ny)) continue;
    const d = Math.abs(nx - dest.x) + Math.abs(ny - dest.y);
    if (d < bestD) {
      bestD = d;
      best = [dx, dy];
    }
  }
  if (!best) return false;
  act(world, { type: 'move', dx: best[0], dy: best[1] });
  return true;
}

/** Walk to `target`, up to `limit` turns. Stops early when `stop` says so.
 *  A return to the tile from two steps ago is a walk in circles — a
 *  chasing monster flips the detour each turn — so the autopilot stands
 *  still one turn instead: the monster closes in and can be fought. */
function walkTo(world, target, limit, stop) {
  const seen = [];
  for (let i = 0; i < limit; i += 1) {
    const state = world.state;
    if (state.outcome) return;
    if (stop && stop(state)) return;
    if (state.player.x === target.x && state.player.y === target.y) return;
    const key = `${state.player.x},${state.player.y}`;
    // A return to the tile from two steps ago, after actually moving away,
    // is a walk in circles — a chasing monster flips the detour each turn.
    // (Standing still while fighting is not a circle: the last tile is the
    // same one.) Stand still one turn instead: the monster closes in and
    // can be fought.
    const cycling = seen.length >= 2 && seen[seen.length - 2] === key && seen[seen.length - 1] !== key;
    seen.push(key);
    if (seen.length > 8) seen.shift();
    if (cycling) {
      act(world, { type: 'wait' });
      continue;
    }
    // A choice opened mid-walk is answered by the next step (option 1)
    // unless the walk's own stop asked to leave it open.
    if (!stepToward(world, target)) act(world, { type: 'wait' });
  }
}

function questTargetTile(state) {
  const q = state.quest;
  if (q.type === 'relic') {
    const it = state.items.find((i) => i.ch === '!');
    return it ? { x: it.x, y: it.y } : null;
  }
  if (q.type === 'curse') {
    const it = state.items.find((i) => i.ch === 'S');
    return it ? { x: it.x, y: it.y - 1 } : null;
  }
  const beast = state.monsters.find((m) => m.ch === 'B');
  return beast ? { x: beast.x, y: beast.y } : null;
}

/** Play the run forward to the quest's target and finish it there. */
function finishQuest(world) {
  const state = world.state;
  huntingBeast = state.quest.type === 'beast';
  // Top up before the fight: a boss met on an empty stomach is a dead run.
  while (!world.state.outcome && world.state.player.hp < 15 && world.state.player.rations > 0) {
    act(world, { type: 'eat' });
  }
  const target = questTargetTile(state);
  if (!target) return;
  walkTo(world, target, 400, (s) => s.quest.done);
  if (world.state.outcome) return;
  if (state.quest.type === 'curse' && !state.quest.done) {
    const shrine = state.items.find((i) => i.ch === 'S');
    if (shrine) {
      walkTo(world, { x: shrine.x, y: shrine.y - 1 }, 60, (s) => s.quest.done);
      if (!world.state.quest.done) act(world, { type: 'break' });
    }
  }
}

function goHome(world) {
  huntingBeast = false;
  // The walk home is the run's climax and the longest leg: give it room.
  walkTo(world, { x: 9, y: 7 }, 1000, (s) => !!s.outcome);
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title. play: mid-run, a choice open on the trail. back: the
 * changed pass on the way home. end: the run's end, won or lost, with its
 * outcome. Any other name is start.
 */
export function stageShot(name, world) {
  world.reset();
  huntingBeast = false;
  if (name !== 'play' && name !== 'back' && name !== 'end') {
    return { screen: SCREEN_TITLE };
  }
  const state = world.state;

  // The clue first: every run is built around what it says.
  const clue = nearestItem(state, ['?']);
  if (clue) walkTo(world, clue, 300, (s) => s.quest.clueFound);

  if (name === 'play') {
    // Gear up, then walk into an ordinary encounter and leave its choice open.
    const torch = nearestItem(world.state, ['T']);
    if (torch) walkTo(world, torch, 200);
    const encounter = nearestItem(world.state, ['t', 's']);
    if (encounter && !world.state.outcome && !world.state.choice) {
      walkTo(world, encounter, 300, (s) => !!s.choice || !!s.outcome);
    }
    if (!world.state.choice && !world.state.outcome) {
      for (const ch of ['R', 'W']) {
        const gear = nearestItem(world.state, [ch]);
        if (gear) walkTo(world, gear, 200);
        if (world.state.outcome || world.state.choice) break;
      }
      const second = nearestItem(world.state, ['t', 's']);
      if (second && !world.state.outcome && !world.state.choice) {
        walkTo(world, second, 300, (s) => !!s.choice || !!s.outcome);
      }
    }
    return { screen: SCREEN_PLAY };
  }

  if (name === 'back') {
    // Out to the farthest region and back through one already visited, so
    // the rockfall and the new arrivals are on screen when the shot is
    // taken. The quest itself is left alone on this walk.
    for (const ch of ['T', 'R']) {
      const gear = nearestItem(world.state, [ch]);
      if (gear) walkTo(world, gear, 200);
      if (world.state.outcome || world.state.choice) break;
    }
    if (!world.state.outcome && !world.state.choice) {
      // The Summit's centre (region 9), far from the trailhead.
      walkTo(world, { x: 50, y: 33 }, 400);
    }
    if (!world.state.outcome && !world.state.choice) {
      // Home, stopping the moment the pass shows it has changed.
      walkTo(world, { x: 9, y: 7 }, 400, (s) => s.regions[s.currentRegion].changed || !!s.outcome);
    }
    return { screen: world.state.outcome ? SCREEN_OVER : SCREEN_PLAY };
  }

  // end: the whole run — clue, gear, quest, home — or death on the way.
  for (const ch of ['T', 'R', 'W']) {
    const gear = nearestItem(world.state, [ch]);
    if (gear) walkTo(world, gear, 200);
    if (world.state.outcome) break;
  }
  if (!world.state.outcome) finishQuest(world);
  if (!world.state.outcome) goHome(world);
  if (!world.state.outcome) {
    // One more try home — a slow walk is not a lost run — and only then
    // a run that will not end on its own is walked into danger until it does.
    goHome(world);
  }
  if (!world.state.outcome) {
    for (let i = 0; i < MAX_TURNS && !world.state.outcome; i += 1) {
      const foe = monsterNear(world.state);
      if (foe) stepToward(world, { x: foe.x, y: foe.y });
      else act(world, { type: 'wait' });
    }
  }
  return { screen: SCREEN_OVER };
}

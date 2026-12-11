// The pass itself: seeded generation of nine connected regions, the one
// quest a seed sets, gear that gates danger, encounters with real choices,
// monsters that hunt on keyboard turns, and a pass that changes when you
// walk back through it. Pure state and rules — no drawing, no input.
//
// Tiles: '#' wall, '.' floor, '+' door, '~' chasm (rope to cross),
// '^' rubble (a rockfall, impassable). Entities live in state lists so the
// renderer and the screenshot autopilot can read the same world.

import { MAP, REGIONS, ROOM, QUESTS, PLAYER, MONSTERS, GEAR } from './config.js';
import { createRandom, randInt, randPick, randShuffle } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_DEAD = 2;
export const EVENT_WIN = 4;
export const EVENT_CHOICE = 8;
export const EVENT_CLUE = 16;
export const EVENT_GEAR = 32;
export const EVENT_CHANGED = 64;
export const EVENT_QUEST = 128;

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function regionAt(x, y) {
  for (let r = 0; r < 9; r += 1) {
    const cx = r % 3;
    const cy = Math.floor(r / 3);
    if (x >= ROOM.xs[cx] && x < ROOM.xs[cx] + ROOM.w && y >= ROOM.ys[cy] && y < ROOM.ys[cy] + ROOM.h) return r;
  }
  return -1;
}

function roomCentre(r) {
  const cx = r % 3;
  const cy = Math.floor(r / 3);
  return { x: ROOM.xs[cx] + Math.floor(ROOM.w / 2), y: ROOM.ys[cy] + Math.floor(ROOM.h / 2) };
}

function randomFloorIn(random, grid, r) {
  const cx = r % 3;
  const cy = Math.floor(r / 3);
  for (let tries = 0; tries < 60; tries += 1) {
    const x = ROOM.xs[cx] + 1 + randInt(random, ROOM.w - 2);
    const y = ROOM.ys[cy] + 1 + randInt(random, ROOM.h - 2);
    if (grid[y][x] === '.') return { x, y };
  }
  return roomCentre(r);
}

export function createWorld(random, seed) {
  const world = {
    random,
    seed,
    state: null,
    reset() {
      // Re-seed on every reset: the title screen, a new game and every
      // screenshot scene all play the same pass for a given seed, instead
      // of each reset continuing the stream into a different world.
      this.random = createRandom(this.seed);
      this.state = generate(this.random, this.seed);
    },
  };
  world.reset();
  return world;
}

function generate(random, seed) {
  // --- the map: nine rooms, corridors between neighbours, doors ---
  const grid = [];
  for (let y = 0; y < MAP.h; y += 1) grid.push(new Array(MAP.w).fill('#'));
  for (let r = 0; r < 9; r += 1) {
    const cx = r % 3;
    const cy = Math.floor(r / 3);
    for (let y = ROOM.ys[cy]; y < ROOM.ys[cy] + ROOM.h; y += 1) {
      for (let x = ROOM.xs[cx]; x < ROOM.xs[cx] + ROOM.w; x += 1) grid[y][x] = '.';
    }
  }
  const corridorYs = [7, 20, 33];
  const corridorXs = [9, 29, 49];
  for (let row = 0; row < 3; row += 1) {
    for (let x = ROOM.xs[0] + ROOM.w; x < ROOM.xs[2]; x += 1) grid[corridorYs[row]][x] = '.';
  }
  for (let col = 0; col < 3; col += 1) {
    for (let y = ROOM.ys[0] + ROOM.h; y < ROOM.ys[2]; y += 1) grid[y][corridorXs[col]] = '.';
  }
  // Doors where corridors meet room walls.
  for (let row = 0; row < 3; row += 1) {
    for (const x of [ROOM.xs[1] - 1, ROOM.xs[1] + ROOM.w, ROOM.xs[2] - 1, ROOM.xs[2] + ROOM.w]) {
      grid[corridorYs[row]][x] = '+';
    }
  }
  for (let col = 0; col < 3; col += 1) {
    for (const y of [ROOM.ys[1] - 1, ROOM.ys[1] + ROOM.h, ROOM.ys[2] - 1, ROOM.ys[2] + ROOM.h]) {
      grid[y][corridorXs[col]] = '+';
    }
  }
  // The chasm cuts the middle room east to west, across its corridor.
  for (let x = 24; x <= 35; x += 1) grid[20][x] = '~';

  // --- the seed's one quest, its true clue, and the gear ---
  const questType = randPick(random, ['relic', 'curse', 'beast']);
  const others = randShuffle(random, [1, 2, 3, 4, 5, 6, 7, 8]);
  const targetRegion = others[0];
  // The clue and the gear live in lit regions: finding the run's key and
  // its tools must never demand walking the dark without a torch first.
  const litPool = randShuffle(random, [1, 3, 4, 5, 7, 8].filter((r) => r !== targetRegion));
  const clueRegion = litPool[0];
  const gearRegions = { torch: litPool[1], rope: litPool[2], ward: litPool[3] };
  const questNoun = questType === 'relic' ? 'the relic' : questType === 'curse' ? 'the cursed shrine' : "the beast's lair";
  const quest = {
    type: questType,
    verb: QUESTS[questType].verb,
    targetRegion,
    targetName: REGIONS[targetRegion].name,
    done: false,
    clueFound: false,
    clue: `${questNoun} waits in ${REGIONS[targetRegion].name} (region ${targetRegion + 1})`,
  };

  const state = {
    seed,
    grid,
    player: { x: 9, y: 7, hp: PLAYER.hp, maxHp: PLAYER.hp, dmg: PLAYER.dmg, rations: PLAYER.rations },
    gear: { torch: false, rope: false, ward: false },
    quest,
    regions: REGIONS.map((r, i) => ({ name: r.name, dark: r.dark, visited: i === 0 ? 1 : 0, changed: false })),
    currentRegion: 0,
    monsters: [],
    items: [],
    log: [],
    turns: 0,
    outcome: null,
    outcomeText: '',
    choice: null,
    kills: 0,
  };
  state.player.x = 9;
  state.player.y = 7;

  const at = (x, y) => grid[y][x];
  const placeMonster = (ch, region) => {
    const p = randomFloorIn(random, grid, region);
    state.monsters.push({ ch, x: p.x, y: p.y, hp: MONSTERS[ch].hp, region });
  };
  const placeItem = (ch, region) => {
    const p = randomFloorIn(random, grid, region);
    state.items.push({ ch, x: p.x, y: p.y, region });
  };

  // Monsters: two or three per region beyond the trailhead, never on the
  // chasm row, and the beast alone in its lair when the quest calls for it.
  for (let r = 1; r < 9; r += 1) {
    if (r === targetRegion && questType === 'beast') {
      // The beast holds the far side of its lair, off the main trail, so
      // the north-south corridor past it stays walkable.
      const cx = targetRegion % 3;
      const cy = Math.floor(targetRegion / 3);
      let bx = ROOM.xs[cx] + 12;
      let by = ROOM.ys[cy] + 5;
      for (let tries = 0; tries < 40; tries += 1) {
        const x = ROOM.xs[cx] + 10 + randInt(random, 5);
        const y = ROOM.ys[cy] + 1 + randInt(random, ROOM.h - 2);
        if (grid[y][x] === '.') {
          bx = x;
          by = y;
          break;
        }
      }
      state.monsters.push({ ch: 'B', x: bx, y: by, hp: MONSTERS.B.hp, region: targetRegion });
      continue;
    }
    const count = 1 + randInt(random, 2);
    for (let i = 0; i < count; i += 1) placeMonster(randPick(random, ['g', 'g', 'w']), r);
  }
  // Gear, one piece per seeded region.
  placeItem('T', gearRegions.torch);
  placeItem('R', gearRegions.rope);
  placeItem('W', gearRegions.ward);
  // The clue tablet, and the quest's own mark.
  placeItem('?', clueRegion);
  if (questType === 'relic') placeItem('!', targetRegion);
  if (questType === 'curse') placeItem('S', targetRegion);
  // Rations scattered for the long walk home.
  for (const r of randShuffle(random, [1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 6)) placeItem('r', r);
  // Two ordinary encounters with a real choice in them.
  const encounterRegions = randShuffle(random, [1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 2);
  placeItem('t', encounterRegions[0]);
  placeItem('s', encounterRegions[1]);

  state.log.push(`Seed ${state.seed}: ${QUESTS[questType].verb} — the mountain calls.`);
  state.log.push('Find the clue tablet (?). Gear gates the dangers ahead.');
  return state;
}

/** Breadth-first path over walkable tiles. Chasm needs rope; monsters block. */
export function findPath(state, sx, sy, tx, ty) {
  const key = (x, y) => y * MAP.w + x;
  const walkable = (x, y) => {
    if (x < 0 || y < 0 || x >= MAP.w || y >= MAP.h) return false;
    const t = state.grid[y][x];
    if (t === '#' || t === '^') return false;
    if (t === '~' && !state.gear.rope) return false;
    if (state.monsters.some((m) => m.x === x && m.y === y)) return false;
    return true;
  };
  if (sx === tx && sy === ty) return [];
  const prev = new Map();
  const queue = [[sx, sy]];
  prev.set(key(sx, sy), null);
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (prev.has(key(nx, ny)) || !walkable(nx, ny)) continue;
      prev.set(key(nx, ny), [x, y]);
      if (nx === tx && ny === ty) {
        const path = [];
        let cur = [nx, ny];
        while (cur) {
          path.unshift(cur);
          cur = prev.get(key(cur[0], cur[1]));
        }
        return path.slice(1);
      }
      queue.push([nx, ny]);
    }
  }
  return null;
}

function monsterAt(state, x, y) {
  return state.monsters.find((m) => m.x === x && m.y === y) || null;
}

function log(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

/** The pass changes behind you: on re-entering a region, rockfall chokes
 *  the old way and something new has moved in. Once per region. */
function applyChange(state, region, random) {
  const info = state.regions[region];
  if (info.changed || region === 0) return 0;
  info.changed = true;
  let rubble = 0;
  for (let i = 0; i < 5; i += 1) {
    const p = randomFloorIn(random, state.grid, region);
    const occupied = state.monsters.some((m) => m.x === p.x && m.y === p.y)
      || state.items.some((it) => it.x === p.x && it.y === p.y)
      || (state.player.x === p.x && state.player.y === p.y);
    if (!occupied && state.grid[p.y][p.x] === '.') {
      state.grid[p.y][p.x] = '^';
      rubble += 1;
    }
  }
  const cx = region % 3;
  const cy = Math.floor(region / 3);
  for (let i = 0; i < 2; i += 1) {
    const x = ROOM.xs[cx] + 1 + randInt(random, ROOM.w - 2);
    const y = ROOM.ys[cy] + 1 + randInt(random, ROOM.h - 2);
    if (state.grid[y][x] === '.' && !monsterAt(state, x, y)) {
      const ch = randPick(random, ['g', 'w']);
      state.monsters.push({ ch, x, y, hp: MONSTERS[ch].hp, region });
    }
  }
  log(state, `The pass has changed behind you — rockfall chokes ${info.name}.`);
  return rubble;
}

function monstersStep(state) {
  const p = state.player;
  for (const m of state.monsters) {
    const dist = Math.abs(m.x - p.x) + Math.abs(m.y - p.y);
    if (m.ch === 'B') {
      // A guardian, not a hunter: the beast holds its ground and strikes
      // only what comes within reach, so the trail past its lair stays open.
      if (dist === 1) {
        const dmg = state.gear.ward ? MONSTERS.B.dmg : MONSTERS.B.dmg + 1;
        p.hp -= dmg;
        log(state, `The beast hits you for ${dmg}.`);
      }
      continue;
    }
    if (dist > 4) continue;
    if (dist === 1) {
      let dmg = MONSTERS[m.ch].dmg;
      if (m.ch === 'B' && !state.gear.ward) dmg += 1;
      p.hp -= dmg;
      log(state, `${MONSTERS[m.ch].name} hits you for ${dmg}.`);
      continue;
    }
    // One greedy step toward the player, never through walls or friends.
    let best = null;
    let bestDist = dist;
    for (const [dx, dy] of DIRS) {
      const nx = m.x + dx;
      const ny = m.y + dy;
      const t = state.grid[ny][nx];
      if (t === '#' || t === '^' || t === '~') continue;
      if (monsterAt(state, nx, ny)) continue;
      if (nx === p.x && ny === p.y) continue;
      const d = Math.abs(nx - p.x) + Math.abs(ny - p.y);
      if (d < bestDist) {
        bestDist = d;
        best = [nx, ny];
      }
    }
    if (best) {
      m.x = best[0];
      m.y = best[1];
    }
  }
  state.monsters = state.monsters.filter((m) => m.hp > 0);
}

function checkDeath(state) {
  if (state.player.hp > 0 || state.outcome) return 0;
  state.player.hp = 0;
  state.outcome = 'dead';
  const region = state.regions[state.currentRegion].name;
  const progress = state.quest.done ? 'the quest was done — the mountain only wanted the walk home' : `the quest unfinished: ${state.quest.verb.toLowerCase()} undone`;
  state.outcomeText = `You died in ${region} on turn ${state.turns} — ${progress}. The mountain keeps its secret.`;
  log(state, 'You died.');
  return EVENT_DEAD;
}

function checkWin(state) {
  if (state.outcome || !state.quest.done || state.currentRegion !== 0) return 0;
  state.outcome = 'win';
  const q = state.quest.type === 'relic' ? 'the relic safe in your pack'
    : state.quest.type === 'curse' ? 'the curse broken behind you'
      : 'the beast driven from its lair';
  state.outcomeText = `You made it home in ${state.turns} turns, ${q}. The mountain lets you go — this time.`;
  log(state, 'You made it home. The run is won.');
  return EVENT_WIN;
}

/** One keyboard turn. Returns an events bitmask. */
export function act(world, action) {
  const state = world.state;
  if (state.outcome) return 0;
  let events = 0;
  const p = state.player;

  if (action.type === 'wait') {
    state.turns += 1;
  } else if (action.type === 'eat') {
    if (p.rations > 0 && p.hp < p.maxHp) {
      p.rations -= 1;
      p.hp = Math.min(p.maxHp, p.hp + PLAYER.rationHeal);
      log(state, `You eat a ration (+${PLAYER.rationHeal} HP).`);
      state.turns += 1;
    } else {
      return 0;
    }
  } else if (action.type === 'break') {
    const shrine = state.items.find((it) => it.ch === 'S' && Math.abs(it.x - p.x) + Math.abs(it.y - p.y) === 1);
    if (shrine && state.quest.type === 'curse' && !state.quest.done) {
      if (state.gear.ward) {
        state.quest.done = true;
        state.items = state.items.filter((it) => it !== shrine);
        log(state, 'The ward-charm flares — the curse breaks like ice.');
        events |= EVENT_QUEST;
      } else {
        p.hp -= 5;
        log(state, 'The curse bites back (-5 HP). You need a ward-charm.');
        events |= EVENT_HIT;
      }
      state.turns += 1;
    } else {
      return 0;
    }
  } else if (action.type === 'move') {
    const nx = p.x + action.dx;
    const ny = p.y + action.dy;
    if (nx < 0 || ny < 0 || nx >= MAP.w || ny >= MAP.h) return 0;
    const tile = state.grid[ny][nx];
    if (tile === '#' || tile === '^') return 0;
    if (tile === '~' && !state.gear.rope) {
      log(state, 'The chasm yawns below — you need rope to cross.');
      return 0;
    }
    const foe = monsterAt(state, nx, ny);
    if (foe) {
      foe.hp -= p.dmg;
      log(state, `You strike the ${MONSTERS[foe.ch].name} for ${p.dmg}.`);
      if (foe.hp <= 0) {
        state.kills += 1;
        log(state, `The ${MONSTERS[foe.ch].name} falls.`);
        if (foe.ch === 'B' && state.quest.type === 'beast') {
          state.quest.done = true;
          events |= EVENT_QUEST;
          log(state, 'The beast is driven out! Carry the news home.');
        }
      }
      state.turns += 1;
    } else {
      p.x = nx;
      p.y = ny;
      state.turns += 1;
      const region = regionAt(nx, ny);
      if (region >= 0 && region !== state.currentRegion) {
        if (state.regions[region].visited > 0) {
          if (applyChange(state, region, world.random) > 0) events |= EVENT_CHANGED;
        }
        state.regions[region].visited += 1;
        state.currentRegion = region;
      }
      // Picking things up, and the encounters that stop you for a choice.
      const idx = state.items.findIndex((it) => it.x === nx && it.y === ny);
      if (idx >= 0) {
        const it = state.items[idx];
        if (it.ch === 'T' || it.ch === 'R' || it.ch === 'W') {
          const key = it.ch === 'T' ? 'torch' : it.ch === 'R' ? 'rope' : 'ward';
          state.gear[key] = true;
          state.items.splice(idx, 1);
          log(state, `Found the ${GEAR[key].name} — ${GEAR[key].text}.`);
          events |= EVENT_GEAR;
        } else if (it.ch === 'r') {
          p.rations += 1;
          state.items.splice(idx, 1);
          log(state, 'Found a ration.');
        } else if (it.ch === '?') {
          state.quest.clueFound = true;
          state.items.splice(idx, 1);
          log(state, `Clue: ${state.quest.clue}.`);
          events |= EVENT_CLUE;
        } else if (it.ch === '!') {
          state.quest.done = true;
          state.items.splice(idx, 1);
          log(state, 'The relic is yours! Carry it back to the Trailhead.');
          events |= EVENT_QUEST;
        } else if (it.ch === 't') {
          state.choice = {
            kind: 'traveller',
            text: 'A wounded traveller leans on the trail, pack torn open. "Share a ration, and I will carve you a ward against the mountain\'s cold."',
            options: ['Share a ration (lose 1 ration, gain +2 max HP)', 'Walk on'],
          };
          events |= EVENT_CHOICE;
        } else if (it.ch === 's') {
          state.choice = {
            kind: 'shrine',
            text: 'A weathered shrine hums with old cold. An offering bowl waits beside a smooth listening stone.',
            options: ['Kneel and listen (+1 damage, -2 HP)', 'Leave a ration as offering (+5 HP)', 'Walk away'],
          };
          events |= EVENT_CHOICE;
        }
      }
    }
  }

  // The dark bites anyone without a torch; then the monsters have their turn.
  const regionInfo = state.regions[state.currentRegion];
  if (regionInfo.dark && !state.gear.torch && !state.outcome) {
    p.hp -= 1;
    log(state, 'The dark bites (-1 HP). A torch would hold it back.');
  }
  monstersStep(state);
  events |= checkDeath(state);
  events |= checkWin(state);
  return events;
}

/** Resolve a pending choice (1-based option). Returns an events bitmask. */
export function choose(world, n) {
  const state = world.state;
  const c = state.choice;
  if (!c || state.outcome) return 0;
  const p = state.player;
  let events = 0;
  if (c.kind === 'traveller') {
    if (n === 1) {
      if (p.rations > 0) {
        p.rations -= 1;
        p.maxHp += 2;
        p.hp = Math.min(p.maxHp, p.hp + 2);
        log(state, 'She carves you a ward: +2 max HP. "The mountain respects a shared meal."');
      } else {
        log(state, 'You have no ration to share. She nods and waves you on.');
      }
    } else {
      log(state, 'You walk on. Her eyes follow you up the trail.');
    }
    state.items = state.items.filter((it) => it.ch !== 't');
  } else if (c.kind === 'shrine') {
    if (n === 1) {
      p.dmg += 1;
      p.hp -= 2;
      log(state, 'The stone sings back: +1 damage, -2 HP. You know the mountain\'s rhythm now.');
    } else if (n === 2) {
      if (p.rations > 0) {
        p.rations -= 1;
        p.hp = Math.min(p.maxHp, p.hp + 5);
        log(state, 'The shrine steadies you: +5 HP.');
      } else {
        log(state, 'You have no ration to offer. The shrine stays silent.');
      }
    } else {
      log(state, 'You leave the shrine humming to itself.');
    }
    state.items = state.items.filter((it) => it.ch !== 's');
  }
  state.choice = null;
  state.turns += 1;
  monstersStep(state);
  events |= checkDeath(state);
  return events;
}

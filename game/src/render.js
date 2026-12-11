// Drawing only: the ASCII map, the HUD panel that names the seed, the
// region, the quest, the clue and the gear, and the title / choice /
// paused / end screens. It reads state, never changes it.

import { VIEW, MAP, HUD, PALETTE, FONT, REGIONS, QUESTS, MONSTERS, GEAR } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE_COLORS = {
  '#': PALETTE.wall,
  '.': PALETTE.floor,
  '+': PALETTE.door,
  '~': PALETTE.chasm,
  '^': PALETTE.rubble,
};

function wrap(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let frame = 0;

  function panel(x, y, w, h, title) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (title) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(title, x + 10, y + 8);
    }
  }

  function drawMap(state) {
    const inDark = state.regions[state.currentRegion].dark && !state.gear.torch;
    ctx.font = `16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let y = 0; y < MAP.h; y += 1) {
      for (let x = 0; x < MAP.w; x += 1) {
        const tile = state.grid[y][x];
        const px = MAP.ox + x * MAP.tile + MAP.tile / 2;
        const py = MAP.oy + y * MAP.tile + MAP.tile / 2;
        const region = regionOf(x, y);
        const dark = region >= 0 && state.regions[region].dark && !state.gear.torch;
        ctx.fillStyle = dark ? PALETTE.floorDark : TILE_COLORS[tile] || PALETTE.floor;
        ctx.fillText(tile, px, py);
      }
    }
    // Items, then monsters, then the adventurer on top.
    for (const it of state.items) {
      const region = regionOf(it.x, it.y);
      const dark = region >= 0 && state.regions[region].dark && !state.gear.torch;
      ctx.fillStyle = dark ? PALETTE.dim : itemColor(it.ch);
      ctx.fillText(it.ch, MAP.ox + it.x * MAP.tile + 8, MAP.oy + it.y * MAP.tile + 8);
    }
    for (const m of state.monsters) {
      const region = regionOf(m.x, m.y);
      const dark = region >= 0 && state.regions[region].dark && !state.gear.torch;
      if (dark) continue; // The dark hides what moves in it — that is what the torch is for.
      ctx.fillStyle = MONSTERS[m.ch].color;
      ctx.fillText(m.ch, MAP.ox + m.x * MAP.tile + 8, MAP.oy + m.y * MAP.tile + 8);
    }
    const p = state.player;
    ctx.fillStyle = PALETTE.player;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(frame % 40 < 28 ? '@' : '@', MAP.ox + p.x * MAP.tile + 8, MAP.oy + p.y * MAP.tile + 8);
    if (inDark) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('It is dark here. The dark bites. A torch would hold it back.', MAP.ox + 4, MAP.oy + MAP.h * MAP.tile + 6);
    }
    void frame;
  }

  function itemColor(ch) {
    if (ch === '!') return PALETTE.relic;
    if (ch === '?') return PALETTE.clue;
    if (ch === 'S' || ch === 's') return PALETTE.shrine;
    if (ch === 't') return '#79c0ff';
    return PALETTE.item;
  }

  function regionOf(x, y) {
    for (let r = 0; r < 9; r += 1) {
      const cx = r % 3;
      const cy = Math.floor(r / 3);
      const xs = [2, 22, 42][cx];
      const ys = [2, 15, 28][cy];
      if (x >= xs && x < xs + 16 && y >= ys && y < ys + 11) return r;
    }
    return -1;
  }

  function drawHud(state) {
    const x = HUD.x;
    let y = 8;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    panel(x, y, HUD.w, 44, 'SEED');
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(`#${state.seed}`, x + 10, y + 24);
    y += 52;

    const region = state.regions[state.currentRegion];
    panel(x, y, HUD.w, 64, 'REGION');
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(`${state.currentRegion + 1} of 9 — ${region.name}`, x + 10, y + 24);
    ctx.fillStyle = region.changed ? PALETTE.door : PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(region.dark ? 'Dark region' : 'Lit region', x + 10, y + 44);
    if (region.changed) ctx.fillText('CHANGED on the way back', x + 120, y + 44);
    y += 72;

    panel(x, y, HUD.w, 64, 'QUEST');
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(state.quest.verb, x + 10, y + 24);
    ctx.fillStyle = state.quest.done ? PALETTE.hp : PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(state.quest.done ? 'Done — carry it home to the Trailhead' : `Target: ${state.quest.targetName} (region ${state.quest.targetRegion + 1})`, x + 10, y + 44);
    y += 72;

    panel(x, y, HUD.w, 84, 'CLUE');
    ctx.fillStyle = state.quest.clueFound ? PALETTE.clue : PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    const clueLines = state.quest.clueFound
      ? wrap(ctx, `Clue: ${state.quest.clue}.`, HUD.w - 20)
      : ['— not found yet —', 'Find the tablet (?)'];
    clueLines.slice(0, 3).forEach((line, i) => ctx.fillText(line, x + 10, y + 24 + i * 16));
    y += 92;

    panel(x, y, HUD.w, 84, 'GEAR');
    ctx.font = `12px ${FONT}`;
    let gy = y + 24;
    for (const key of ['torch', 'rope', 'ward']) {
      const have = state.gear[key];
      ctx.fillStyle = have ? PALETTE.hp : PALETTE.muted;
      ctx.fillText(`${have ? '[x]' : '[ ]'} ${GEAR[key].ch} ${GEAR[key].name} — ${GEAR[key].text}`, x + 10, gy);
      gy += 18;
    }
    y += 92;

    const p = state.player;
    panel(x, y, HUD.w, 64, 'ADVENTURER');
    ctx.fillStyle = p.hp <= 5 ? PALETTE.hpLow : PALETTE.hp;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(`HP ${p.hp}/${p.maxHp}   DMG ${p.dmg}`, x + 10, y + 24);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Rations ${p.rations}   Turns ${state.turns}`, x + 10, y + 44);
    y += 72;

    panel(x, y, HUD.w, 128, 'LOG');
    ctx.fillStyle = PALETTE.log;
    ctx.font = `12px ${FONT}`;
    const lines = [];
    for (const entry of state.log.slice(-6)) lines.push(...wrap(ctx, entry, HUD.w - 20));
    lines.slice(-6).forEach((line, i) => ctx.fillText(line, x + 10, y + 24 + i * 16));
    y += 136;

    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText('Move: arrows / WASD · Wait: . · Eat: E', x + 2, y);
    ctx.fillText('Break curse: B · Choose: 1/2/3 · Pause: P', x + 2, y + 16);
    ctx.fillText('When the Mountain Calls', x + 2, y + 36);
    ctx.fillText('by @tartaglia-harbinger — make.fun', x + 2, y + 52);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.title;
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText('WHEN THE MOUNTAIN CALLS', VIEW.width / 2, 130);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `20px ${FONT}`;
    ctx.fillText('an ASCII roguelike in nine regions', VIEW.width / 2, 185);
    ctx.fillStyle = PALETTE.wall;
    ctx.font = `16px ${FONT}`;
    const mountain = [
      '               /\\               ',
      '              /  \\      /\\      ',
      '             /    \\    /  \\  /\\ ',
      '            /  @   \\  /    \\/  \\',
      '           /________\\/________\\',
    ];
    mountain.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 250 + i * 22));
    ctx.fillStyle = PALETTE.text;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(`Seed #${state.seed} — Quest: ${state.quest.verb}`, VIEW.width / 2, 410);
    ctx.fillText(`Target: ${state.quest.targetName} (region ${state.quest.targetRegion + 1})`, VIEW.width / 2, 440);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Find the clue tablet (?). Gear gates the dangers: torch, rope, ward-charm.', VIEW.width / 2, 480);
    ctx.fillText('The pass changes on the way back. Death ends the run.', VIEW.width / 2, 505);
    ctx.fillStyle = PALETTE.player;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(frame % 60 < 40 ? 'Press SPACE to climb' : ' ', VIEW.width / 2, 560);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `14px ${FONT}`;
      ctx.fillText(`Best run: ${best} turns home`, VIEW.width / 2, 600);
    }
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('When the Mountain Calls — by @tartaglia-harbinger, an original game for make.fun', VIEW.width / 2, 680);
  }

  function drawChoice(state) {
    const c = state.choice;
    const w = 640;
    const h = 210;
    const x = (VIEW.width - w) / 2;
    const y = 240;
    ctx.fillStyle = 'rgba(13, 17, 23, 0.92)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(x, y, w, h, 'A CHOICE ON THE TRAIL');
    ctx.fillStyle = PALETTE.text;
    ctx.font = `15px ${FONT}`;
    ctx.textAlign = 'left';
    wrap(ctx, c.text, w - 40).slice(0, 3).forEach((line, i) => ctx.fillText(line, x + 20, y + 34 + i * 22));
    ctx.fillStyle = PALETTE.player;
    ctx.font = `bold 15px ${FONT}`;
    c.options.forEach((opt, i) => ctx.fillText(`[${i + 1}] ${opt}`, x + 20, y + 110 + i * 26));
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(13, 17, 23, 0.94)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const won = state.outcome === 'win';
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? PALETTE.hp : PALETTE.hpLow;
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillText(won ? 'YOU MADE IT HOME' : 'THE MOUNTAIN KEEPS YOU', VIEW.width / 2, 180);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `18px ${FONT}`;
    wrap(ctx, state.outcomeText, 900).forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 250 + i * 26));
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    const changed = state.regions.filter((r) => r.changed).length;
    ctx.fillText(`Turns ${state.turns} · Regions visited ${state.regions.filter((r) => r.visited > 0).length} of 9 · Regions changed ${changed} · Foes slain ${state.kills}`, VIEW.width / 2, 380);
    ctx.fillText(`Quest: ${state.quest.verb} — ${state.quest.done ? 'done' : 'undone'} · Clue ${state.quest.clueFound ? 'found' : 'never found'}`, VIEW.width / 2, 410);
    if (best > 0) ctx.fillText(`Best run home: ${best} turns`, VIEW.width / 2, 440);
    ctx.fillStyle = PALETTE.player;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(frame % 60 < 40 ? 'Press SPACE to climb again' : ' ', VIEW.width / 2, 510);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('When the Mountain Calls — by @tartaglia-harbinger, an original game for make.fun', VIEW.width / 2, 680);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(13, 17, 23, 0.8)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 32px ${FONT}`;
    ctx.fillText('PAUSED', VIEW.width / 2, 340);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Press P to carry on', VIEW.width / 2, 380);
  }

  return {
    draw(state, screen, best) {
      frame += 1;
      canvas.width = VIEW.width;
      canvas.height = VIEW.height;
      ctx.fillStyle = PALETTE.backdrop;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      if (screen === SCREEN_TITLE) {
        drawTitle(state, best);
        return;
      }
      drawMap(state);
      drawHud(state);
      if (state.choice && screen === SCREEN_PLAY) drawChoice(state);
      if (screen === SCREEN_OVER) drawOver(state, best);
      if (screen === SCREEN_PAUSED) drawPaused();
    },
  };
}

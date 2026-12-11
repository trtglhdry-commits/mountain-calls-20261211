// Every tuning number, name and colour for When the Mountain Calls, in one
// place. The map is a fixed 60x42 tile grid drawn at 16 px a tile on a
// 1280x720 canvas; the HUD takes the right-hand strip. No rule below
// depends on the window size.

export const VIEW = { width: 1280, height: 720 };
export const MAP = { w: 60, h: 42, tile: 16, ox: 10, oy: 24 };
export const HUD = { x: 984, w: 288 };

// Nine regions in a 3x3 pass. Each room is 16 wide, 11 tall; corridors
// join neighbours. Region 1 is the trailhead where every run starts
// and where a finished quest must be brought home.
export const REGIONS = [
  { name: 'Trailhead', dark: false },
  { name: 'Pine Steps', dark: false },
  { name: 'Wind Gap', dark: true },
  { name: 'Sunken Chapel', dark: false },
  { name: 'Chasm Crossing', dark: false },
  { name: 'Old Quarry', dark: false },
  { name: 'Frost Hollow', dark: true },
  { name: 'Emberwood', dark: false },
  { name: 'The Summit', dark: false },
];
export const ROOM = { w: 16, h: 11, xs: [2, 22, 42], ys: [2, 15, 28] };

// The three quests a seed can set. Exactly one per run.
export const QUESTS = {
  relic: { verb: 'RECOVER THE RELIC', target: '!', done: 'Relic recovered' },
  curse: { verb: 'BREAK THE CURSE', target: 'S', done: 'Curse broken' },
  beast: { verb: 'DRIVE OUT THE BEAST', target: 'B', done: 'Beast driven out' },
};

export const PLAYER = { hp: 30, dmg: 3, rations: 3, rationHeal: 5 };

export const MONSTERS = {
  g: { name: 'goblin', hp: 3, dmg: 1, ch: 'g', color: '#7ee787' },
  w: { name: 'wolf', hp: 4, dmg: 2, ch: 'w', color: '#ffa657' },
  B: { name: 'the beast', hp: 16, dmg: 2, ch: 'B', color: '#ff7b72' },
};

export const GEAR = {
  torch: { ch: 'T', name: 'Torch', text: 'lights the dark' },
  rope: { ch: 'R', name: 'Rope', text: 'crosses the chasm' },
  ward: { ch: 'W', name: 'Ward-charm', text: 'shields the curse' },
};

export const PALETTE = {
  backdrop: '#0d1117',
  floor: '#3a4152',
  floorDark: '#232936',
  wall: '#6e7b8f',
  wallDark: '#3d4454',
  door: '#d29922',
  chasm: '#1f6feb',
  rubble: '#8b949e',
  player: '#f2c94c',
  clue: '#79c0ff',
  relic: '#ffd700',
  shrine: '#d2a8ff',
  item: '#e3b341',
  text: '#e6edf3',
  muted: '#8b949e',
  dim: '#484f58',
  panel: '#161b22',
  panelBorder: '#30363d',
  hp: '#3fb950',
  hpLow: '#f85149',
  log: '#adbac7',
  title: '#f2c94c',
};

export const FONT = '"DejaVu Sans Mono", "Courier New", monospace';
export const BEST_KEY = 'mountain-calls.best';

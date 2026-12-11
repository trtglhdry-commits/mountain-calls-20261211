// Boot and the one loop: a turn-based game, so the loop only drains the
// input queue and paints. The game moves between four screens: title,
// play, paused and game over. A choice pauses the world until it is
// answered; death and victory end the run and report its outcome.
//
// ?seed=N fixes the pass. ?shot=start|play|back|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createWorld, act, choose, EVENT_DEAD, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed), seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, readBest());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;
  let best = readBest();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    announce(`Playing. Quest: ${world.state.quest.verb}. Find the clue tablet.`);
  }

  function endGame(events) {
    screen = SCREEN_OVER;
    if (events & EVENT_WIN) {
      if (best === 0 || world.state.turns < best) {
        best = world.state.turns;
        saveBest(best);
      }
    }
    announce(world.state.outcomeText);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    handleActions();
    if (screen === SCREEN_PLAY) {
      let action;
      while ((action = input.take())) {
        const state = world.state;
        if (state.choice) {
          if (action.type === 'choose') choose(world, action.n);
          continue;
        }
        if (action.type === 'choose') continue;
        const events = act(world, action);
        if (events & (EVENT_DEAD | EVENT_WIN)) endGame(events);
      }
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('When the Mountain Calls. Press Space to climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

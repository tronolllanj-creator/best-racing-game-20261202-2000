import { CONFIG, TRACKS, CARS } from './config.js';
import { createRng } from './random.js';
import { createWorld, EVENT_LAP, EVENT_FINISH, EVENT_WIN, EVENT_SCRAPE } from './world.js';
import { step } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_PAUSED, SCREEN_RESULTS } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

window.onerror = (msg, src, line, col, err) => {
  window.__shotError = `${msg} at ${src}:${line}:${col}`;
};

export function boot() {
  const canvas = document.getElementById('game');
  if (!canvas) return;

  const renderer = createRenderer(canvas);
  const audio = createAudio();
  const input = createInput(canvas);

  const urlParams = new URLSearchParams(window.location.search);
  const seedParam = urlParams.get('seed');
  const seed = seedParam !== null ? parseInt(seedParam, 10) : 1337;
  const rng = createRng(seed);

  const shotParam = urlParams.get('shot');

  let currentScreen = SCREEN_TITLE;
  let trackIndex = 0;
  let carIndex = 0;
  let world = null;
  let bestTotals = {};
  try {
    const saved = localStorage.getItem('cinder_peak_bests');
    if (saved) bestTotals = JSON.parse(saved);
  } catch (e) {}

  let bestLapAll = 0;

  const setStatus = (txt) => {
    const statusEl = document.getElementById('status');
    if (statusEl) statusEl.textContent = txt;
  };

  if (shotParam) {
    world = createWorld(rng, trackIndex, carIndex);
    const staged = stageShot(world, shotParam, rng);
    currentScreen = staged.screen;
    renderer.draw(world, currentScreen, staged.best);
    renderer.draw(world, currentScreen, staged.best);
    window.__shotReady = true;
    return;
  }

  let lastTime = 0;
  let accumulator = 0;
  const FIXED_DT = 1 / 60;

  let prevMuted = false;

  const loop = (timestamp) => {
    if (!lastTime) lastTime = timestamp;
    let frameTime = (timestamp - lastTime) / 1000;
    if (frameTime > 0.25) frameTime = 0.25;
    lastTime = timestamp;

    accumulator += frameTime;

    input.poll();
    const actions = input.actions;
    const keys = input.keys;

    if (actions.mute) {
      prevMuted = !prevMuted;
      audio.setMuted(prevMuted);
      setStatus(prevMuted ? 'Audio Muted' : 'Audio Active');
    }

    if (currentScreen === SCREEN_TITLE) {
      if (actions.left) {
        trackIndex = (trackIndex - 1 + TRACKS.length) % TRACKS.length;
        setStatus(`Selected Track: ${TRACKS[trackIndex].name}`);
      }
      if (actions.right) {
        trackIndex = (trackIndex + 1) % TRACKS.length;
        setStatus(`Selected Track: ${TRACKS[trackIndex].name}`);
      }
      if (keys['ArrowUp'] || keys['KeyW']) {
        carIndex = (carIndex - 1 + CARS.length) % CARS.length;
        setStatus(`Selected Car: ${CARS[carIndex].name}`);
      }
      if (keys['ArrowDown'] || keys['KeyS']) {
        carIndex = (carIndex + 1) % CARS.length;
        setStatus(`Selected Car: ${CARS[carIndex].name}`);
      }

      if (actions.confirm) {
        audio.unlock();
        world = createWorld(createRng(seed), trackIndex, carIndex);
        currentScreen = SCREEN_COUNTDOWN;
        setStatus('Race starting...');
        audio.beep();
      }
    } else if (currentScreen === SCREEN_COUNTDOWN) {
      while (accumulator >= FIXED_DT) {
        accumulator -= FIXED_DT;
        const res = step(world, { throttle: 0, steer: 0, brake: 0, drift: false }, FIXED_DT);
        audio.setSpeed(0, false);
        audio.setDrift(false);

        if (world.phase === 'race') {
          currentScreen = SCREEN_RACE;
          setStatus('GO! GO! GO!');
          audio.go();
        } else if (world.countdownTime !== prevCountdownTime) {
          prevCountdownTime = world.countdownTime;
          audio.beep();
        }
      }
    } else if (currentScreen === SCREEN_RACE) {
      if (actions.pause || keys['KeyP'] || keys['Escape']) {
        currentScreen = SCREEN_PAUSED;
        setStatus('Game Paused');
      }

      while (accumulator >= FIXED_DT) {
        accumulator -= FIXED_DT;

        let throttle = 0;
        let steer = 0;
        let brake = 0;
        let drift = keys['Space'];

        if (keys['ArrowUp'] || keys['KeyW']) throttle = 1;
        if (keys['ArrowDown'] || keys['KeyS']) brake = 1;
        if (keys['ArrowLeft'] || keys['KeyA']) steer -= 1;
        if (keys['ArrowRight'] || keys['KeyD']) steer += 1;

        const playerCar = world.cars[0];
        audio.setSpeed(playerCar.speed, playerCar.offTrack);
        audio.setDrift(drift && playerCar.speed > 40);

        step(world, { throttle, steer, brake, drift }, FIXED_DT);
        const events = world.events;

        for (const ev of events) {
          if (ev.type === EVENT_LAP) {
            audio.lap();
            setStatus(`Lap ${world.lap} completed!`);
          } else if (ev.type === EVENT_SCRAPE) {
            audio.scrape();
          } else if (ev.type === EVENT_FINISH) {
            audio.fanfare();
            currentScreen = SCREEN_RESULTS;
            setStatus('Race finished! Press Enter for new race, R to restart.');
            const keyKey = `${trackIndex}_${carIndex}`;
            const total = world.totalTime;
            if (!bestTotals[keyKey] || total < bestTotals[keyKey]) {
              bestTotals[keyKey] = total;
              try {
                localStorage.setItem('cinder_peak_bests', JSON.stringify(bestTotals));
              } catch (e) {}
            }
          }
        }
      }
    } else if (currentScreen === SCREEN_PAUSED) {
      if (actions.pause || keys['KeyP'] || keys['Escape']) {
        currentScreen = SCREEN_RACE;
        setStatus('Race resumed');
      }
      if (actions.restart || keys['KeyR']) {
        world = createWorld(createRng(seed), trackIndex, carIndex);
        currentScreen = SCREEN_COUNTDOWN;
        setStatus('Restarting race...');
      }
    } else if (currentScreen === SCREEN_RESULTS) {
      if (actions.confirm || keys['Enter']) {
        currentScreen = SCREEN_TITLE;
        setStatus('Cinder Peak Grand Prix - Select Car & Track');
      }
      if (actions.restart || keys['KeyR']) {
        world = createWorld(createRng(seed), trackIndex, carIndex);
        currentScreen = SCREEN_COUNTDOWN;
        setStatus('Restarting race...');
      }
    }

    if (actions.restart && currentScreen === SCREEN_RACE) {
      world = createWorld(createRng(seed), trackIndex, carIndex);
      currentScreen = SCREEN_COUNTDOWN;
      setStatus('Restarting race...');
    }

    // Input is polled once at the top of this frame; no per-frame clear needed.

    let bestTotalKey = `${trackIndex}_${carIndex}`;
    let bestTotal = bestTotals[bestTotalKey] || 0;

    if (world) {
      renderer.draw(world, currentScreen, bestTotal);
    } else {
      renderer.draw({
        track: TRACKS[trackIndex],
        carIndex,
        trackIndex,
        cars: [],
        positions: [],
        lap: 1,
        lapTimes: [],
        bestLap: 0,
        raceTime: 0,
        totalTime: 0,
        results: [],
        particles: [],
        skidmarks: [],
        floats: [],
        shake: 0,
        time: 0,
        message: '',
        messageTime: 0
      }, currentScreen, bestTotal);
    }

    setTimeout(loop, 1000 / 60); // 1/60: fixed steps keep the race identical every run
  };

  let prevCountdownTime = -1;
  setStatus('Cinder Peak Grand Prix - Select Car & Track (Arrows/WASD, Enter, Space, M)');
  requestAnimationFrame(loop);
}

document.addEventListener('DOMContentLoaded', boot);

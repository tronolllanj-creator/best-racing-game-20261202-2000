import { SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS } from './render.js';
import { createWorld } from './world.js';

export function stageShot(world, shot, rng) {
  let screen = SCREEN_RACE;
  let best = 71.04;

  if (shot === 'start') {
    screen = SCREEN_COUNTDOWN;
    world.phase = 'countdown';
    world.countdown = 3;
    world.countdownTime = 0.7;
    for (let c of world.cars) {
      c.speed = 0;
      c.slip = 0;
      c.drift = false;
    }
  } else if (shot === 'play') {
    screen = SCREEN_RACE;
    world.phase = 'race';
    world.time = 45.2;
    // Place each car on the road from its track distance: pointAt gives the
    // exact centreline position and heading (hard-coded coordinates missed
    // the road entirely).
    const place = (car, dist) => {
      const pt = world.track.pointAt(dist);
      car.dist = dist;
      car.x = pt.x;
      car.y = pt.y;
      car.angle = pt.angle;
    };
    place(world.cars[0], 650);
    world.cars[0].lap = 2;
    world.cars[0].speed = 171;
    world.cars[0].drift = true;
    world.cars[0].slip = 18;
    place(world.cars[1], 720);
    world.cars[1].lap = 2;
    world.cars[1].speed = 168;
    place(world.cars[2], 740);
    world.cars[2].lap = 2;
    world.cars[2].speed = 165;
    world.raceTime = 76.4;
    world.bestLap = 71.04;
    world.lapTimes = [71.04];
    world.positions = [1, 2, 0, 3];
    world.cars[0].lapTimes = [71.04];
    // Skid marks and smoke trail behind the player, along its heading.
    const p0 = world.cars[0];
    world.skidmarks = [20, 35, 50, 65].map((d, i) => ({
      x: p0.x - Math.cos(p0.angle) * d,
      y: p0.y - Math.sin(p0.angle) * d,
      life: 9 - i * 2
    }));
    world.particles = [
      { x: p0.x - Math.cos(p0.angle) * 18, y: p0.y - Math.sin(p0.angle) * 18, vx: -8, vy: 6, life: 0.8, maxLife: 0.8, type: 'smoke', size: 8 },
      { x: p0.x - Math.cos(p0.angle) * 30, y: p0.y - Math.sin(p0.angle) * 30, vx: -6, vy: 4, life: 0.6, maxLife: 0.6, type: 'smoke', size: 6 }
    ];
  } else if (shot === 'rush') {
    screen = SCREEN_RACE;
    world.phase = 'race';
    world.time = 140.5;
    const place = (car, dist) => {
      const pt = world.track.pointAt(dist);
      car.dist = dist;
      car.x = pt.x;
      car.y = pt.y;
      car.angle = pt.angle;
    };
    place(world.cars[0], 1620);
    world.cars[0].lap = 3;
    world.cars[0].speed = 195;
    world.cars[0].scrape = true;
    world.shake = 6;
    place(world.cars[1], 1640);
    world.cars[1].lap = 3;
    world.cars[1].speed = 192;
    world.raceTime = 148.2;
    world.bestLap = 71.04;
    world.lapTimes = [71.04, 72.30];
    world.positions = [1, 0, 2, 3];
    world.cars[0].lapTimes = [71.04, 72.30];
    const p0 = world.cars[0];
    world.particles = [
      { x: p0.x - Math.cos(p0.angle) * 10, y: p0.y - Math.sin(p0.angle) * 10, vx: 40, vy: -30, life: 0.3, maxLife: 0.3, type: 'spark', size: 3 },
      { x: p0.x - Math.cos(p0.angle) * 16, y: p0.y - Math.sin(p0.angle) * 16, vx: 20, vy: -10, life: 0.5, maxLife: 0.5, type: 'dust', size: 5 },
      { x: p0.x - Math.cos(p0.angle) * 6, y: p0.y - Math.sin(p0.angle) * 6, vx: -30, vy: 20, life: 0.3, maxLife: 0.3, type: 'spark', size: 2 }
    ];

  } else if (shot === 'end') {
    screen = SCREEN_RESULTS;
    world.phase = 'finished';
    world.winner = 0;
    world.totalTime = 222.18;
    world.results = [
      { name: 'COMET GT', colour: '#d94f3d', totalTime: 222.18, bestLap: 71.04, isPlayer: true },
      { name: 'MULE 4X4', colour: '#2fa8a0', totalTime: 224.50, bestLap: 72.15 },
      { name: 'SPARK RS', colour: '#f0a040', totalTime: 226.92, bestLap: 73.02 },
      { name: 'VIOLET X', colour: '#7a5fd0', totalTime: 229.10, bestLap: 74.40 }
    ];
  }

  return { screen, best };
}

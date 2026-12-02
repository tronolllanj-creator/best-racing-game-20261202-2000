import { CONFIG, TRACKS, CARS } from './config.js';
import { buildTrack } from './track.js';

export const EVENT_LAP = 'lap';
export const EVENT_FINISH = 'finish';
export const EVENT_WIN = 'win';
export const EVENT_SCRAPE = 'scrape'; // a wall kiss: sparks, shake, speed lost

export function createWorld(rng, trackIndex, carIndex) {
  const trackDef = TRACKS[Math.min(trackIndex, TRACKS.length - 1)];
  const track = buildTrack(trackDef.points, rng);

  // Setup grid positions: 4 cars total (player + 3 rivals)
  // Grid slots spaced 32 meters back from start line along dist
  const cars = [];
  const rivalConfigs = CARS.map((c, i) => ({ c, i })).filter(x => x.i !== carIndex);
  
  // Pick 3 rivals: rotate through available car types and colors
  const rivalDefs = [
    { ...CARS[(carIndex + 1) % CARS.length], colour: PALETTE_CAR_RIVAL(1) },
    { ...CARS[(carIndex + 2) % CARS.length], colour: PALETTE_CAR_RIVAL(2) },
    { ...CARS[carIndex], colour: PALETTE_CAR_RIVAL(3) }
  ];

  const allCarDefs = [
    { ...CARS[carIndex], colour: CARS[carIndex].color, isPlayer: true, skill: 1.0, name: CARS[carIndex].name, number: '01' },
    { ...rivalDefs[0], isPlayer: false, skill: 0.96, name: rivalDefs[0].name, number: '07' },
    { ...rivalDefs[1], isPlayer: false, skill: 0.94, name: rivalDefs[1].name, number: '12' },
    { ...rivalDefs[2], isPlayer: false, skill: 0.98, name: rivalDefs[2].name, number: '24' },
  ];

  for (let i = 0; i < 4; i++) {
    const def = allCarDefs[i];
    const startDist = -i * 28; // staggered behind start line
    const pt = track.pointAt((startDist % track.length + track.length) % track.length);
    cars.push({
      x: pt.x,
      y: pt.y,
      angle: pt.angle,
      speed: 0,
      slip: 0,
      dist: startDist,
      lap: 1,
      lapStart: startDist,
      lapTimes: [],
      finished: false,
      finishTime: 0,
      offTrack: false,
      drift: false,
      scrape: 0,
      colour: def.colour,
      name: def.name,
      number: def.number,
      isPlayer: def.isPlayer,
      skill: def.skill
    });
  }

  // Unwrapped distance tracking for lap counting: nearest() wraps its dist
  // at the start line, so each car keeps its previous sample index and a
  // running total distance that only moves forward from the grid.
  for (const car of cars) {
    const near = track.nearest(car.x, car.y);
    car.prevIndex = near.index;
    car.totalDist = car.dist; // the grid sits behind the line, so lap 1 ends exactly at the line
  }

  return {
    trackIndex,
    carIndex,
    phase: 'countdown',
    countdown: 3,
    countdownTime: 0,
    cars,
    positions: [0, 1, 2, 3],
    lap: 1,
    lapTimes: [],
    bestLap: 0,
    raceTime: 0,
    totalTime: 0,
    winner: null,
    results: [],
    particles: [],
    skidmarks: [],
    floats: [],
    shake: 0,
    time: 0,
    message: 'GET READY',
    messageTime: 2.5,
    track,
    events: []
  };
}

function PALETTE_CAR_RIVAL(idx) {
  const cols = ['#2fa8a0', '#f0a040', '#7a5fd0', '#d94f3d'];
  return cols[idx % cols.length];
}

export function step(state, input, dt) {
  state.events = [];
  state.time += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 4);
  if (state.messageTime > 0) state.messageTime -= dt;

  // Countdown phase
  if (state.phase === 'countdown') {
    state.countdownTime += dt;
    if (state.countdownTime >= 0.7) {
      state.countdownTime = 0;
      state.countdown--;
      if (state.countdown > 0) {
        state.events.push({ type: 'beep', val: state.countdown });
      } else if (state.countdown === 0) {
        state.message = 'GO!';
        state.messageTime = 1.0;
        state.events.push({ type: 'go' });
      } else {
        state.phase = 'race';
        state.message = '';
      }
    }
    updateParticles(state, dt);
    return state;
  }

  if (state.phase !== 'race') {
    updateParticles(state, dt);
    return state;
  }

  state.raceTime += dt;

  // Update Cars
  for (let i = 0; i < state.cars.length; i++) {
    const car = state.cars[i];
    if (car.finished) continue;

    const def = CARS[i === 0 ? state.carIndex : (i === 1 ? (state.carIndex + 1) % 3 : (i === 2 ? (state.carIndex + 2) % 3 : state.carIndex))];
    
    let throttle = false;
    let brake = false;
    let steer = 0;
    let drift = false;

    if (car.isPlayer) {
      throttle = input.throttle || true; // auto-accelerate default off/on per design: "auto-accelerate off"
      // let's check input explicitly: input.throttle
      throttle = input.throttle;
      brake = input.brake;
      steer = input.steer;
      drift = input.drift && car.speed > 40;
    } else {
      // AI logic
      aiDrive(car, state.track, state.cars, dt);
      throttle = car.aiThrottle;
      brake = car.aiBrake;
      steer = car.aiSteer;
      drift = car.aiDrift;
    }

    // Rubber banding
    let effectiveTopSpeed = def.topSpeed;
    if (!car.isPlayer) {
      const playerDist = state.cars[0].dist;
      const diff = car.dist - playerDist;
      if (diff > 250) effectiveTopSpeed *= 0.94;
      else if (diff < -250) effectiveTopSpeed *= 1.06;
    }

    // Speed physics
    const accelRate = def.accel;
    if (throttle) {
      car.speed = Math.min(effectiveTopSpeed, car.speed + accelRate * dt);
    } else if (brake) {
      car.speed = Math.max(-30, car.speed - 60 * dt);
    } else {
      // Natural deceleration
      car.speed = Math.max(0, car.speed - 22 * dt);
    }

    // Off-track sand drag
    const off = state.track.isOffTrack(car.x, car.y);
    car.offTrack = off;
    if (off) {
      // Sand drag cuts speed toward 70 km/h
      if (car.speed > 70) {
        car.speed = Math.max(70, car.speed - 35 * dt);
      }
      // Dust particles
      if (Math.random() < 0.4 && Math.abs(car.speed) > 20) {
        state.particles.push({
          x: car.x - Math.cos(car.angle) * 12 + (Math.random() - 0.5) * 10,
          y: car.y - Math.sin(car.angle) * 12 + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 20,
          vy: (Math.random() - 0.5) * 20,
          life: 0.5,
          maxLife: 0.5,
          type: 'dust',
          size: 4 + Math.random() * 4
        });
      }
    }

    // Wall collision / Scrape
    const wall = state.track.isWall(car.x, car.y);
    if (wall) {
      // Clamp back and scrape
      const nearest = state.track.nearest(car.x, car.y);
      const angleToCenter = Math.atan2(nearest.y - car.y, nearest.x - car.x);
      car.x = nearest.x - Math.cos(angleToCenter) * 90;
      car.y = nearest.y - Math.sin(angleToCenter) * 90;
      car.speed *= 0.82;
      car.scrape = 0.4;
      if (car.isPlayer) {
        state.shake = 0.5;
        state.events.push({ type: EVENT_SCRAPE });
      }
      // Sparks
      for (let s = 0; s < 6; s++) {
        state.particles.push({
          x: car.x,
          y: car.y,
          vx: (Math.random() - 0.5) * 160,
          vy: (Math.random() - 0.5) * 160,
          life: 0.3,
          maxLife: 0.3,
          type: 'spark',
          size: 2 + Math.random() * 3
        });
      }
    }

    // Steering & Slip
    car.drift = drift;
    const speedRatio = Math.min(1, car.speed / def.topSpeed);
    const steerRate = (0.9 + 1.9 * (1 - speedRatio)) * def.grip;
    car.angle += steer * steerRate * (drift ? 1.6 : 1.0) * dt;

    // Lateral slip
    const targetSlip = drift ? steer * car.speed * 0.12 : 0;
    car.slip += (targetSlip - car.slip) * Math.min(1, dt * 8);

    // Drift smoke & skid marks
    if (drift && Math.abs(car.speed) > 50) {
      if (Math.random() < 0.6) {
        state.particles.push({
          x: car.x - Math.cos(car.angle) * 14,
          y: car.y - Math.sin(car.angle) * 14,
          vx: (Math.random() - 0.5) * 15,
          vy: (Math.random() - 0.5) * 15,
          life: 0.4,
          maxLife: 0.4,
          type: 'smoke',
          size: 6 + Math.random() * 6
        });
      }
      // Add skid mark points
      if (state.skidmarks.length > 300) state.skidmarks.shift();
      state.skidmarks.push({
        x: car.x - Math.sin(car.angle) * 8,
        y: car.y + Math.cos(car.angle) * 8,
        life: 10.0
      });
    }

    // Move car in world (speed in km/h converted to units/s, e.g. 1 km/h = ~0.35 units/s)
    const moveSpeed = (car.speed / 3.6) * 2.2;
    const rad = car.angle;
    car.x += (Math.cos(rad) * moveSpeed - Math.sin(rad) * car.slip) * dt;
    car.y += (Math.sin(rad) * moveSpeed + Math.cos(rad) * car.slip) * dt;

    // Update track position (dist)
    const near = state.track.nearest(car.x, car.y);
    car.dist = near.dist;

    // Lap counting on unwrapped total distance: nearest() wraps its dist at
    // the start line, so accumulate the sample-index delta (wrap-corrected)
    // into a running total that only moves forward.
    const idx = near.index;
    let dIdx = idx - car.prevIndex;
    if (dIdx < -300) dIdx += 600;
    if (dIdx > 300) dIdx -= 600;
    car.totalDist += dIdx * (state.track.length / 600);
    car.prevIndex = idx;
    const trackLen = state.track.length;
    if (!car.finished && car.totalDist >= car.lap * trackLen) {
      const lapTime = state.raceTime - car.lapTimes.reduce((a, b) => a + b, 0);
      car.lapTimes.push(lapTime);
      if (car.isPlayer) {
        state.lapTimes.push(lapTime);
        if (state.bestLap === 0 || lapTime < state.bestLap) {
          state.bestLap = lapTime;
        }
        state.events.push({ type: EVENT_LAP, lap: car.lap, time: lapTime });
        state.floats.push({ text: `LAP ${car.lap}!`, x: car.x, y: car.y - 30, life: 1.5 });
      }
      car.lap++;
      if (car.lap > 3 && !car.finished) {
        car.finished = true;
        car.finishTime = state.raceTime;
        if (car.isPlayer) {
          state.events.push({ type: EVENT_FINISH });
        }
      }
    }
  }

  // Update race positions based on total distance (lap * track.length + dist)
  const scoredCars = state.cars.map((c, idx) => ({
    idx,
    totalDist: c.totalDist,
    finished: c.finished,
    finishTime: c.finishTime
  }));

  scoredCars.sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalDist - a.totalDist;
  });

  state.positions = scoredCars.map(s => s.idx);

  // Check if all cars finished
  if (state.cars.every(c => c.finished) && state.phase === 'race') {
    state.phase = 'results';
    state.winner = state.positions[0];
    state.results = state.positions.map(idx => ({
      name: state.cars[idx].name,
      colour: state.cars[idx].colour,
      totalTime: state.cars[idx].finishTime,
      bestLap: Math.min(...state.cars[idx].lapTimes)
    }));
    if (state.winner === 0) {
      state.events.push({ type: EVENT_WIN });
    } else {
      state.events.push({ type: EVENT_FINISH });
    }
  }

  updateParticles(state, dt);
  return state;
}

function aiDrive(car, track, cars, dt) {
  // Lookahead point based on speed
  const lookAheadDist = car.dist + Math.max(40, car.speed * 1.2);
  const targetPt = track.pointAt((lookAheadDist % track.length + track.length) % track.length);
  
  const angleToTarget = Math.atan2(targetPt.y - car.y, targetPt.x - car.x);
  let angleDiff = angleToTarget - car.angle;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

  car.aiSteer = Math.max(-1, Math.min(1, angleDiff * 3.5));

  // Curvature ahead for braking
  const curv = track.curvatureAt((car.dist + 60) % track.length);
  const targetSpeed = 210 * (1 - Math.min(1, Math.abs(curv) * 8)) * car.skill;

  if (car.speed > targetSpeed + 15) {
    car.aiThrottle = false;
    car.aiBrake = true;
  } else {
    car.aiThrottle = true;
    car.aiBrake = false;
  }

  // Slight drift in tight corners
  car.aiDrift = Math.abs(curv) > 0.08 && car.speed > 100 && Math.random() < 0.3;
}

function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
    }
  }

  for (let i = state.floats.length - 1; i >= 0; i--) {
    const f = state.floats[i];
    f.y -= 15 * dt;
    f.life -= dt;
    if (f.life <= 0) {
      state.floats.splice(i, 1);
    }
  }

  for (let i = state.skidmarks.length - 1; i >= 0; i--) {
    const sm = state.skidmarks[i];
    sm.life -= dt;
    if (sm.life <= 0) {
      state.skidmarks.splice(i, 1);
    }
  }
}

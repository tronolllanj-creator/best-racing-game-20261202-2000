export const SCREEN_TITLE = 0;
export const SCREEN_COUNTDOWN = 1;
export const SCREEN_RACE = 2;
export const SCREEN_PAUSED = 3;
export const SCREEN_RESULTS = 4;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = 1280;
  const H = 720;

  function draw(state, screen, best) {
    ctx.save();
    ctx.fillStyle = '#12100d';
    ctx.fillRect(0, 0, W, H);

    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      ctx.restore();
      return;
    }

    // Handle screen shake
    let shakeX = 0;
    let shakeY = 0;
    if (state.shake > 0) {
      shakeX = (Math.sin(state.time * 45) * state.shake * 6);
      shakeY = (Math.cos(state.time * 53) * state.shake * 6);
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // Camera setup following player
    const player = state.cars.find(c => c.isPlayer) || state.cars[0];
    const lookaheadX = Math.cos(player.angle) * 80;
    const lookaheadY = Math.sin(player.angle) * 80;
    const camX = W / 2 - (player.x + lookaheadX);
    const camY = H / 2 - (player.y + lookaheadY);

    ctx.save();
    ctx.translate(camX, camY);

    drawWorld(state);

    ctx.restore(); // restore camera
    ctx.restore(); // restore shake

    drawHUD(state, screen, best);

    if (screen === SCREEN_COUNTDOWN) {
      drawCountdownOverlay(state);
    } else if (screen === SCREEN_PAUSED) {
      drawPausedOverlay();
    } else if (screen === SCREEN_RESULTS) {
      drawResultsOverlay(state, best);
    }

    ctx.restore();
  }

  function drawWorld(state) {
    const track = state.track;
    if (!track) return;

    // 1. Sand background & decorations
    ctx.fillStyle = '#d9a066';
    // Sand far past the world edge: the camera has no zoom and follows the
    // player with an 80-unit lookahead, so the view can reach x -560 / y -440.
    ctx.fillRect(-700, -600, 4600, 3200);

    // Draw off-road decorations (scrub, cacti, rocks) pre-computed or static via state.decorations
    // Off-road decorations, placed deterministically from the track shape
    // so the same seed always draws the same desert.
    if (!state.decorations) {
      state.decorations = [];
      for (let i = 0; i < 90; i++) {
        const h = ((i * 2654435761) % 1000) / 1000;
        const p = track.points[(i * 37) % track.points.length];
        const side = i % 2 === 0 ? 1 : -1;
        const off = 150 + h * 260;
        const len = Math.hypot(p.dx, p.dy) || 1;
        state.decorations.push({
          x: p.x + (-p.dy / len) * side * off,
          y: p.y + (p.dx / len) * side * off,
          type: h < 0.4 ? 'rock' : h < 0.7 ? 'cactus' : 'scrub',
          r: 6 + h * 12,
          angle: h * Math.PI
        });
      }
    }
    if (state.decorations) {
      for (const d of state.decorations) {
        ctx.fillStyle = d.type === 'rock' ? '#8a5a3b' : d.type === 'cactus' ? '#4a6b52' : '#7a8a4a';
        if (d.type === 'rock') {
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (d.type === 'cactus') {
          ctx.fillRect(d.x - 3, d.y - 12, 6, 24);
          ctx.fillRect(d.x - 8, d.y - 6, 10, 4);
          ctx.fillRect(d.x + 2, d.y - 2, 10, 4);
        } else {
          // scrub
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, d.r, d.r * 0.6, d.angle, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 2. Skid marks (world stores dots: x, y, life)
    for (const sm of state.skidmarks) {
      ctx.fillStyle = '#2b2f36';
      ctx.globalAlpha = Math.max(0, sm.life / 10);
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1.0;
    }

    // 3. Track Runoff / Edges / Asphalt Ribbon
    const pts = track.points;
    const halfW = track.halfWidth;
    const runoff = 90;

    // Draw Runoff / Curb Base
    ctx.beginPath();
    for (let i = 0; i <= pts.length; i++) {
      const p = pts[i % pts.length];
      const segLen = Math.hypot(p.dx, p.dy) || 1;
      const nx = -p.dy / segLen;
      const ny = p.dx / segLen;
      const rx = p.x + nx * runoff;
      const ry = p.y + ny * runoff;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    for (let i = pts.length; i >= 0; i--) {
      const p = pts[i % pts.length];
      const segLen = Math.hypot(p.dx, p.dy) || 1;
      const nx = -p.dy / segLen;
      const ny = p.dx / segLen;
      const rx = p.x - nx * runoff;
      const ry = p.y - ny * runoff;
      ctx.lineTo(rx, ry);
    }
    ctx.fillStyle = '#c08a4e';
    ctx.fill();

    // Draw Asphalt Ribbon
    ctx.beginPath();
    for (let i = 0; i <= pts.length; i++) {
      const p = pts[i % pts.length];
      const segLen = Math.hypot(p.dx, p.dy) || 1;
      const nx = -p.dy / segLen;
      const ny = p.dx / segLen;
      const rx = p.x + nx * halfW;
      const ry = p.y + ny * halfW;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    for (let i = pts.length; i >= 0; i--) {
      const p = pts[i % pts.length];
      const segLen = Math.hypot(p.dx, p.dy) || 1;
      const nx = -p.dy / segLen;
      const ny = p.dx / segLen;
      const rx = p.x - nx * halfW;
      const ry = p.y - ny * halfW;
      ctx.lineTo(rx, ry);
    }
    ctx.fillStyle = '#3a3f46';
    ctx.fill();

    // Draw Curbs (Red / White segments)
    drawCurbs(pts, halfW);

    // Dashed centre line
    ctx.strokeStyle = '#f2ede4';
    ctx.lineWidth = 4;
    ctx.setLineDash([16, 16]);
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);

    // Checkered start/finish line at dist 0
    drawStartFinishLine(pts[0]);

    // 4. Particles (smoke, dust, sparks)
    for (const p of state.particles) {
      if (p.type === 'smoke') {
        ctx.fillStyle = '#cfd8de';
        ctx.globalAlpha = p.life / p.maxLife;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (2 - p.life / p.maxLife), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
      } else if (p.type === 'dust') {
        ctx.fillStyle = '#d9a066';
        ctx.globalAlpha = p.life / p.maxLife;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
      } else if (p.type === 'spark') {
        ctx.strokeStyle = '#ffd94d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
        ctx.stroke();
      }
    }

    // 5. Cars
    for (const car of state.cars) {
      drawCar(car);
    }

    // 6. Floating text
    for (const f of state.floats) {
      ctx.fillStyle = f.color || '#f2ede4';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
    }
  }

  function drawCurbs(pts, halfW) {
    const segLen = 20;
    let distAcc = 0;
    for (let i = 0; i < pts.length; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % pts.length];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy);
      const nx = -dy / len;
      const ny = dx / len;

      let curr = 0;
      while (curr < len) {
        const t1 = curr / len;
        const t2 = Math.min(1, (curr + 10) / len);
        const x1 = p1.x + dx * t1;
        const y1 = p1.y + dy * t1;
        const x2 = p1.x + dx * t2;
        const y2 = p1.y + dy * t2;

        const isRed = Math.floor(distAcc / 10) % 2 === 0;
        ctx.fillStyle = isRed ? '#d94f3d' : '#f2ede4';

        // Left curb
        ctx.beginPath();
        ctx.moveTo(x1 + nx * halfW, y1 + ny * halfW);
        ctx.lineTo(x2 + nx * halfW, y2 + ny * halfW);
        ctx.lineTo(x2 + nx * (halfW + 6), y2 + ny * (halfW + 6));
        ctx.lineTo(x1 + nx * (halfW + 6), y1 + ny * (halfW + 6));
        ctx.closePath();
        ctx.fill();

        // Right curb
        ctx.beginPath();
        ctx.moveTo(x1 - nx * halfW, y1 - ny * halfW);
        ctx.lineTo(x2 - nx * halfW, y2 - ny * halfW);
        ctx.lineTo(x2 - nx * (halfW + 6), y2 - ny * (halfW + 6));
        ctx.lineTo(x1 - nx * (halfW + 6), y1 - ny * (halfW + 6));
        ctx.closePath();
        ctx.fill();

        curr += 10;
        distAcc += 10;
      }
    }
  }

  function drawStartFinishLine(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const angle = Math.atan2(p.dy, p.dx);
    ctx.rotate(angle);

    const halfW = 46;
    const squares = 8;
    const sqW = (halfW * 2) / squares;

    for (let i = 0; i < squares; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#f2ede4' : '#2b2f36';
      ctx.fillRect(-halfW + i * sqW, -6, sqW, 12);
    }
    ctx.restore();
  }

  function drawCar(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    // Car heading adjusted by slip angle if drifting
    const drawAngle = car.angle + (car.slip * 0.15);
    ctx.rotate(drawAngle);

    // Wheels
    ctx.fillStyle = '#2b2f36';
    ctx.fillRect(-14, -18, 8, 5);
    ctx.fillRect(6, -18, 8, 5);
    ctx.fillRect(-14, 13, 8, 5);
    ctx.fillRect(6, 13, 8, 5);

    // Body
    ctx.fillStyle = car.colour;
    ctx.beginPath();
    ctx.roundRect(-16, -14, 32, 28, 6);
    ctx.fill();

    // Nose / Hood highlight
    ctx.fillStyle = '#2b2f36';
    ctx.fillRect(10, -8, 4, 16);

    // Cockpit / Roof
    ctx.fillStyle = '#2b2f36';
    ctx.beginPath();
    ctx.roundRect(-6, -10, 16, 20, 4);
    ctx.fill();

    // Windshield
    ctx.fillStyle = '#cfd8de';
    ctx.fillRect(4, -8, 4, 16);

    // Roof number
    ctx.fillStyle = '#f2ede4';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.number, 1, 0);

    // Rear wing
    ctx.fillStyle = car.colour;
    ctx.fillRect(-16, -15, 4, 30);
    ctx.fillStyle = '#2b2f36';
    ctx.fillRect(-15, -13, 2, 26);

    // Headlights
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(14, -11, 3, 4);
    ctx.fillRect(14, 7, 3, 4);

    ctx.restore();
  }

  function drawHUD(state, screen, best) {
    if (screen !== SCREEN_RACE && screen !== SCREEN_PAUSED && screen !== SCREEN_COUNTDOWN) return;

    const player = state.cars.find(c => c.isPlayer) || state.cars[0];
    const lap = Math.min(3, player.lap);
    const speed = Math.round(Math.abs(player.speed));

    // Find player position
    const posIdx = state.positions.indexOf(state.cars.indexOf(player));
    const posStr = posIdx >= 0 ? `P${posIdx + 1}/4` : 'P4/4';

    // Top-left: LAP and lap times
    ctx.fillStyle = '#12100db3';
    ctx.fillRect(20, 20, 220, 140);
    ctx.strokeStyle = '#9ab0c0';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 220, 140);

    ctx.fillStyle = '#f2ede4';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LAP ${lap}/3`, 35, 55);

    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#9ab0c0';
    ctx.fillText('LAP TIMES:', 35, 85);
    let ly = 105;
    for (let i = 0; i < player.lapTimes.length; i++) {
      ctx.fillStyle = '#f2ede4';
      ctx.fillText(`Lap ${i + 1}: ${formatTime(player.lapTimes[i])}`, 35, ly);
      ly += 18;
    }

    // Top-right: Speed and Position
    ctx.fillStyle = '#12100db3';
    ctx.fillRect(W - 240, 20, 220, 100);
    ctx.strokeRect(W - 240, 20, 220, 100);

    ctx.fillStyle = '#f2ede4';
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${speed} KM/H`, W - 35, 60);

    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#59d867';
    ctx.fillText(posStr, W - 35, 98);

    // Top-centre: Timer & Best Lap
    ctx.fillStyle = '#12100db3';
    ctx.fillRect(W / 2 - 130, 20, 260, 60);
    ctx.strokeRect(W / 2 - 130, 20, 260, 60);

    ctx.fillStyle = '#9ab0c0';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TIME', W / 2 - 65, 38);
    ctx.fillText('BEST LAP', W / 2 + 65, 38);

    ctx.fillStyle = '#f2ede4';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(formatTime(state.raceTime), W / 2 - 65, 62);
    ctx.fillText(state.bestLap < Infinity ? formatTime(state.bestLap) : '--:--', W / 2 + 65, 62);

    // Bottom-right: Minimap
    const mapX = W - 210;
    const mapY = H - 210;
    const mapSize = 190;
    ctx.fillStyle = '#12100db3';
    ctx.fillRect(mapX, mapY, mapSize, mapSize);
    ctx.strokeRect(mapX, mapY, mapSize, mapSize);

    if (state.track && state.track.points) {
      const pts = state.track.points;
      // Find bounding box of track
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of pts) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const tW = maxX - minX || 1;
      const tH = maxY - minY || 1;
      const scale = (mapSize - 40) / Math.max(tW, tH);
      const offX = mapX + mapSize / 2 - ((minX + maxX) / 2) * scale;
      const offY = mapY + mapSize / 2 - ((minY + maxY) / 2) * scale;

      ctx.strokeStyle = '#9ab0c0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const mx = p.x * scale + offX;
        const my = p.y * scale + offY;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      }
      ctx.closePath();
      ctx.stroke();

      // Car dots on minimap
      for (const car of state.cars) {
        const mx = car.x * scale + offX;
        const my = car.y * scale + offY;
        ctx.fillStyle = car.colour;
        ctx.beginPath();
        ctx.arc(mx, my, car.isPlayer ? 5 : 3, 0, Math.PI * 2);
        ctx.fill();
        if (car.isPlayer) {
          ctx.strokeStyle = '#f2ede4';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }

    // Context prompts / bottom messages
    if (player.offTrack) {
      drawBanner('OFF TRACK', '#e05a4e');
    } else if (player.drift) {
      drawBanner('DRIFT!', '#f0a040');
    } else if (lap === 3 && player.lapTimes.length === 2) {
      drawBanner('FINAL LAP!', '#59d867');
    }
  }

  function drawBanner(text, color) {
    ctx.save();
    ctx.fillStyle = '#12100db3';
    ctx.fillRect(W / 2 - 150, H - 90, 300, 45);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 150, H - 90, 300, 45);

    ctx.fillStyle = color;
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, H - 67);
    ctx.restore();
  }

  function drawCountdownOverlay(state) {
    // 3 red lights then green
    const count = Math.ceil(state.countdownTime);
    ctx.fillStyle = '#12100db3';
    ctx.fillRect(W / 2 - 140, 100, 280, 90);
    ctx.strokeStyle = '#9ab0c0';
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 140, 100, 280, 90);

    const lights = [1, 2, 3];
    for (let i = 0; i < 3; i++) {
      const lx = W / 2 - 80 + i * 80;
      const ly = 145;
      const lit = count <= (3 - i) && count > 0;
      const isGo = state.countdownTime <= 0;

      ctx.fillStyle = isGo ? '#59d867' : lit ? '#e05a4e' : '#2b2f36';
      ctx.beginPath();
      ctx.arc(lx, ly, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f2ede4';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.fillStyle = '#f2ede4';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.countdownTime > 0 ? `GET READY` : 'GO!', W / 2, 220);
  }

  function drawPausedOverlay() {
    ctx.fillStyle = '#12100dcc';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#12100db3';
    ctx.fillRect(W / 2 - 200, H / 2 - 120, 400, 240);
    ctx.strokeStyle = '#9ab0c0';
    ctx.lineWidth = 3;
    ctx.strokeRect(W / 2 - 200, H / 2 - 120, 400, 240);

    ctx.fillStyle = '#f2ede4';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, H / 2 - 55);

    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#9ab0c0';
    ctx.fillText('Press P or ESC to Resume', W / 2, H / 2 - 5);
    ctx.fillText('Press R to Restart', W / 2, H / 2 + 30);
    ctx.fillText('Press M to Toggle Audio', W / 2, H / 2 + 65);
  }

  function drawResultsOverlay(state, best) {
    ctx.fillStyle = '#12100dee';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#12100db3';
    ctx.fillRect(W / 2 - 320, H / 2 - 220, 640, 440);
    ctx.strokeStyle = '#9ab0c0';
    ctx.lineWidth = 3;
    ctx.strokeRect(W / 2 - 320, H / 2 - 220, 640, 440);

    ctx.fillStyle = '#f2ede4';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RACE RESULTS', W / 2, H / 2 - 165);

    // Results table header
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#9ab0c0';
    ctx.textAlign = 'left';
    ctx.fillText('POS', W / 2 - 270, H / 2 - 120);
    ctx.fillText('DRIVER', W / 2 - 200, H / 2 - 120);
    ctx.textAlign = 'right';
    ctx.fillText('BEST LAP', W / 2 + 100, H / 2 - 120);
    ctx.fillText('TOTAL TIME', W / 2 + 270, H / 2 - 120);

    let ry = H / 2 - 90;
    for (let i = 0; i < state.results.length; i++) {
      const res = state.results[i];
      const isPlayer = res.isPlayer;

      if (isPlayer) {
        ctx.fillStyle = '#2b2f36';
        ctx.fillRect(W / 2 - 300, ry - 18, 600, 32);
      }

      ctx.fillStyle = res.colour || '#f2ede4';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}`, W / 2 - 270, ry);
      ctx.fillText(res.name, W / 2 - 200, ry);

      ctx.fillStyle = '#f2ede4';
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(formatTime(res.bestLap), W / 2 + 100, ry);
      ctx.fillText(formatTime(res.totalTime), W / 2 + 270, ry);

      ry += 42;
    }

    ctx.fillStyle = '#59d867';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    const playerWin = state.results[0] && state.results[0].isPlayer;
    ctx.fillText(playerWin ? 'VICTORY! GREAT RACE!' : 'RACE COMPLETE', W / 2, H / 2 + 160);

    ctx.fillStyle = '#9ab0c0';
    ctx.font = '14px sans-serif';
    ctx.fillText('Press ENTER for New Race | Press R to Restart', W / 2, H / 2 + 195);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = '#12100d';
    ctx.fillRect(0, 0, W, H);

    // Title Header
    ctx.fillStyle = '#d94f3d';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CINDER PEAK GRAND PRIX', W / 2, 110);

    ctx.fillStyle = '#9ab0c0';
    ctx.font = '18px sans-serif';
    ctx.fillText('A High-Octane Desert Racing Experience', W / 2, 150);

    // Car Select Box
    const carX = W / 2 - 280;
    const carY = 220;
    ctx.fillStyle = '#12100db3';
    ctx.fillRect(carX, carY, 260, 260);
    ctx.strokeStyle = '#9ab0c0';
    ctx.lineWidth = 2;
    ctx.strokeRect(carX, carY, 260, 260);

    ctx.fillStyle = '#f2ede4';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHOOSE CAR', carX + 130, carY + 35);

    const carsData = [
      { name: 'COMET GT', topSpeed: '212 km/h', accel: '26', grip: '1.0' },
      { name: 'MULE 4x4', topSpeed: '188 km/h', accel: '32', grip: '1.25' },
      { name: 'SPARK RS', topSpeed: '198 km/h', accel: '38', grip: '0.8' }
    ];
    const curCar = carsData[state.carIndex];
    ctx.fillStyle = '#f0a040';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`< ${curCar.name} >`, carX + 130, carY + 90);

    ctx.fillStyle = '#9ab0c0';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Top Speed: ${curCar.topSpeed}`, carX + 30, carY + 140);
    ctx.fillText(`Acceleration: ${curCar.accel}`, carX + 30, carY + 175);
    ctx.fillText(`Grip: ${curCar.grip}`, carX + 30, carY + 210);

    // Track Select Box
    const trackX = W / 2 + 20;
    const trackY = 220;
    ctx.fillStyle = '#12100db3';
    ctx.fillRect(trackX, trackY, 260, 260);
    ctx.strokeStyle = '#9ab0c0';
    ctx.lineWidth = 2;
    ctx.strokeRect(trackX, trackY, 260, 260);

    ctx.fillStyle = '#f2ede4';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHOOSE TRACK', trackX + 130, trackY + 35);

    const tracksData = [
      { name: 'CINDER LOOP', desc: 'Long straights & hairpins' },
      { name: 'MESA SERPENT', desc: 'S-curves & tight apexes' }
    ];
    const curTrack = tracksData[state.trackIndex];
    ctx.fillStyle = '#59d867';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`< ${curTrack.name} >`, trackX + 130, trackY + 90);

    ctx.fillStyle = '#9ab0c0';
    ctx.font = '14px sans-serif';
    ctx.fillText(curTrack.desc, trackX + 130, trackY + 150);

    // Best total display
    ctx.fillStyle = '#12100db3';
    ctx.fillRect(W / 2 - 280, 510, 560, 70);
    ctx.strokeRect(W / 2 - 280, 510, 560, 70);

    ctx.fillStyle = '#9ab0c0';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PERSONAL BEST TOTAL TIME', W / 2, 535);
    ctx.fillStyle = '#f2ede4';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(best && best < Infinity ? formatTime(best) : '--:--', W / 2, 562);

    // Footer instructions
    ctx.fillStyle = '#f2ede4';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Press ARROWS / A/D to Select | Press ENTER to Start Race', W / 2, 630);
  }

  function formatTime(sec) {
    if (sec === undefined || sec === null || sec >= Infinity) return '--:--.--';
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    const ms = Math.floor((sec % 1) * 100);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}.${ms < 10 ? '0' : ''}${ms}`;
  }

  return {
    draw
  };
}

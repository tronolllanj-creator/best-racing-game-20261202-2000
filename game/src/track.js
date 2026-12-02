export function buildTrack(controlPoints, rng) {
  const sampleCount = 600;
  const points = [];
  const cp = controlPoints;
  const n = cp.length;

  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
    const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
    return [x, y];
  }

  let cumulativeLengths = [0];
  let rawSamples = [];

  const stepsPerSegment = Math.ceil(sampleCount / n);
  for (let i = 0; i < n; i++) {
    const p0 = cp[(i - 1 + n) % n];
    const p1 = cp[i];
    const p2 = cp[(i + 1) % n];
    const p3 = cp[(i + 2) % n];

    for (let j = 0; j < stepsPerSegment; j++) {
      const t = j / stepsPerSegment;
      rawSamples.push(catmullRom(p0, p1, p2, p3, t));
    }
  }

  while (rawSamples.length < sampleCount) {
    rawSamples.push(rawSamples[rawSamples.length - 1]);
  }
  if (rawSamples.length > sampleCount) {
    rawSamples = rawSamples.slice(0, sampleCount);
  }

  let totalLength = 0;
  for (let i = 0; i < sampleCount; i++) {
    const p1 = rawSamples[i];
    const p2 = rawSamples[(i + 1) % sampleCount];
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const dist = Math.hypot(dx, dy);
    totalLength += dist;
    points.push({
      x: p1[0],
      y: p1[1],
      dist: totalLength - dist,
      dx,
      dy,
      angle: Math.atan2(dy, dx)
    });
  }

  for (let i = 0; i < sampleCount; i++) {
    points[i].totalDist = totalLength;
  }

  function pointAt(dist) {
    let target = dist % totalLength;
    if (target < 0) target += totalLength;
    let low = 0;
    let high = sampleCount - 1;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (points[mid].dist < target) {
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    const idx = Math.max(0, high);
    const nextIdx = (idx + 1) % sampleCount;
    const p1 = points[idx];
    const p2 = points[nextIdx];
    let span = p2.dist - p1.dist;
    if (span < 0) span += totalLength;
    const d = target - p1.dist;
    const t = span > 0 ? Math.max(0, Math.min(1, d / span)) : 0;
    return {
      x: p1.x + (p2.x - p1.x) * t,
      y: p1.y + (p2.y - p1.y) * t,
      angle: p1.angle,
      dx: p1.dx,
      dy: p1.dy
    };
  }

  function nearest(x, y) {
    let minDistSq = Infinity;
    let bestIndex = 0;
    for (let i = 0; i < sampleCount; i++) {
      const p = points[i];
      const dx = x - p.x;
      const dy = y - p.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < minDistSq) {
        minDistSq = dSq;
        bestIndex = i;
      }
    }
    const p = points[bestIndex];
    const nx = x - p.x;
    const ny = y - p.y;
    const normalX = -Math.sin(p.angle);
    const normalY = Math.cos(p.angle);
    const lateral = nx * normalX + ny * normalY;
    const forward = nx * Math.cos(p.angle) + ny * Math.sin(p.angle);
    return {
      dist: p.dist + forward,
      index: bestIndex,
      dx: p.dx,
      dy: p.dy,
      lateral
    };
  }

  function curvatureAt(dist) {
    const p1 = pointAt(dist - 15);
    const p2 = pointAt(dist);
    const p3 = pointAt(dist + 15);
    const a1 = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    const a2 = Math.atan2(p3.y - p2.y, p3.x - p2.x);
    let da = a2 - a1;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    return da / 30;
  }

  function isOffTrack(x, y) {
    const res = nearest(x, y);
    return Math.abs(res.lateral) > 46;
  }

  function isWall(x, y) {
    const res = nearest(x, y);
    return Math.abs(res.lateral) > 90;
  }

  return {
    points,
    length: totalLength,
    halfWidth: 46, // road half-width in world units
    sampleCount,
    pointAt,
    nearest,
    curvatureAt,
    isOffTrack,
    isWall
  };
}

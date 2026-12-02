export function mulberry32(seed) {
  let t = seed >>> 0; // coerce the seed to an unsigned 32-bit integer
  return function() {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRng(seed) {
  const gen = mulberry32(seed);
  return {
    next: () => gen(),
    range: (min, max) => min + gen() * (max - min),
    int: (min, max) => Math.floor(min + gen() * (max - min + 1)),
    pick: (arr) => arr[Math.floor(gen() * arr.length)]
  };
}

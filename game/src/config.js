export const CONFIG = {
  width: 1280,
  height: 720,
  worldWidth: 2600,
  worldHeight: 1800,
  roadHalfWidth: 46,
  runoffHalfWidth: 90,
  laps: 3,
  fixedStep: 1 / 60
};

export const PALETTE = {
  sand: '#d9a066',
  sandDark: '#c08a4e',
  rock: '#8a5a3b',
  scrub: '#7a8a4a',
  cactus: '#4a6b52',
  asphalt: '#3a3f46',
  asphaltEdge: '#2b2f36',
  curbRed: '#d94f3d',
  curbWhite: '#f2ede4',
  line: '#f2ede4',
  carRed: '#d94f3d',
  carTeal: '#2fa8a0',
  carAmber: '#f0a040',
  carViolet: '#7a5fd0',
  carWhite: '#f2ede4',
  carDark: '#2b2f36',
  smoke: '#cfd8de',
  dust: '#d9a066',
  spark: '#ffd94d',
  hudText: '#f2ede4',
  hudDim: '#9ab0c0',
  amber: '#f0a040',
  green: '#59d867',
  red: '#e05a4e',
  panel: '#12100db3',
  text: '#efe6d0',
  muted: '#9a8f7a'
};

export const TRACKS = [
  {
    name: 'CINDER LOOP',
    description: 'A long north straight, tight hairpin, and rhythmic S-curves.',
    points: [
      [450, 1350],
      [450, 700],
      [750, 420],
      [1350, 380],
      [1950, 420],
      [2250, 750],
      [2150, 1150],
      [1800, 1420],
      [1500, 1180],
      [1200, 1500],
      [800, 1500]
    ]
  },
  {
    name: 'MESA SERPENT',
    description: 'Technical S-curves and the tightest hairpin on the grid.',
    points: [
      [500, 1400],
      [500, 900],
      [800, 550],
      [1200, 700],
      [1500, 450],
      [1900, 600],
      [2200, 950],
      [2000, 1350],
      [1600, 1500],
      [1400, 1150],
      [1100, 1400],
      [800, 1550]
    ]
  }
];

export const CARS = [
  {
    name: 'COMET GT',
    topSpeed: 212, // fastest on the straights, loosest in the hairpin
    accel: 26,
    grip: 1.0,
    colorKey: 'carRed',
    color: '#d94f3d'
  },
  {
    name: 'MULE 4x4',
    topSpeed: 188,
    accel: 32,
    grip: 1.25,
    colorKey: 'carTeal',
    color: '#2fa8a0'
  },
  {
    name: 'SPARK RS',
    topSpeed: 198,
    accel: 38,
    grip: 0.8,
    colorKey: 'carAmber',
    color: '#f0a040'
  }
];

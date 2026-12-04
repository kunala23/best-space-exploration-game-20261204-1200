// Starlight Surveyor — every tuned number and named thing in one place.
// Nothing here is copied from another game: names, planets and numbers are
// original to this entry.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The Halcyon Reach is one star system, 5600 x 4800 units across — wide
// enough that even the farthest orbit (Ruin of Ael, 2280 from the star)
// stays inside the map with room to fly around it.
export const WORLD_W = 5600;
export const WORLD_H = 4800;

export const MISSION_MINUTES = 8;
export const MISSION_SECONDS = MISSION_MINUTES * 60;

// Ship handling: thrust is a decision, because it burns fuel.
export const SHIP = {
  turnRate: 3.4,          // radians per second
  thrust: 260,            // acceleration, units / s^2
  maxSpeed: 340,
  brake: 320,             // deceleration while braking
  drag: 0.12,             // gentle space drag so drift stays controllable
  fuelMax: 100,
  thrustFuelPerSec: 6.5,  // full thrust drains the tank in ~15 s
  scanFuelCost: 2,        // one scan ping
  hullMax: 100,
  cargoMax: 24,           // cargo hold slots
  autopilotTurn: 2.6,
  autopilotThrust: 200,
};

export const ECONOMY = {
  orePrice: 12,      // credits per unit of ore sold at a station
  icePrice: 9,       // credits per unit of water ice
  exoticPrice: 40,   // credits per unit of exotic matter
  refuelPricePerUnit: 1, // credits per unit of fuel bought at a station
  surveyBonus: 25,   // credits for logging a new discovery
  fullSurveyBonus: 150, // credits for surveying every planet
};

export const HAZARDS = {
  asteroidDamage: 14,
  asteroidKnock: 140,
  starHeatRadius: 330,   // inside this, hull burns
  starHeatPerSec: 9,
  starScoopRadius: 420,  // inside this, flying slow scoops fuel
  starScoopPerSec: 4,
  flareWarningSec: 6,
};

// Planets of the Halcyon Reach. Each has one discovery and one resource.
// `orbit` is distance from the star; `angle` is its starting position.
export const PLANETS = [
  {
    id: 'talos', name: 'Talos', kind: 'rocky', orbit: 520, angle: 0.6,
    radius: 46, color: '#c98a4b', detail: '#8a5a2e',
    resource: 'ore', yieldMin: 3, yieldMax: 5,
    discovery: 'Basalt canyons hide veins of raw ore.',
    blurb: 'A scorched rocky world, closest to the star.',
  },
  {
    id: 'vesh', name: 'Vesh', kind: 'ocean', orbit: 760, angle: 2.4,
    radius: 54, color: '#3f8fd2', detail: '#1d5a8a',
    resource: 'ice', yieldMin: 3, yieldMax: 5,
    discovery: 'A subsurface ocean glints beneath cracked ice.',
    blurb: 'A blue ocean world under a thin frozen skin.',
  },
  {
    id: 'myrr', name: 'Myrr', kind: 'jungle', orbit: 1010, angle: 4.1,
    radius: 58, color: '#4fae5f', detail: '#2a6e38',
    resource: 'ore', yieldMin: 2, yieldMax: 4,
    discovery: 'Fungal forests pulse with faint biolight.',
    blurb: 'A green jungle world that glows at night.',
  },
  {
    id: 'keth', name: 'Keth', kind: 'desert', orbit: 1280, angle: 5.6,
    radius: 50, color: '#d8b25e', detail: '#9a7a34',
    resource: 'ice', yieldMin: 2, yieldMax: 4,
    discovery: 'Buried glaciers sleep under the dunes.',
    blurb: 'A desert world with ice locked below the sand.',
  },
  {
    id: 'orun', name: 'Orun', kind: 'gas', orbit: 1620, angle: 1.2,
    radius: 84, color: '#b78fd2', detail: '#7a5296',
    resource: 'exotic', yieldMin: 1, yieldMax: 3,
    discovery: 'Storm cells crackle with exotic matter.',
    blurb: 'A banded gas giant, rich and dangerous.',
  },
  {
    id: 'sable', name: 'Sable', kind: 'ice', orbit: 1950, angle: 3.3,
    radius: 44, color: '#a8c8e0', detail: '#5f87a8',
    resource: 'ice', yieldMin: 3, yieldMax: 6,
    discovery: 'Geysers vent frozen spray into orbit.',
    blurb: 'A far ice world, cold and quiet.',
  },
  {
    id: 'ruin', name: 'Ruin of Ael', kind: 'ruin', orbit: 2280, angle: 5.0,
    radius: 40, color: '#8f9bb0', detail: '#4c5568',
    resource: 'exotic', yieldMin: 2, yieldMax: 4,
    discovery: 'An alien monolith hums a low, patient note.',
    blurb: 'The farthest site: a dead world with one live secret.',
  },
];

// Fixed sites that are not planets: stations, anomalies, the belt.
export const STATIONS = [
  { id: 'haven', name: 'Haven Station', x: 0, y: 0, dx: 260, dy: -190, radius: 34 },
  { id: 'lantern', name: 'Lantern Outpost', x: 0, y: 0, dx: -420, dy: 560, radius: 30 },
];

export const ANOMALIES = [
  { id: 'whisper', name: 'Whisper Anomaly', dx: 900, dy: -700, radius: 26, bonus: 30 },
  { id: 'choir', name: 'Choir Signal', dx: -1100, dy: -420, radius: 26, bonus: 30 },
  { id: 'ember', name: 'Ember Wreck', dx: 620, dy: 900, radius: 26, bonus: 30 },
];

export const STAR = { name: 'Halcyon', radius: 120 };

// Score weights shown on the end screen.
export const SCORE = {
  perDiscovery: 100,
  perCredit: 1,
  timeBonusPerSec: 2,
  hullBonusPerPoint: 1,
};

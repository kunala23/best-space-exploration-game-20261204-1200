// The Halcyon Reach: one star, seven planets on slow orbits, two stations,
// three anomalies, one asteroid belt, and a field of background stars.
// Everything is placed from a seed, so the same seed always builds the
// same system — and a new seed builds a new one.

import {
  ANOMALIES, PLANETS, STAR, STATIONS, WORLD_H, WORLD_W,
} from './config.js';
import { makeRng } from './random.js';

export const STAR_POS = { x: WORLD_W / 2, y: WORLD_H / 2 };

export function buildWorld(seed) {
  const rng = makeRng(seed);

  // Background stars: fixed points in world space, drawn with parallax.
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: rng.range(0, WORLD_W),
      y: rng.range(0, WORLD_H),
      size: rng.range(0.6, 2.2),
      twinkle: rng.range(0, Math.PI * 2),
      layer: rng.pick([0.15, 0.3, 0.5]),
      warm: rng.chance(0.22),
    });
  }

  // Planets ride slow circular orbits around the star.
  const planets = PLANETS.map((def) => ({
    ...def,
    angle: def.angle,
    // Orbit speed falls with distance: inner worlds hurry, outer ones drift.
    orbitSpeed: 0.022 / Math.sqrt(def.orbit / 500),
    x: STAR_POS.x + Math.cos(def.angle) * def.orbit,
    y: STAR_POS.y + Math.sin(def.angle) * def.orbit,
    surveyed: false,
    scanned: false,
    spin: rng.range(0, Math.PI * 2),
    spinSpeed: rng.range(0.05, 0.3),
    // Each planet gets its own small moons / rings for character.
    moons: def.kind === 'gas'
      ? [{ r: def.radius + 26, a: rng.range(0, 6.28), s: 0.11 }]
      : [],
    ring: def.kind === 'gas' || def.kind === 'ice',
  }));

  // Stations sit at fixed offsets from the star.
  const stations = STATIONS.map((def) => ({
    ...def,
    x: STAR_POS.x + def.dx,
    y: STAR_POS.y + def.dy,
    spin: rng.range(0, Math.PI * 2),
  }));

  const anomalies = ANOMALIES.map((def) => ({
    ...def,
    x: STAR_POS.x + def.dx,
    y: STAR_POS.y + def.dy,
    visited: false,
    pulse: rng.range(0, Math.PI * 2),
  }));

  // The asteroid belt: a ring of rocks between Myrr and Keth.
  const asteroids = [];
  for (let i = 0; i < 90; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(1080, 1220);
    asteroids.push({
      x: STAR_POS.x + Math.cos(a) * r,
      y: STAR_POS.y + Math.sin(a) * r,
      radius: rng.range(6, 18),
      spin: rng.range(0, Math.PI * 2),
      spinSpeed: rng.range(-0.6, 0.6),
      drift: rng.range(0.02, 0.06),
      angle: a,
      orbit: r,
      shade: rng.range(0.35, 0.75),
    });
  }

  // Nebula clouds: big soft colour washes for depth.
  const nebulae = [
    { x: STAR_POS.x - 900, y: STAR_POS.y - 800, r: 620, hue: '80,60,160' },
    { x: STAR_POS.x + 1100, y: STAR_POS.y + 700, r: 700, hue: '20,90,140' },
    { x: STAR_POS.x + 300, y: STAR_POS.y - 1100, r: 520, hue: '150,60,80' },
    { x: STAR_POS.x - 1300, y: STAR_POS.y + 500, r: 560, hue: '30,110,90' },
  ];

  return {
    seed, stars, planets, stations, anomalies, asteroids, nebulae,
    star: { ...STAR, x: STAR_POS.x, y: STAR_POS.y },
    time: 0,
  };
}

// Advance orbits, spins and pulses by dt seconds.
export function tickWorld(world, dt) {
  world.time += dt;
  for (const p of world.planets) {
    p.angle += p.orbitSpeed * dt;
    p.x = STAR_POS.x + Math.cos(p.angle) * p.orbit;
    p.y = STAR_POS.y + Math.sin(p.angle) * p.orbit;
    p.spin += p.spinSpeed * dt;
  }
  for (const s of world.stations) s.spin += 0.25 * dt;
  for (const a of world.anomalies) a.pulse += 1.4 * dt;
  for (const rock of world.asteroids) {
    rock.angle += rock.drift * dt;
    rock.x = STAR_POS.x + Math.cos(rock.angle) * rock.orbit;
    rock.y = STAR_POS.y + Math.sin(rock.angle) * rock.orbit;
    rock.spin += rock.spinSpeed * dt;
  }
}

// Distance between two points.
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// The nearest planet within `maxDist` of a point, or null.
export function nearestPlanet(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const p of world.planets) {
    const d = dist(x, y, p.x, p.y);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

// The nearest station within `maxDist` of a point, or null.
export function nearestStation(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of world.stations) {
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}

// The nearest anomaly within `maxDist` of a point, or null.
export function nearestAnomaly(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const a of world.anomalies) {
    const d = dist(x, y, a.x, a.y);
    if (d < bestD) { best = a; bestD = d; }
  }
  return best;
}

// The survey ship Kestrel: position, velocity, fuel, hull and cargo.
// Thrust has inertia — the ship drifts, so every burn is a commitment.

import { HAZARDS, SHIP, WORLD_H, WORLD_W } from './config.js';
import { dist } from './world.js';

export function makeShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    credits: 0,
    cargo: { ore: 0, ice: 0, exotic: 0 },
    cargoUsed: 0,
    thrusting: false,
    braking: false,
    waypoint: null, // {x, y} set by mouse click; autopilot steers to it
    autopilot: false,
    invulnerableUntil: 0,
    scooping: false,
    burning: false,
  };
}

export function cargoCount(ship) {
  return ship.cargo.ore + ship.cargo.ice + ship.cargo.exotic;
}

export function cargoFull(ship) {
  return cargoCount(ship) >= SHIP.cargoMax;
}

// Steer the ship for one step. `input` is {left, right, thrust, brake}.
// Returns nothing; mutates the ship.
export function stepShip(ship, input, dt) {
  // Autopilot: turn toward the waypoint and thrust when roughly aligned.
  let wantThrust = input.thrust;
  let turn = 0;
  if (input.left) turn -= 1;
  if (input.right) turn += 1;
  if (ship.autopilot && ship.waypoint) {
    const dx = ship.waypoint.x - ship.x;
    const dy = ship.waypoint.y - ship.y;
    const want = Math.atan2(dy, dx);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    turn = Math.max(-1, Math.min(1, diff * 2.2));
    const d = Math.hypot(dx, dy);
    if (d < 60) {
      ship.waypoint = null;
      ship.autopilot = false;
    } else {
      wantThrust = Math.abs(diff) < 0.5;
    }
  }

  const turnRate = ship.autopilot ? SHIP.autopilotTurn : SHIP.turnRate;
  ship.angle += turn * turnRate * dt;

  ship.thrusting = false;
  ship.braking = false;
  const accel = ship.autopilot ? SHIP.autopilotThrust : SHIP.thrust;
  if (wantThrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuelPerSec * dt);
    ship.thrusting = true;
  }
  if (input.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, SHIP.brake * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
    }
    ship.braking = true;
  }

  // Drag and the speed cap keep drift readable.
  ship.vx *= Math.max(0, 1 - SHIP.drag * dt);
  ship.vy *= Math.max(0, 1 - SHIP.drag * dt);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The Reach has edges: bounce softly off them.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_W - 40) { ship.x = WORLD_W - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_H - 40) { ship.y = WORLD_H - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }
}

// Star heat and fuel scooping: close to the star the hull burns, but a
// slow pass through the corona refills the tank. Risk against reward.
export function stepStarEffects(ship, star, dt, now) {
  const d = dist(ship.x, ship.y, star.x, star.y);
  ship.burning = false;
  ship.scooping = false;
  if (d < star.radius + HAZARDS.starHeatRadius) {
    ship.burning = true;
    if (now >= ship.invulnerableUntil) {
      ship.hull = Math.max(0, ship.hull - HAZARDS.starHeatPerSec * dt);
    }
  }
  if (d < star.radius + HAZARDS.starScoopRadius && d > star.radius + 60) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed < 130 && ship.fuel < SHIP.fuelMax) {
      ship.scooping = true;
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + HAZARDS.starScoopPerSec * dt);
    }
  }
}

// Asteroid collision: a hit costs hull and shoves the ship away.
// Returns the rock hit, or null. One hit per rock per pass (cooldown on ship).
export function checkAsteroidHit(ship, world, now) {
  if (now < ship.invulnerableUntil) return null;
  for (const rock of world.asteroids) {
    const d = dist(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + 12) {
      ship.hull = Math.max(0, ship.hull - HAZARDS.asteroidDamage);
      const push = HAZARDS.asteroidKnock;
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      ship.vx += nx * push;
      ship.vy += ny * push;
      ship.invulnerableUntil = now + 1.2;
      return rock;
    }
  }
  return null;
}

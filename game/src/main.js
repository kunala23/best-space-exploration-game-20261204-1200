// Starlight Surveyor — game loop and state machine.
// Screens: title → play ⇄ paused → end. The ship flies with inertia;
// fuel is the route decision; scanning reveals; surveying pays.

import {
  ECONOMY, MISSION_SECONDS, SCORE, SHIP, VIEW_H, VIEW_W,
} from './config.js';
import { makeAudio } from './audio.js';
import { makeInput, takeClick, takePress } from './input.js';
import { cameraFor, drawGame } from './render.js';
import { makeShip, checkAsteroidHit, stepShip, stepStarEffects } from './ship.js';
import { shotGame } from './shots.js';
import {
  buildWorld, nearestAnomaly, nearestPlanet, nearestStation, tickWorld,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

export function newGame(seedValue) {
  const world = buildWorld(seedValue);
  const station = world.stations[0];
  const ship = makeShip(station.x + 160, station.y + 40);
  return {
    seed: seedValue,
    world,
    ship,
    screen: 'title',
    timeLeft: MISSION_SECONDS,
    discoveries: 0,
    score: 0,
    endReason: null,
    log: [],
    toasts: [],
    prompt: null,
    scanAge: null,
    scanCooldown: 0,
    flareAt: 150, // first solar flare warning, seconds into the mission
    flareWarned: false,
    muted: false,
  };
}

function addLog(game, text, hot) {
  game.log.push({ text, hot: !!hot });
  if (game.log.length > 40) game.log.shift();
}

function addToast(game, text, color) {
  game.toasts.push({ text, color: color || '#ffd76a', life: 1 });
  if (game.toasts.length > 3) game.toasts.shift();
}

// Price a planet's yield and add it to the hold. Returns units taken.
function collectYield(game, planet) {
  const rngCount = planet.yieldMin + Math.floor(
    Math.random() * (planet.yieldMax - planet.yieldMin + 1),
  );
  const room = SHIP.cargoMax - (game.ship.cargo.ore + game.ship.cargo.ice + game.ship.cargo.exotic);
  const taken = Math.min(rngCount, Math.max(0, room));
  if (taken > 0) game.ship.cargo[planet.resource] += taken;
  return taken;
}

function sellCargo(game, station) {
  const { ore, ice, exotic } = game.ship.cargo;
  const value = ore * ECONOMY.orePrice + ice * ECONOMY.icePrice + exotic * ECONOMY.exoticPrice;
  if (value <= 0) return 0;
  game.ship.credits += value;
  game.ship.cargo = { ore: 0, ice: 0, exotic: 0 };
  return value;
}

function doScan(game) {
  const ship = game.ship;
  if (game.scanCooldown > 0 || ship.fuel < SHIP.scanFuelCost) return;
  ship.fuel -= SHIP.scanFuelCost;
  game.scanAge = 0;
  game.scanCooldown = 1.2;
  game.audio.ping();
  // Reveal everything within 700 units, and name the nearest world.
  let found = 0;
  for (const p of game.world.planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d < 700 && !p.scanned) {
      p.scanned = true;
      found++;
      addLog(game, `Scan: ${p.name} — ${p.blurb}`, false);
    }
  }
  for (const a of game.world.anomalies) {
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < 700 && !a.visited) {
      addLog(game, `Scan: signal at ${a.name} — worth a visit`, false);
      found++;
    }
  }
  if (found === 0) addLog(game, 'Scan: nothing new in range', false);
  else addToast(game, `Scan complete — ${found} new contact${found > 1 ? 's' : ''}`);
}

function doSurvey(game) {
  const ship = game.ship;
  const planet = nearestPlanet(game.world, ship.x, ship.y, 170);
  if (!planet) {
    const anomaly = nearestAnomaly(game.world, ship.x, ship.y, 120);
    if (anomaly && !anomaly.visited) {
      anomaly.visited = true;
      ship.credits += anomaly.bonus;
      game.discoveries++;
      addLog(game, `${anomaly.name} logged — ${anomaly.bonus} credits`, true);
      addToast(game, `✦ ${anomaly.name} logged  +${anomaly.bonus}cr`);
      game.audio.chime();
    }
    return;
  }
  if (planet.surveyed) {
    addToast(game, `${planet.name} already surveyed`, '#aebfd8');
    return;
  }
  planet.surveyed = true;
  planet.scanned = true;
  game.discoveries++;
  const taken = collectYield(game, planet);
  ship.credits += ECONOMY.surveyBonus;
  addLog(game, `${planet.name} surveyed — ${planet.discovery}`, true);
  if (taken > 0) {
    addLog(game, `  Collected ${taken} ${planet.resource} (sell at a station)`, false);
  } else {
    addLog(game, '  Cargo hold full — sell at a station first', false);
  }
  addToast(game, `✦ ${planet.name} surveyed  +${ECONOMY.surveyBonus}cr`);
  game.audio.chime();
  if (game.world.planets.every((p) => p.surveyed)) {
    ship.credits += ECONOMY.fullSurveyBonus;
    endGame(game, 'complete');
  }
}

function dockAtStation(game, station) {
  const ship = game.ship;
  const sold = sellCargo(game, station);
  const need = Math.floor(SHIP.fuelMax - ship.fuel);
  const afford = Math.min(need, ship.credits);
  let refuelled = 0;
  if (afford > 0) {
    refuelled = afford; // 1 credit per unit of fuel
    ship.fuel += afford;
    ship.credits -= afford;
  } else if (need > 0 && ship.credits === 0 && sold === 0) {
    // A broke pilot still gets a little fuel: the Reach looks after its own.
    refuelled = Math.min(need, 15);
    ship.fuel += refuelled;
  }
  ship.hull = Math.min(SHIP.hullMax, ship.hull + 20);
  if (sold > 0) addLog(game, `Sold cargo at ${station.name} — +${sold} credits`, false);
  if (refuelled > 0) addLog(game, `Refuelled ${refuelled} at ${station.name}`, false);
  addToast(game, `${station.name} — hull patched, hold ${sold > 0 ? 'sold' : 'empty'}`);
  game.audio.coin();
}

function endGame(game, reason) {
  game.screen = 'end';
  game.endReason = reason;
  const timeBonus = reason === 'complete' ? Math.floor(game.timeLeft) * SCORE.timeBonusPerSec : 0;
  game.score = game.discoveries * SCORE.perDiscovery
    + game.ship.credits * SCORE.perCredit
    + timeBonus
    + Math.round(game.ship.hull) * SCORE.hullBonusPerPoint;
  game.audio.stopHum();
  if (reason === 'complete') game.audio.fanfare();
}

function updatePlay(game, dt) {
  const ship = game.ship;
  const input = game.input;

  // Solar flare: a warning, then a burst that shakes the ship.
  const elapsed = MISSION_SECONDS - game.timeLeft;
  if (!game.flareWarned && elapsed > game.flareAt - 6) {
    game.flareWarned = true;
    addToast(game, '⚠ Solar flare incoming — hold steady!', '#ff8a7a');
  }
  if (elapsed > game.flareAt && elapsed < game.flareAt + 3) {
    ship.vx += (Math.random() - 0.5) * 60 * dt;
    ship.vy += (Math.random() - 0.5) * 60 * dt;
  }
  if (elapsed > game.flareAt + 3 && game.flareAt < MISSION_SECONDS - 60) {
    game.flareAt += 150 + Math.random() * 60;
    game.flareWarned = false;
  }

  // Steering.
  stepShip(ship, input, dt);
  tickWorld(game.world, dt);
  stepStarEffects(ship, game.world.star, dt, elapsed);

  if (ship.thrusting) game.audio.startHum();
  else game.audio.stopHum();

  // Asteroid hits.
  const rock = checkAsteroidHit(ship, game.world, elapsed);
  if (rock) {
    game.audio.thud();
    addLog(game, 'Hull strike in the asteroid belt!', false);
    addToast(game, `Hull hit −${14}`, '#ff8a7a');
  }

  // Timers.
  game.timeLeft -= dt;
  if (game.scanCooldown > 0) game.scanCooldown -= dt;
  if (game.scanAge !== null) {
    game.scanAge += dt;
    if (game.scanAge > 1.4) game.scanAge = null;
  }
  for (const t of game.toasts) t.life -= dt * 0.35;
  game.toasts = game.toasts.filter((t) => t.life > 0);

  // Scan and survey keys.
  if (takePress(input, 'KeyE') || takePress(input, 'Space')) doScan(game);
  if (takePress(input, 'KeyF')) doSurvey(game);

  // Docking: slow near a station docks automatically.
  const station = nearestStation(game.world, ship.x, ship.y, 90);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (station && speed < 60) {
    dockAtStation(game, station);
    ship.vx = 0;
    ship.vy = 0;
    ship.x = station.x + 110;
    ship.y = station.y + 60;
  }

  // Mouse: click sets a waypoint; autopilot flies to it.
  const click = takeClick(input);
  if (click) {
    // Convert the screen point to a world point with the renderer's camera.
    const cam = cameraFor(ship);
    ship.waypoint = {
      x: cam.x - VIEW_W / 2 + click.x,
      y: cam.y - VIEW_H / 2 + click.y,
    };
    ship.autopilot = true;
    game.audio.unlock();
  }

  // Context prompt: what F does right now.
  const nearPlanet = nearestPlanet(game.world, ship.x, ship.y, 170);
  const nearAnomaly = nearestAnomaly(game.world, ship.x, ship.y, 120);
  const nearStation = nearestStation(game.world, ship.x, ship.y, 200);
  if (nearPlanet && !nearPlanet.surveyed) game.prompt = `F — Survey ${nearPlanet.name}`;
  else if (nearPlanet) game.prompt = `${nearPlanet.name} surveyed ✓`;
  else if (nearAnomaly && !nearAnomaly.visited) game.prompt = `F — Log ${nearAnomaly.name}`;
  else if (nearStation) game.prompt = `${nearStation.name} — slow down to dock`;
  else if (ship.fuel < 20) game.prompt = 'Low fuel — find a station or scoop the star';
  else game.prompt = null;

  // End conditions.
  if (ship.hull <= 0) endGame(game, 'hull');
  else if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    endGame(game, 'time');
  }
}

// ---- Boot ----

function boot() {
  const audio = makeAudio();
  const input = makeInput(canvas);
  let game = newGame(seed);
  game.audio = audio;
  game.input = input;
  // A read-only hook for automated play-testing: exposes the live state
  // so a test driver can read the screen, the ship and the log.
  window.__starlight = { get state() { return game; } };

  // Screenshot mode: pose a staged game and draw one frame, no loop.
  if (shot) {
    game = shotGame(shot, seed);
    game.audio = audio;
    game.input = input;
    drawGame(ctx, game);
    return;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (takePress(input, 'KeyM')) {
      game.muted = audio.toggleMute();
      addToast(game, game.muted ? 'Sound muted' : 'Sound on', '#aebfd8');
    }

    if (game.screen === 'title') {
      tickWorld(game.world, dt);
      if (takePress(input, 'Enter') || takeClick(input)) {
        game.screen = 'play';
        audio.unlock();
        addLog(game, 'Launch from Haven Station — survey 7 worlds', true);
        addToast(game, 'Mission clock running — 8:00 on the clock');
      }
    } else if (game.screen === 'play') {
      if (takePress(input, 'KeyP')) {
        game.screen = 'paused';
        audio.stopHum();
      } else {
        updatePlay(game, dt);
      }
    } else if (game.screen === 'paused') {
      if (takePress(input, 'KeyP')) game.screen = 'play';
    } else if (game.screen === 'end') {
      if (takePress(input, 'Enter') || takeClick(input)) {
        const fresh = newGame(seed);
        fresh.audio = audio;
        fresh.input = input;
        fresh.screen = 'play';
        game = fresh;
        addLog(game, 'Launch from Haven Station — survey 7 worlds', true);
      }
    }

    drawGame(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();

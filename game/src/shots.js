// Staged scenes for the screenshots (?shot=start|play|survey|end).
// Each one builds a real game state and poses it: the same code that runs
// the game draws the shot, so every screenshot is a true render.

import { MISSION_SECONDS } from './config.js';
import { newGame } from './main.js';

// Pose the ship near a planet with a scan ring mid-flight.
function posePlay(game) {
  const p = game.world.planets[2]; // Myrr, the jungle world
  game.ship.x = p.x - 260;
  game.ship.y = p.y + 150;
  game.ship.angle = Math.atan2(p.y - game.ship.y, p.x - game.ship.x);
  game.ship.vx = 120;
  game.ship.vy = -40;
  game.ship.thrusting = true;
  game.ship.fuel = 62;
  game.ship.hull = 88;
  game.ship.credits = 145;
  game.ship.cargo = { ore: 4, ice: 2, exotic: 1 };
  game.world.planets[0].surveyed = true;
  game.world.planets[0].scanned = true;
  game.world.planets[1].surveyed = true;
  game.world.planets[1].scanned = true;
  game.world.planets[2].scanned = true;
  game.timeLeft = MISSION_SECONDS - 214;
  game.world.time = 42;
  game.scanAge = 0.55;
  game.log = [
    { text: 'Talos surveyed — basalt canyons, ore +4', hot: false },
    { text: 'Vesh surveyed — subsurface ocean, ice +3', hot: false },
    { text: 'Scan: Myrr — fungal forests, biolight', hot: true },
    { text: 'Waypoint set: Myrr orbit', hot: false },
  ];
  game.discoveries = 3;
  game.prompt = 'F — Survey Myrr';
  game.ship.waypoint = { x: p.x, y: p.y };
}

function poseSurvey(game) {
  const p = game.world.planets[6]; // Ruin of Ael, the farthest site
  game.ship.x = p.x - 130;
  game.ship.y = p.y + 90;
  game.ship.angle = Math.atan2(p.y - game.ship.y, p.x - game.ship.x);
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.fuel = 34;
  game.ship.hull = 71;
  game.ship.credits = 320;
  game.ship.cargo = { ore: 6, ice: 5, exotic: 3 };
  for (const pl of game.world.planets) {
    pl.surveyed = true;
    pl.scanned = true;
  }
  game.world.planets[6].surveyed = false; // about to survey the last one
  game.world.anomalies[0].visited = true;
  game.world.anomalies[1].visited = true;
  game.timeLeft = 96;
  game.world.time = 128;
  game.log = [
    { text: 'Talos surveyed — basalt canyons', hot: false },
    { text: 'Vesh surveyed — subsurface ocean', hot: false },
    { text: 'Myrr surveyed — fungal forests', hot: false },
    { text: 'Keth surveyed — buried glaciers', hot: false },
    { text: 'Orun surveyed — exotic storm cells', hot: false },
    { text: 'Sable surveyed — frozen geysers', hot: false },
    { text: 'Whisper Anomaly logged +30cr', hot: false },
    { text: 'Choir Signal logged +30cr', hot: false },
    { text: 'Ruin of Ael in range — press F', hot: true },
  ];
  game.discoveries = 8;
  game.prompt = 'F — Survey Ruin of Ael';
  game.toasts = [{ text: '✦ Discovery: alien monolith hums a low note', life: 1, color: '#ffd76a' }];
}

function poseEnd(game) {
  for (const pl of game.world.planets) {
    pl.surveyed = true;
    pl.scanned = true;
  }
  game.world.anomalies[0].visited = true;
  game.ship.credits = 486;
  game.ship.cargo = { ore: 6, ice: 5, exotic: 4 };
  game.ship.hull = 63;
  game.ship.fuel = 21;
  game.timeLeft = 74;
  game.discoveries = 9;
  game.score = 9 * 100 + 486 + 74 * 2 + 63;
  game.screen = 'end';
  game.endReason = 'complete';
  game.world.time = 200;
}

const POSES = { play: posePlay, survey: poseSurvey, end: poseEnd };

// Build a game posed for the named shot. `start` is the title screen.
export function shotGame(shot, seed) {
  const game = newGame(seed);
  if (shot === 'start') {
    game.screen = 'title';
    // Title over a live view: ship parked near Haven Station.
    game.ship.x = game.world.stations[0].x + 150;
    game.ship.y = game.world.stations[0].y + 90;
    game.world.time = 12;
    return game;
  }
  const pose = POSES[shot];
  if (!pose) return game;
  game.screen = 'play';
  pose(game);
  return game;
}

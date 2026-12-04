// Everything the player sees: the starfield, the Reach, the Kestrel, the
// HUD (fuel, hull, cargo, credits, timer, log, minimap) and the screens.
// All art is drawn in code — no image files.

import { ECONOMY, SHIP, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { cargoCount } from './ship.js';
import { STAR_POS } from './world.js';

// Camera: follows the ship, clamped to the world.
export function cameraFor(ship) {
  const x = Math.max(VIEW_W / 2, Math.min(WORLD_W - VIEW_W / 2, ship.x));
  const y = Math.max(VIEW_H / 2, Math.min(WORLD_H - VIEW_H / 2, ship.y));
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(8,14,28,0.85)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  const inner = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (inner > 0) {
    roundRect(ctx, x + 2, y + 2, inner, h - 4, 4);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(140,170,220,0.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 5);
  ctx.stroke();
  ctx.fillStyle = '#dfe9ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  if (text) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 8, y + h / 2 + 0.5);
    ctx.textAlign = 'left'; // bars must not leak 'right' into the HUD below
  }
}

function drawPlanet(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(0, 0, p.radius * 0.6, 0, 0, p.radius * 1.5);
  glow.addColorStop(0, p.color + '44');
  glow.addColorStop(1, p.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius * 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Body with a terminator: light from the star's direction.
  const toStar = Math.atan2(STAR_POS.y - p.y, STAR_POS.x - p.x);
  const lit = ctx.createLinearGradient(
    Math.cos(toStar) * -p.radius, Math.sin(toStar) * -p.radius,
    Math.cos(toStar) * p.radius, Math.sin(toStar) * p.radius,
  );
  lit.addColorStop(0, '#0a0f1e');
  lit.addColorStop(0.45, p.detail);
  lit.addColorStop(1, p.color);
  ctx.fillStyle = lit;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface marks that rotate with the planet.
  ctx.rotate(p.spin);
  ctx.fillStyle = p.detail;
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 5; i++) {
    const a = (i * 1.256) % (Math.PI * 2);
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * p.radius * 0.45, Math.sin(a) * p.radius * 0.45,
      p.radius * 0.3, p.radius * 0.14, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.rotate(-p.spin);
  // Rings for gas and ice worlds.
  if (p.ring) {
    ctx.strokeStyle = p.color + '88';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.6, p.radius * 0.42, -0.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Moons.
  for (const m of p.moons) {
    const mx = Math.cos(m.a + time * m.s) * m.r;
    const my = Math.sin(m.a + time * m.s) * m.r;
    ctx.fillStyle = '#c8d2e0';
    ctx.beginPath();
    ctx.arc(mx, my, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Name label, and a marker when surveyed / unscanned.
  ctx.fillStyle = p.surveyed ? '#8fd6a0' : '#dfe9ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(p.surveyed ? `✓ ${p.name}` : p.name, p.x, p.y - p.radius - 10);
  if (!p.scanned && !p.surveyed) {
    ctx.fillStyle = '#9fb4d8';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('unscanned — press E nearby', p.x, p.y + p.radius + 18);
  }
}

function drawStar(ctx, star, time) {
  const pulse = 1 + Math.sin(time * 1.7) * 0.03;
  const glow = ctx.createRadialGradient(star.x, star.y, star.radius * 0.4, star.x, star.y, star.radius * 3.4);
  glow.addColorStop(0, 'rgba(255,220,140,0.55)');
  glow.addColorStop(0.35, 'rgba(255,170,60,0.18)');
  glow.addColorStop(1, 'rgba(255,150,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius * 3.4, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(
    star.x - 20, star.y - 20, 8, star.x, star.y, star.radius * pulse,
  );
  body.addColorStop(0, '#fff6d8');
  body.addColorStop(0.6, '#ffd76a');
  body.addColorStop(1, '#ff9a2e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Halcyon', star.x, star.y - star.radius - 16);
}

function drawStation(ctx, s, time) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.spin);
  ctx.strokeStyle = '#7fd0ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#12263f';
  ctx.beginPath();
  ctx.arc(0, 0, s.radius * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7fd0ff';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * s.radius * 0.55, Math.sin(a) * s.radius * 0.55);
    ctx.lineTo(Math.cos(a) * s.radius * 1.25, Math.sin(a) * s.radius * 1.25);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#9fdcff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(s.name, s.x, s.y - s.radius - 10);
}

function drawAnomaly(ctx, a, time) {
  const r = a.radius + Math.sin(a.pulse) * 5;
  ctx.save();
  ctx.translate(a.x, a.y);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.2);
  glow.addColorStop(0, a.visited ? 'rgba(140,220,160,0.35)' : 'rgba(190,140,255,0.4)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = a.visited ? '#8fd6a0' : '#c9a8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3 + time * 0.4;
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = a.visited ? '#8fd6a0' : '#d9c8ff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(a.visited ? `✓ ${a.name}` : `${a.name}  ?`, a.x, a.y - r - 10);
}

function drawAsteroids(ctx, world, cam) {
  for (const rock of world.asteroids) {
    if (Math.abs(rock.x - cam.x) > VIEW_W || Math.abs(rock.y - cam.y) > VIEW_H) continue;
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.spin);
    ctx.fillStyle = `rgb(${Math.floor(120 * rock.shade)},${Math.floor(110 * rock.shade)},${Math.floor(100 * rock.shade)})`;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rr = rock.radius * (0.75 + ((i * 37) % 10) / 28);
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 6;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flick - 16, 0);
    flame.addColorStop(0, 'rgba(255,220,120,0.95)');
    flame.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flick - 16, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Kestrel silhouette: a swept survey hull, easy to know at a glance.
  ctx.fillStyle = '#dfe9ff';
  ctx.strokeStyle = '#7fa8e0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-14, -6);
  ctx.lineTo(-10, 0);
  ctx.lineTo(-14, 6);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#57c8ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Waypoint marker.
  if (ship.waypoint) {
    ctx.save();
    ctx.strokeStyle = 'rgba(120,220,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(ship.waypoint.x, ship.waypoint.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(ship.waypoint.x, ship.waypoint.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(120,220,255,0.9)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WAYPOINT', ship.waypoint.x, ship.waypoint.y - 14);
    ctx.restore();
  }
}

// A scan ping: an expanding ring centred on the ship.
export function drawScanPing(ctx, ship, age) {
  const r = 60 + age * 420;
  ctx.save();
  ctx.strokeStyle = `rgba(120,220,255,${Math.max(0, 0.8 - age * 0.7)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawNebulae(ctx, world, cam) {
  for (const n of world.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r);
    g.addColorStop(0, `rgba(${n.hue},0.10)`);
    g.addColorStop(1, `rgba(${n.hue},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStars(ctx, world, cam) {
  for (const s of world.stars) {
    const x = cam.x + (s.x - cam.x) * s.layer;
    const y = cam.y + (s.y - cam.y) * s.layer;
    const sx = x - (cam.x - VIEW_W / 2);
    const sy = y - (cam.y - VIEW_H / 2);
    if (sx < -4 || sx > VIEW_W + 4 || sy < -4 || sy > VIEW_H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.3 + s.twinkle);
    ctx.fillStyle = s.warm ? `rgba(255,225,180,${tw})` : `rgba(220,232,255,${tw})`;
    ctx.fillRect(sx, sy, s.size, s.size);
  }
}

// ---- HUD ----

function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawHud(ctx, game) {
  const { ship, world } = game;
  ctx.save();
  // Top-left: ship status.
  ctx.fillStyle = 'rgba(5,10,22,0.72)';
  roundRect(ctx, 12, 12, 300, 118, 10);
  ctx.fill();
  ctx.fillStyle = '#dfe9ff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('KESTREL — Survey Ship', 24, 34);
  bar(ctx, 24, 44, 276, 18, ship.fuel / SHIP.fuelMax, '#f5a623', 'FUEL', `${Math.round(ship.fuel)}`);
  bar(ctx, 24, 66, 276, 18, ship.hull / SHIP.hullMax, ship.hull > 35 ? '#4fae5f' : '#d84a4a', 'HULL', `${Math.round(ship.hull)}`);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`⬡ ${ship.credits} credits`, 24, 108);
  const surveyed = world.planets.filter((p) => p.surveyed).length;
  ctx.fillStyle = '#9fdcff';
  ctx.fillText(`Surveyed ${surveyed} / ${world.planets.length} planets`, 150, 108);

  // Top-centre: mission clock.
  ctx.fillStyle = 'rgba(5,10,22,0.72)';
  roundRect(ctx, VIEW_W / 2 - 90, 12, 180, 46, 10);
  ctx.fill();
  ctx.fillStyle = game.timeLeft < 60 ? '#ff8a7a' : '#dfe9ff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`⏱ ${fmtTime(game.timeLeft)}`, VIEW_W / 2, 42);

  // Top-right: cargo.
  ctx.fillStyle = 'rgba(5,10,22,0.72)';
  roundRect(ctx, VIEW_W - 252, 12, 240, 118, 10);
  ctx.fill();
  ctx.fillStyle = '#dfe9ff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`CARGO  ${cargoCount(ship)} / ${SHIP.cargoMax}`, VIEW_W - 240, 34);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#e8b06a';
  ctx.fillText(`⛏ Ore ${ship.cargo.ore}  × ${ECONOMY.orePrice}cr`, VIEW_W - 240, 58);
  ctx.fillStyle = '#8fc8f0';
  ctx.fillText(`❄ Ice ${ship.cargo.ice}  × ${ECONOMY.icePrice}cr`, VIEW_W - 240, 80);
  ctx.fillStyle = '#c9a8ff';
  ctx.fillText(`✦ Exotic ${ship.cargo.exotic}  × ${ECONOMY.exoticPrice}cr`, VIEW_W - 240, 102);

  // Right: discovery log.
  const logX = VIEW_W - 252;
  const logY = 142;
  const logH = 250;
  ctx.fillStyle = 'rgba(5,10,22,0.72)';
  roundRect(ctx, logX, logY, 240, logH, 10);
  ctx.fill();
  ctx.fillStyle = '#dfe9ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('📡 DISCOVERY LOG', logX + 12, logY + 22);
  ctx.font = '12px system-ui, sans-serif';
  const entries = game.log.slice(-9);
  entries.forEach((line, i) => {
    ctx.fillStyle = line.hot ? '#ffd76a' : '#aebfd8';
    ctx.fillText(line.text, logX + 12, logY + 44 + i * 20, 216);
  });
  if (entries.length === 0) {
    ctx.fillStyle = '#7d90ad';
    ctx.fillText('Nothing found yet. Fly out', logX + 12, logY + 44);
    ctx.fillText('and press E to scan.', logX + 12, logY + 64);
  }

  // Bottom-left: context prompt.
  if (game.prompt) {
    ctx.fillStyle = 'rgba(5,10,22,0.85)';
    const w = ctx.measureText(game.prompt).width + 32;
    roundRect(ctx, 12, VIEW_H - 52, w, 36, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(game.prompt, 28, VIEW_H - 29);
  }

  // Bottom-right: minimap.
  drawMinimap(ctx, game);

  // Toasts (centre, fading).
  let ty = 170;
  for (const t of game.toasts) {
    ctx.globalAlpha = Math.max(0, Math.min(1, t.life));
    ctx.fillStyle = 'rgba(5,10,22,0.8)';
    const w = ctx.measureText(t.text).width + 28;
    roundRect(ctx, VIEW_W / 2 - w / 2, ty, w, 30, 8);
    ctx.fill();
    ctx.fillStyle = t.color || '#ffd76a';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.text, VIEW_W / 2, ty + 20);
    ctx.globalAlpha = 1;
    ty += 38;
  }

  // Warnings.
  if (ship.fuel < 20 && ship.fuel > 0) {
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ LOW FUEL — dock at a station or scoop near the star', VIEW_W / 2, VIEW_H - 70);
  }
  if (ship.burning) {
    ctx.fillStyle = '#ff9a5a';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('☀ HULL BURNING — pull away from the star!', VIEW_W / 2, VIEW_H - 92);
  }
  if (ship.scooping) {
    ctx.fillStyle = '#8fd6a0';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⛽ Scooping fuel from the corona…', VIEW_W / 2, VIEW_H - 70);
  }
  ctx.restore();
}

function drawMinimap(ctx, game) {
  const mw = 200;
  const mh = 136;
  const mx = VIEW_W - mw - 12;
  const my = VIEW_H - mh - 12;
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,22,0.72)';
  roundRect(ctx, mx, my, mw, mh, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,170,220,0.4)';
  ctx.stroke();
  const sx = mw / WORLD_W;
  const sy = mh / WORLD_H;
  const px = (x) => mx + x * sx;
  const py = (y) => my + y * sy;
  // Star.
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(px(STAR_POS.x), py(STAR_POS.y), 5, 0, Math.PI * 2);
  ctx.fill();
  // Planets: green when surveyed, grey otherwise.
  for (const p of game.world.planets) {
    ctx.fillStyle = p.surveyed ? '#8fd6a0' : '#aebfd8';
    ctx.beginPath();
    ctx.arc(px(p.x), py(p.y), p.surveyed ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stations and anomalies.
  for (const s of game.world.stations) {
    ctx.fillStyle = '#7fd0ff';
    ctx.fillRect(px(s.x) - 3, py(s.y) - 3, 6, 6);
  }
  for (const a of game.world.anomalies) {
    ctx.fillStyle = a.visited ? '#8fd6a0' : '#c9a8ff';
    ctx.beginPath();
    ctx.arc(px(a.x), py(a.y), 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(game.ship.x), py(game.ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(px(game.ship.x), py(game.ship.y), 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#7d90ad';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HALCYON REACH', mx + 8, my + 13);
  ctx.restore();
}

// ---- Screens ----

function drawTitle(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,6,15,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('STARLIGHT', VIEW_W / 2, 240);
  ctx.fillStyle = '#dfe9ff';
  ctx.fillText('SURVEYOR', VIEW_W / 2, 310);
  ctx.fillStyle = '#9fdcff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Chart the Halcyon Reach. Survey seven worlds before the window closes.', VIEW_W / 2, 356);
  ctx.fillStyle = '#aebfd8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('W thrust · A / D steer · S brake · E scan · F survey · click to set a waypoint', VIEW_W / 2, 420);
  ctx.fillText('Fuel burns on every thrust — dock at stations to refuel, or scoop the star’s corona.', VIEW_W / 2, 448);
  ctx.fillText('Survey every planet to complete the mission. Watch the belt and the star’s heat.', VIEW_W / 2, 476);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('— Press ENTER or click to launch —', VIEW_W / 2, 540);
  ctx.fillStyle = '#7d90ad';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('An original game · all art and sound made in code · no network needed', VIEW_W / 2, 600);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,6,15,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#aebfd8';
  ctx.fillText('Press P to resume', VIEW_W / 2, VIEW_H / 2 + 30);
  ctx.restore();
}

function drawEnd(ctx, game) {
  const won = game.endReason === 'complete';
  ctx.save();
  ctx.fillStyle = 'rgba(3,6,15,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#8fd6a0' : '#ff8a7a';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(won ? 'MISSION COMPLETE' : 'MISSION OVER', VIEW_W / 2, 210);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(
    won ? 'Every world in the Halcyon Reach is charted. The Kestrel comes home.'
      : game.endReason === 'hull' ? 'The Kestrel broke apart. The Reach keeps its secrets — for now.'
      : 'The survey window closed with worlds still uncharted.',
    VIEW_W / 2, 252,
  );
  const surveyed = game.world.planets.filter((p) => p.surveyed).length;
  const lines = [
    `Planets surveyed   ${surveyed} / ${game.world.planets.length}`,
    `Discoveries logged   ${game.discoveries}`,
    `Credits earned   ${game.ship.credits}`,
    `Cargo brought home   ${cargoCount(game.ship)} units`,
    `Hull remaining   ${Math.round(game.ship.hull)}%`,
    `Time to spare   ${fmtTime(Math.max(0, game.timeLeft))}`,
  ];
  ctx.font = '18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const lx = VIEW_W / 2 - 190;
  lines.forEach((line, i) => {
    ctx.fillStyle = '#dfe9ff';
    ctx.fillText(line, lx, 320 + i * 32);
  });
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`FINAL SCORE  ${game.score}`, VIEW_W / 2, 560);
  ctx.fillStyle = '#aebfd8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press ENTER to fly again', VIEW_W / 2, 610);
  ctx.restore();
}

// ---- Main draw ----

export function drawGame(ctx, game) {
  const { world, ship } = game;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const cam = cameraFor(ship);
  ctx.save();
  ctx.translate(VIEW_W / 2 - cam.x, VIEW_H / 2 - cam.y);
  drawNebulae(ctx, world, cam);
  drawStars(ctx, world, cam);
  drawStar(ctx, world.star, world.time);
  for (const p of world.planets) drawPlanet(ctx, p, world.time);
  for (const s of world.stations) drawStation(ctx, s, world.time);
  for (const a of world.anomalies) drawAnomaly(ctx, a, world.time);
  drawAsteroids(ctx, world, cam);
  if (game.scanAge !== null) drawScanPing(ctx, ship, game.scanAge);
  drawShip(ctx, ship, world.time);
  ctx.restore();

  if (game.screen === 'play' || game.screen === 'paused') drawHud(ctx, game);
  if (game.screen === 'title') drawTitle(ctx, game);
  if (game.screen === 'paused') drawPaused(ctx);
  if (game.screen === 'end') drawEnd(ctx, game);
}

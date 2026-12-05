// world.js — builds one expedition day's sector: planets with re-rolled values,
// drifting asteroids, radiation zones, and the starfield backdrop.

import { WORLD_W, WORLD_H, PLANET_DEFS, STATION, RESOURCES } from './data.js';

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWorld(day, mods = {}) {
  const rnd = mulberry(1000 + day * 77);
  const boost = mods.boost || 1;
  const planets = PLANET_DEFS.map((def) => {
    const res = RESOURCES[def.resource];
    const jitter = 0.85 + rnd() * 0.5;
    const value = Math.round(res.base * jitter * boost / 10) * 10;
    return {
      ...def,
      value,
      units: Math.max(1, Math.ceil(value / 200)),
      scanned: false,
      surveyed: false,
      scanTime: 0,
    };
  });
  // Asteroid field: drifting rocks, denser near Krakatau.
  const asteroids = [];
  for (let i = 0; i < 46; i++) {
    const nearBelt = rnd() < 0.5;
    const cx = nearBelt ? 2600 + (rnd() - 0.5) * 900 : rnd() * WORLD_W;
    const cy = nearBelt ? 1500 + (rnd() - 0.5) * 700 : rnd() * WORLD_H;
    asteroids.push({
      x: cx, y: cy, r: 8 + rnd() * 22,
      vx: (rnd() - 0.5) * 14, vy: (rnd() - 0.5) * 14,
      rot: rnd() * Math.PI * 2, vr: (rnd() - 0.5) * 0.6,
      verts: Array.from({ length: 7 }, () => 0.7 + rnd() * 0.6),
    });
  }
  // Radiation zones around hazardous planets.
  const zones = planets
    .filter((p) => p.hazard === 'radiation')
    .map((p) => ({ x: p.x, y: p.y, r: p.r + (mods.radiationBig ? 170 : 110), planet: p.id }));
  return { day, planets, asteroids, zones, station: { ...STATION } };
}

export function createStars(count, seed) {
  const rnd = mulberry(seed);
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rnd() * WORLD_W, y: rnd() * WORLD_H,
      size: 0.6 + rnd() * 1.8, layer: 0.25 + rnd() * 0.6,
      tw: rnd() * Math.PI * 2, hue: rnd() < 0.12 ? '#fbbf24' : (rnd() < 0.2 ? '#7dd3fc' : '#ffffff'),
    });
  }
  return stars;
}

export function dist(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function nearestPlanet(world, x, y) {
  let best = null, bestD = Infinity;
  for (const p of world.planets) {
    const d = dist(x, y, p.x, p.y) - p.r;
    if (d < bestD) { bestD = d; best = p; }
  }
  return { planet: best, edgeDist: bestD };
}

export function richestPlanet(world) {
  return world.planets.reduce((a, b) => (b.value > a.value ? b : a), world.planets[0]);
}

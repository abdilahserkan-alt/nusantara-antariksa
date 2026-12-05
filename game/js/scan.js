// scan.js — the survey scanner: ping a planet to reveal its resource, then
// dock and survey it. A scan that answers and a discovery that lands.

import { SCAN_RANGE, SCAN_COOLDOWN_S, SURVEY_SECONDS, RESOURCES } from './data.js';
import { dist, nearestPlanet } from './world.js';

export class Scanner {
  constructor() {
    this.cooldown = 0;
    this.pings = []; // {x, y, r, max, alpha}
    this.survey = null; // {planet, t, total}
    this.scanRange = SCAN_RANGE;
    this.lastMessage = '';
  }

  update(dt) {
    if (this.cooldown > 0) this.cooldown -= dt;
    for (const p of this.pings) { p.r += dt * 260; p.alpha = Math.max(0, 1 - p.r / p.max); }
    this.pings = this.pings.filter((p) => p.alpha > 0);
    if (this.survey) {
      this.survey.t += dt;
      if (this.survey.t >= this.survey.total) {
        const done = this.survey.planet;
        this.survey = null;
        return { type: 'surveyed', planet: done };
      }
    }
    return null;
  }

  canScan() { return this.cooldown <= 0 && !this.survey; }

  // Scan the nearest planet within range. Returns {ok, planet} or {ok:false, reason}.
  scan(ship, world) {
    if (!this.canScan()) return { ok: false, reason: this.survey ? 'SURVEI BERJALAN' : 'SCAN ISI ULANG…' };
    const { planet, edgeDist } = nearestPlanet(world, ship.x, ship.y);
    if (!planet || edgeDist > this.scanRange) {
      this.cooldown = 1;
      this.lastMessage = 'TIDAK ADA PLANET DALAM JANGKAUAN SCAN';
      return { ok: false, reason: 'TIDAK ADA PLANET DALAM JANGKAUAN' };
    }
    this.cooldown = SCAN_COOLDOWN_S;
    planet.scanned = true;
    planet.scanTime = performance.now();
    this.pings.push({ x: planet.x, y: planet.y, r: planet.r, max: planet.r + 260, alpha: 1 });
    const res = RESOURCES[planet.resource];
    this.lastMessage = `${planet.name}: ${res.name} ${planet.value} cr${planet.hazard ? ' — ' + planet.hazardText.toUpperCase() : ''}`;
    return { ok: true, planet };
  }

  // Start a survey channel on a scanned planet the ship is close to.
  startSurvey(ship, world) {
    if (this.survey) return { ok: false, reason: 'SURVEI BERJALAN' };
    const { planet, edgeDist } = nearestPlanet(world, ship.x, ship.y);
    if (!planet || edgeDist > 90) return { ok: false, reason: 'DEKATI PLANET DULU' };
    if (!planet.scanned) return { ok: false, reason: 'SCAN DULU (E)' };
    if (planet.surveyed) return { ok: false, reason: 'SUDAH DI-SURVEI' };
    this.survey = { planet, t: 0, total: SURVEY_SECONDS };
    return { ok: true, planet };
  }

  cancelSurvey() { this.survey = null; }

  drawPings(ctx) {
    for (const p of this.pings) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(45,212,191,${p.alpha})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.7, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(251,191,36,${p.alpha * 0.7})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

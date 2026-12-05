// hud.js — every number the player reads: top bar, nav panel, discovery log,
// map overlay, banners, and the station panel.

import { RESOURCES, WORLD_W, WORLD_H } from './data.js';
import { dist } from './world.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor(game) {
    this.game = game;
    this.mapOpen = false;
    $('btn-map').addEventListener('click', () => game.toggleMap());
    $('btn-scan').addEventListener('click', () => game.doScan());
    $('btn-survey').addEventListener('click', () => game.doSurveyOrDock());
    $('btn-mute').addEventListener('click', () => {
      game.sounds.muted = !game.sounds.muted;
      $('btn-mute').textContent = game.sounds.muted ? 'SUARA: OFF' : 'SUARA: ON';
    });
    $('btn-sell').addEventListener('click', () => game.sellCargo());
    $('btn-fuel').addEventListener('click', () => game.buyFuel());
    $('btn-repair').addEventListener('click', () => game.repairHull());
    $('btn-leave').addEventListener('click', () => game.closeStation());
  }

  fmt(n) { return Math.round(n).toLocaleString('en-US'); }

  clockText(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  update() {
    const g = this.game;
    const ship = g.ship;
    $('tb-day').textContent = g.mode === 'free' ? 'SURVEI BEBAS' : `HARI ${g.day}/7`;
    const clock = $('tb-clock');
    clock.textContent = g.mode === 'free' ? '∞' : this.clockText(g.timeLeft);
    clock.classList.toggle('warn', g.mode !== 'free' && g.timeLeft <= 20);
    $('tb-fuel').textContent = `${Math.round(ship.fuel)}u`;
    $('tb-fuelbar').style.width = `${(ship.fuel / ship.fuelMax) * 100}%`;
    $('tb-range').textContent = `~${this.fmt(ship.rangeKm())} km`;
    $('tb-credits').textContent = `${this.fmt(g.credits)} cr`;
    $('tb-cargo').textContent = `${g.cargoUnits}/${g.cargoMax}`;
    const pct = g.mode === 'free' ? 100 : Math.min(100, Math.round((g.dayValue / g.quota) * 100));
    $('tb-quota').textContent = g.mode === 'free' ? '—' : `${pct}%`;
    $('tb-quotabar').style.width = `${pct}%`;
    $('tb-score').textContent = this.fmt(g.score);
    $('tb-hull').textContent = `${Math.round(ship.hull)}%`;
    $('tb-hull').parentElement.classList.toggle('warn', ship.hull <= 30);

    // Nav panel.
    const target = g.selected;
    if (target) {
      const d = Math.round(dist(ship.x, ship.y, target.x, target.y));
      $('nav-target').textContent = `TARGET: ${target.name} — ${target.kind || 'STASIUN'}`;
      $('nav-dist').textContent = `JARAK: ${this.fmt(d)} km · BIAYA: ~${Math.max(4, Math.round(d / 55))}u`;
      if (target.scanned) {
        const res = RESOURCES[target.resource];
        $('nav-fueleach').textContent = `ISI: ${res.name} ${this.fmt(target.value)} cr · ${target.units} slot${target.surveyed ? ' · SUDAH DI-SURVEI' : ''}${target.hazard ? ' · ⚠ ' + target.hazardText.toUpperCase() : ''}`;
      } else {
        $('nav-fueleach').textContent = 'ISI: BELUM DI-SCAN — tekan E dalam jangkauan';
      }
    } else {
      $('nav-target').textContent = 'TARGET: — (klik planet di peta / layar)';
      $('nav-dist').textContent = 'JARAK: —';
      $('nav-fueleach').textContent = '—';
    }
    $('nav-speed').textContent = `KECEPATAN: ${Math.round(ship.speed())} m/s`;
    $('nav-heading').textContent = `ARAH: ${ship.headingDeg()}°`;
    $('nav-scan').textContent = g.scanner.cooldown > 0
      ? `SCAN: ISI ULANG ${g.scanner.cooldown.toFixed(1)} dtk`
      : 'SCAN: SIAP (E)';
    $('event-banner').textContent = g.activeEvent ? `◆ ${g.activeEvent.name}` : '';
    $('log-count').textContent = String(g.log.length);
  }

  renderLog() {
    const list = $('log-list');
    const items = this.game.log.slice(-9);
    list.innerHTML = items.map((e) => {
      const cls = e.kind === 'event' ? 'le event' : (e.kind === 'gold' ? 'le gold' : 'le');
      return `<div class="${cls}"><b>${e.t}</b> — ${e.text}</div>`;
    }).join('');
  }

  showBanner(head, sub, ms = 2600) {
    const b = $('banner');
    b.innerHTML = `${head}${sub ? `<small>${sub}</small>` : ''}`;
    b.classList.remove('hidden');
    clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => b.classList.add('hidden'), ms);
  }

  hideBanner() {
    clearTimeout(this._bannerTimer);
    $('banner').classList.add('hidden');
  }

  setMessage(text) { $('msg').textContent = text; }

  showSurvey(label, frac) {
    $('survey-progress').classList.remove('hidden');
    $('survey-label').textContent = label;
    $('survey-bar').style.width = `${Math.round(frac * 100)}%`;
  }

  hideSurvey() { $('survey-progress').classList.add('hidden'); }

  showStation() {
    const g = this.game;
    const fuelPrice = g.dayFuelHalf ? 0.5 : 1;
    const fuelNeed = Math.round(g.ship.fuelMax - g.ship.fuel);
    const fuelCost = Math.ceil(fuelNeed / 2 * fuelPrice);
    $('station-info').innerHTML =
      `Kargo di palka: <b>${g.cargoUnits} slot — nilai ${this.fmt(g.cargoValue)} cr</b><br>` +
      `Kreditmu: <b>${this.fmt(g.credits)} cr</b> · Bahan bakar: <b>${Math.round(g.ship.fuel)}/${g.ship.fuelMax}u</b> · Hull: <b>${Math.round(g.ship.hull)}%</b><br>` +
      `Isi penuh butuh <b>${fuelNeed}u = ${this.fmt(fuelCost)} cr</b>${g.dayFuelHalf ? ' (harga pasar gelap −50%)' : ' (1 cr = 2u)'}`;
    $('stationPanel').classList.remove('hidden');
  }

  hideStation() { $('stationPanel').classList.add('hidden'); }

  drawMap() {
    const cv = $('mapCanvas');
    const ctx = cv.getContext('2d');
    const g = this.game;
    const sx = cv.width / WORLD_W, sy = cv.height / WORLD_H;
    ctx.fillStyle = '#05081a';
    ctx.fillRect(0, 0, cv.width, cv.height);
    // Stars (seeded scatter, no grid pattern).
    let s = 1234567;
    const srnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    ctx.fillStyle = '#94a3b8';
    for (let i = 0; i < 160; i++) {
      ctx.fillRect(srnd() * cv.width, srnd() * cv.height, 1.4, 1.4);
    }
    // Radiation zones.
    for (const z of g.world.zones) {
      ctx.beginPath();
      ctx.arc(z.x * sx, z.y * sy, z.r * sx, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(248,113,113,.12)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(248,113,113,.5)';
      ctx.stroke();
    }
    // Route line ship -> selected target.
    if (g.selected) {
      ctx.beginPath();
      ctx.moveTo(g.ship.x * sx, g.ship.y * sy);
      ctx.lineTo(g.selected.x * sx, g.selected.y * sy);
      ctx.strokeStyle = '#2dd4bf';
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Planets.
    for (const p of g.world.planets) {
      ctx.beginPath();
      ctx.arc(p.x * sx, p.y * sy, Math.max(7, p.r * sx), 0, Math.PI * 2);
      ctx.fillStyle = p.colors[0];
      ctx.fill();
      ctx.strokeStyle = p.surveyed ? '#4ade80' : '#e2e8f0';
      ctx.lineWidth = p === g.selected ? 3 : 1.2;
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(p.name, p.x * sx + 12, p.y * sy - 8);
      ctx.fillStyle = p.scanned ? '#fbbf24' : '#64748b';
      ctx.font = '11px sans-serif';
      ctx.fillText(p.scanned ? `${RESOURCES[p.resource].name} ${this.fmt(p.value)} cr` : 'belum di-scan', p.x * sx + 12, p.y * sy + 6);
    }
    // Station.
    const st = g.world.station;
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(st.x * sx - 7, st.y * sy - 7, 14, 14);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('PELABUHAN', st.x * sx + 12, st.y * sy - 4);
    // Ship.
    ctx.beginPath();
    ctx.arc(g.ship.x * sx, g.ship.y * sy, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#2dd4bf';
    ctx.fill();
    ctx.strokeStyle = '#ecfeff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#a5f3fc';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('SV NUSA BINTANG', g.ship.x * sx + 10, g.ship.y * sy + 16);
  }
}

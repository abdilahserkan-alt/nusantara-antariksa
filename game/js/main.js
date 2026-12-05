// main.js — NUSANTARA ANTARIKSA: boot, game loop, state machine, rendering, input.
// Screens: title → playing ⇄ station/map/pause → debrief → event → next day → final.

import { WORLD_W, WORLD_H, DAY_SECONDS, QUOTAS, DAY_NAMES, RESOURCES, FUEL_MAX } from './data.js';
import { createWorld, createStars, dist, nearestPlanet, richestPlanet } from './world.js';
import { Ship } from './ship.js';
import { Scanner } from './scan.js';
import { Hud } from './hud.js';
import { pickThree, applyEvent } from './events.js';
import { SoundBank } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const ctx = canvas.getContext('2d');

class Game {
  constructor() {
    this.sounds = new SoundBank();
    this.hud = new Hud(this);
    this.ship = new Ship();
    this.scanner = new Scanner();
    this.stars = createStars(420, 42);
    this.state = 'title'; // title | playing | paused | debrief | event | final | station
    this.mode = 'campaign';
    this.day = 1;
    this.timeLeft = DAY_SECONDS;
    this.quota = QUOTAS[0];
    this.credits = 200;
    this.score = 0;
    this.cargoUnits = 0;
    this.cargoValue = 0;
    this.cargoMax = 12;
    this.log = [];
    this.dayValue = 0;
    this.dayFinds = 0;
    this.bestFind = null;
    this.fuelUsedToday = 0;
    this.dayStars = [];
    this.totalFinds = 0;
    this.activeEvent = null;
    this.nextDayReveal = false;
    this.nextDayBoost = 1;
    this.nextDayRadiation = false;
    this.nextDayFuelHalf = false;
    this.nextDayShield = false;
    this.nextDayScanBoost = 0;
    this.selected = null;
    this.world = createWorld(1);
    this.cam = { x: 0, y: 0 };
    this.time = 0;
    this.input = { up: false, down: false, left: false, right: false };
    this.lastScan = null; // {planet, until}
    this.collisionCooldown = 0;
    this.mapOpen = false;
    this.stationOpen = false;
    this.surveyedTypes = new Set();
    this.bindInput();
    this.bindButtons();
    requestAnimationFrame((t) => this.loop(t));
  }

  // ---------------------------------------------------------- setup
  bindButtons() {
    $('btn-campaign').addEventListener('click', () => this.startCampaign());
    $('btn-free').addEventListener('click', () => this.startFree());
    $('btn-next').addEventListener('click', () => this.afterDebrief());
    $('btn-again').addEventListener('click', () => this.startCampaign());
    $('btn-free2').addEventListener('click', () => this.startFree());
  }

  bindInput() {
    const keymap = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
    window.addEventListener('keydown', (e) => {
      this.sounds.ensure();
      if (keymap[e.key] || keymap[e.code]) { this.input[keymap[e.code]] = true; e.preventDefault(); }
      if (e.repeat) return;
      switch (e.code) {
        case 'KeyE': this.doScan(); break;
        case 'KeyF': this.doSurveyOrDock(); break;
        case 'KeyG': if (this.stationOpen) this.sellCargo(); break;
        case 'KeyR': if (this.stationOpen) this.buyFuel(); break;
        case 'KeyH': if (this.stationOpen) this.repairHull(); break;
        case 'KeyM': this.toggleMap(); break;
        case 'KeyB': this.emergencyFuel(); break;
        case 'KeyP': this.togglePause(); break;
        case 'Escape': this.closeOverlays(); break;
      }
    });
    window.addEventListener('keyup', (e) => { if (keymap[e.code]) this.input[keymap[e.code]] = false; });
    canvas.addEventListener('click', (e) => {
      if (this.state !== 'playing') return;
      const rect = canvas.getBoundingClientRect();
      const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
      const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
      const wx = sx + this.cam.x, wy = sy + this.cam.y;
      this.selectAt(wx, wy);
    });
  }

  selectAt(wx, wy) {
    const { planet, edgeDist } = nearestPlanet(this.world, wx, wy);
    if (planet && edgeDist < 60) { this.selected = planet; this.sounds.click(); return; }
    const st = this.world.station;
    if (dist(wx, wy, st.x, st.y) < st.r + 40) { this.selected = st; this.sounds.click(); return; }
    this.selected = null;
  }

  clockText() { return this.hud.clockText(this.timeLeft); }

  startCampaign() {
    this.mode = 'campaign';
    this.day = 1; this.score = 0; this.credits = 200;
    this.cargoUnits = 0; this.cargoValue = 0; this.cargoMax = 12;
    this.log = []; this.dayStars = []; this.totalFinds = 0;
    this.activeEvent = null; this.surveyedTypes = new Set();
    this.setupDay(1, {});
    $('titleScreen').classList.add('hidden');
    $('finalScreen').classList.add('hidden');
    $('hud').classList.remove('hidden');
    this.state = 'playing';
    this.sounds.ensure();
    this.hud.setMessage('Ekspedisi 1: scan planet terdekat (E), survei (F), jual di pelabuhan.');
    this.pushLog('Kapal SV Nusa Bintang memasuki Sektor Laut Banda.', 'event');
  }

  startFree() {
    this.mode = 'free';
    this.day = 1; this.score = 0; this.credits = 500;
    this.cargoUnits = 0; this.cargoValue = 0; this.cargoMax = 12;
    this.log = []; this.dayStars = []; this.totalFinds = 0;
    this.activeEvent = null; this.surveyedTypes = new Set();
    this.setupDay(1, {});
    $('titleScreen').classList.add('hidden');
    $('finalScreen').classList.add('hidden');
    $('hud').classList.remove('hidden');
    this.state = 'playing';
    this.sounds.ensure();
    this.hud.setMessage('Survei bebas: tanpa jam, tanpa kuota. Jelajahi sesukamu.');
    this.pushLog('Mode Survei Bebas — sektor terbuka.', 'event');
  }

  setupDay(day, mods) {
    this.day = day;
    // Fuel and hull carry over between days (only a +50u resupply top-up).
    const keepFuel = this.ship ? this.ship.fuel : FUEL_MAX;
    const keepHull = this.ship ? this.ship.hull : 100;
    // One-day modifiers earned from the last event card: capture them for
    // this day, then clear them so they do not leak into the day after.
    this.dayFuelHalf = this.nextDayFuelHalf;
    this.dayShield = this.nextDayShield;
    this.nextDayFuelHalf = false;
    this.nextDayShield = false;
    this.world = createWorld(day, mods);
    this.ship.reset(2100, 1150);
    this.ship.fuel = Math.min(this.ship.fuelMax, keepFuel + 50);
    this.ship.hull = keepHull;
    this.scanner = new Scanner();
    this.scanner.scanRange = 520 + (this.nextDayScanBoost || 0);
    this.timeLeft = DAY_SECONDS;
    this.quota = QUOTAS[day - 1] || 4000;
    this.dayValue = 0; this.dayFinds = 0; this.bestFind = null; this.fuelUsedToday = 0;
    this.selected = null;
    if (this.nextDayReveal) {
      const rich = richestPlanet(this.world);
      rich.scanned = true;
      this.pushLog(`Sinyal misterius: ${rich.name} menyimpan ${RESOURCES[rich.resource].name} ${rich.value} cr.`, 'event');
      this.nextDayReveal = false;
    }
    this.nextDayBoost = 1; this.nextDayRadiation = false;
    this.nextDayScanBoost = 0;
  }

  pushLog(text, kind = '', tOverride = null) {
    this.log.push({ t: tOverride || (this.mode === 'free' ? `BEBAS` : `H${this.day} ${this.clockText()}`), text, kind });
    this.hud.renderLog();
  }

  // ---------------------------------------------------------- actions
  doScan() {
    if (this.state !== 'playing' || this.mapOpen) return;
    const res = this.scanner.scan(this.ship, this.world);
    if (res.ok) {
      this.sounds.scanPing();
      this.lastScan = { planet: res.planet, until: this.time + 4 };
      this.selected = res.planet;
      this.hud.setMessage(this.scanner.lastMessage);
    } else {
      this.hud.setMessage(res.reason);
    }
  }

  doSurveyOrDock() {
    if (this.state !== 'playing' || this.mapOpen) return;
    const st = this.world.station;
    if (dist(this.ship.x, this.ship.y, st.x, st.y) < st.r + 60) { this.openStation(); return; }
    const res = this.scanner.startSurvey(this.ship, this.world);
    if (!res.ok) { this.hud.setMessage(res.reason); return; }
    const need = res.planet.units;
    if (this.cargoUnits + need > this.cargoMax) {
      this.scanner.cancelSurvey();
      this.hud.setMessage(`KARGO PENUH (${this.cargoUnits}/${this.cargoMax}) — jual dulu di pelabuhan.`);
      return;
    }
    this.sounds.dock();
    this.hud.setMessage(`Menyurvei ${res.planet.name}… jangan gerak.`);
  }

  completeSurvey(planet) {
    const res = RESOURCES[planet.resource];
    planet.surveyed = true;
    this.cargoUnits += planet.units;
    this.cargoValue += planet.value;
    this.dayValue += planet.value;
    this.score += planet.value;
    this.dayFinds += 1;
    this.totalFinds += 1;
    if (!this.bestFind || planet.value > this.bestFind.value) this.bestFind = planet;
    const isGold = planet.resource === 'ARTIFACT';
    this.pushLog(`${planet.name}: ${res.name} ${planet.value} cr (+${planet.units} slot)`, isGold ? 'gold' : '');
    if (isGold || !this.surveyedTypes.has(planet.resource)) {
      this.hud.showBanner('★ PENEMUAN! ★', `${planet.name} — ${res.name} senilai ${planet.value} cr`);
      this.sounds.discovery();
    } else {
      this.sounds.discovery();
    }
    this.surveyedTypes.add(planet.resource);
    this.hud.setMessage(`${planet.name} selesai di-survei: +${planet.value} cr. Kuota ${Math.min(100, Math.round((this.dayValue / this.quota) * 100))}%.`);
  }

  openStation() {
    this.stationOpen = true;
    this.state = 'station';
    this.hud.showStation();
    this.sounds.dock();
  }

  closeStation() {
    this.stationOpen = false;
    this.hud.hideStation();
    if (this.state === 'station') this.state = 'playing';
  }

  closeOverlays() {
    if (this.mapOpen) { this.toggleMap(); return; }
    if (this.stationOpen) { this.closeStation(); return; }
  }

  sellCargo() {
    if (this.cargoValue <= 0) { this.hud.setMessage('Kargo kosong — tidak ada yang dijual.'); return; }
    this.credits += this.cargoValue;
    this.pushLog(`Jual kargo di pelabuhan: +${this.cargoValue} cr.`, 'event');
    this.cargoUnits = 0; this.cargoValue = 0;
    this.sounds.click();
    this.hud.showStation();
    this.hud.setMessage(`Kargo terjual. Kredit: ${this.credits} cr.`);
  }

  buyFuel() {
    const price = this.dayFuelHalf ? 0.5 : 1;
    const need = Math.round(this.ship.fuelMax - this.ship.fuel);
    if (need <= 0) { this.hud.setMessage('Tangki sudah penuh.'); return; }
    const cost = Math.ceil((need / 2) * price);
    if (this.credits < cost) {
      const afford = Math.floor(this.credits / price) * 2;
      if (afford <= 0) { this.hud.setMessage('Kredit tidak cukup untuk bahan bakar.'); return; }
      this.ship.fuel += afford;
      this.credits = 0;
      this.hud.setMessage(`Isi sebagian: +${afford}u bahan bakar, kredit habis.`);
    } else {
      this.ship.fuel = this.ship.fuelMax;
      this.credits -= cost;
      this.hud.setMessage(`Tangki penuh: -${cost} cr.`);
    }
    this.sounds.dock();
    this.hud.showStation();
  }

  repairHull() {
    if (this.ship.hull >= 100) { this.hud.setMessage('Hull sudah 100% — tidak perlu perbaikan.'); return; }
    if (this.credits < 40) { this.hud.setMessage('Perbaikan hull butuh 40 cr. Kreditmu kurang.'); return; }
    this.credits -= 40;
    this.ship.hull = Math.min(100, this.ship.hull + 25);
    this.sounds.dock();
    this.hud.showStation();
    this.hud.setMessage(`Hull diperbaiki +25% → ${Math.round(this.ship.hull)}%. (-40 cr)`);
  }

  emergencyFuel() {
    if (this.state !== 'playing') return;
    if (this.ship.fuel > 40) { this.hud.setMessage('Bahan bakar masih cukup — drone darurat tidak perlu.'); return; }
    if (this.credits < 100) { this.hud.setMessage('DRONE DARURAT: butuh 100 cr. Kreditmu kurang!'); return; }
    this.credits -= 100;
    this.ship.fuel = Math.min(this.ship.fuelMax, this.ship.fuel + 120);
    this.pushLog('Drone darurat mengantar 120u bahan bakar (-100 cr).', 'event');
    this.sounds.alarm();
    this.hud.setMessage('Drone darurat datang: +120u bahan bakar.');
  }

  toggleMap() {
    if (this.state !== 'playing' && !this.mapOpen) return;
    this.mapOpen = !this.mapOpen;
    $('mapOverlay').classList.toggle('hidden', !this.mapOpen);
    if (this.mapOpen) this.hud.drawMap();
  }

  togglePause() {
    if (this.state === 'playing') { this.state = 'paused'; this.hud.setMessage('JEDA [P] — tekan P lagi untuk lanjut.'); }
    else if (this.state === 'paused') { this.state = 'playing'; }
  }

  // ---------------------------------------------------------- day flow
  endDay() {
    const failed = this.ship.hull <= 0;
    if (failed) this.dayValue = Math.floor(this.dayValue / 2);
    this.hud.hideBanner();
    const pct = this.quota > 0 ? this.dayValue / this.quota : 0;
    const stars = failed ? 0 : (pct >= 1 ? 3 : pct >= 0.75 ? 2 : pct >= 0.5 ? 1 : 0);
    this.dayStars[this.day - 1] = stars;
    const bonus = stars * 200 + (pct >= 1 ? 500 : 0);
    this.score += bonus;
    this.sounds.dayEnd();
    this.state = 'debrief';
    $('debrief-title').textContent = failed
      ? `HARI ${this.day} — KAPAL RUSAK!`
      : `LAPORAN ${DAY_NAMES[this.day - 1]}`;
    $('debrief-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    $('debrief-body').innerHTML =
      `Temuan hari ini: <b>${this.dayFinds}</b> planet · Nilai survei: <b>${this.dayValue} cr</b> dari kuota <b>${this.quota} cr</b> (${Math.round(pct * 100)}%)<br>` +
      `Temuan terbaik: <b>${this.bestFind ? `${this.bestFind.name} — ${RESOURCES[this.bestFind.resource].name} ${this.bestFind.value} cr` : '—'}</b><br>` +
      `Bahan bakar terpakai: <b>${Math.round(this.fuelUsedToday)}u</b> · Hull tersisa: <b>${Math.round(this.ship.hull)}%</b> · Kredit: <b>${this.credits} cr</b><br>` +
      `Bonus hari: <b>+${bonus}</b> · Skor total: <b>${this.score}</b> · Grade hari: <b>${stars === 3 ? 'S' : stars === 2 ? 'A' : stars === 1 ? 'B' : 'C'}</b>`;
    $('debriefScreen').classList.remove('hidden');
  }

  afterDebrief() {
    $('debriefScreen').classList.add('hidden');
    if (this.day >= 7) { this.showFinal(); return; }
    const cards = pickThree(this.day * 31 + this.score);
    const wrap = $('event-cards');
    wrap.innerHTML = '';
    for (const ev of cards) {
      const div = document.createElement('div');
      div.className = 'event-card';
      div.innerHTML = `<h3>${ev.name}</h3><p>${ev.text}</p>`;
      div.addEventListener('click', () => {
        applyEvent(this, ev);
        $('eventScreen').classList.add('hidden');
        this.setupDay(this.day + 1, { boost: this.nextDayBoost, radiationBig: this.nextDayRadiation });
        this.state = 'playing';
        this.hud.setMessage(`${DAY_NAMES[this.day - 1]} — kuota ${this.quota} cr. ${ev.name} aktif.`);
      });
      wrap.appendChild(div);
    }
    this.state = 'event';
    $('eventScreen').classList.remove('hidden');
  }

  showFinal() {
    const totalStars = this.dayStars.reduce((a, b) => a + b, 0);
    const grade = totalStars >= 18 ? 'S' : totalStars >= 14 ? 'A' : totalStars >= 9 ? 'B' : 'C';
    this.state = 'final';
    $('final-title').textContent = 'KAMPANYE SELESAI — LAUT BANDA TERPETAKAN';
    $('final-stars').textContent = '★'.repeat(Math.round(totalStars / 3)) + '☆'.repeat(7 - Math.round(totalStars / 3));
    $('final-body').innerHTML =
      `Total temuan: <b>${this.totalFinds}</b> planet · Bintang kampanye: <b>${totalStars}/21</b> · Grade akhir: <b>${grade}</b><br>` +
      `Skor akhir: <b>${this.score}</b> · Kredit akhir: <b>${this.credits} cr</b><br>` +
      `Peta 7 hari: <b>${this.dayStars.map((s, i) => `H${i + 1}:${'★'.repeat(s)}${'☆'.repeat(3 - s)}`).join(' · ')}</b><br>` +
      `Kapal SV Nusa Bintang kembali ke Pelabuhan Cendrawasih. Sektor Laut Banda kini tercatat di arsip Nusantara.`;
    $('finalScreen').classList.remove('hidden');
  }

  // ---------------------------------------------------------- loop
  loop(t) {
    requestAnimationFrame((tt) => this.loop(tt));
    const dt = Math.min(0.05, (t - (this._last || t)) / 1000 || 0.016);
    this._last = t;
    this.time += dt;
    if (this.state === 'playing') this.update(dt);
    this.render();
    if (this.mapOpen) this.hud.drawMap();
  }

  update(dt) {
    const fuelBefore = this.ship.fuel;
    const wasThrusting = this.ship.thrusting;
    this.ship.update(dt, this.input, () => this.hud.setMessage('BAHAN BAKAR HABIS! Docking stasiun atau drone darurat [B].'));
    if (this.ship.thrusting) {
      this.fuelUsedToday += fuelBefore - this.ship.fuel;
      this.sounds.thrustStart();
    } else if (wasThrusting) {
      this.sounds.thrustStop();
    }
    const scanEvent = this.scanner.update(dt);
    if (scanEvent && scanEvent.type === 'surveyed') this.completeSurvey(scanEvent.planet);
    if (this.scanner.survey) {
      const s = this.scanner.survey;
      this.hud.showSurvey(`MENYURVEI ${s.planet.name}…`, s.t / s.total);
      if (this.input.up || this.input.down || this.input.left || this.input.right) {
        this.scanner.cancelSurvey();
        this.hud.hideSurvey();
        this.hud.setMessage('Survei dibatalkan — kapal bergerak.');
      }
    } else {
      this.hud.hideSurvey();
    }
    if (this.collisionCooldown > 0) this.collisionCooldown -= dt;
    // Asteroid collisions.
    for (const a of this.world.asteroids) {
      a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt;
      if (a.x < 40 || a.x > WORLD_W - 40) a.vx *= -1;
      if (a.y < 40 || a.y > WORLD_H - 40) a.vy *= -1;
      if (this.collisionCooldown <= 0 && dist(this.ship.x, this.ship.y, a.x, a.y) < a.r + 14) {
        this.ship.hull -= 8;
        this.collisionCooldown = 0.6;
        this.ship.vx = (this.ship.x - a.x) * 2.2;
        this.ship.vy = (this.ship.y - a.y) * 2.2;
        this.sounds.alarm();
        this.hud.setMessage('TABRAKAN ASTEROID! Hull -8%.');
        this.pushLog('Tabrakan asteroid — hull -8%.', 'event');
      }
    }
    // Radiation zones.
    for (const z of this.world.zones) {
      if (dist(this.ship.x, this.ship.y, z.x, z.y) < z.r && !this.dayShield) {
        this.ship.hull -= 3 * dt;
      }
    }
    if (this.ship.hull <= 0) { this.ship.hull = 0; this.endDay(); return; }
    // Free mode: surveyed planets re-roll after a while so the sector stays alive.
    if (this.mode === 'free') {
      for (const p of this.world.planets) {
        if (p.surveyed && !p._respawn) p._respawn = this.time + 45;
        if (p._respawn && this.time > p._respawn) {
          p.surveyed = false; p.scanned = false; p._respawn = null;
          p.value = Math.round(RESOURCES[p.resource].base * (0.85 + Math.random() * 0.5) / 10) * 10;
        }
      }
    }
    // Clock.
    if (this.mode !== 'free') {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) { this.timeLeft = 0; this.endDay(); return; }
    }
    // Camera follows the ship.
    this.cam.x = Math.max(0, Math.min(WORLD_W - 1280, this.ship.x - 640));
    this.cam.y = Math.max(0, Math.min(WORLD_H - 720, this.ship.y - 360));
    this.hud.update();
  }

  // ---------------------------------------------------------- render
  render() {
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = '#070b1e';
    ctx.fillRect(0, 0, w, h);
    // Nebulae.
    const neb = [
      { x: 300, y: 150, r: 320, c: 'rgba(14,116,144,0.16)' },
      { x: 1000, y: 560, r: 380, c: 'rgba(249,115,22,0.10)' },
      { x: 640, y: 360, r: 420, c: 'rgba(76,29,149,0.14)' },
    ];
    for (const n of neb) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.c);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    // Stars with parallax + twinkle.
    for (const s of this.stars) {
      const sx = (s.x - this.cam.x * s.layer) % w;
      const sy = (s.y - this.cam.y * s.layer) % h;
      const px = sx < 0 ? sx + w : sx;
      const py = sy < 0 ? sy + h : sy;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this.time * 1.4 + s.tw);
      ctx.fillStyle = s.hue;
      ctx.fillRect(px, py, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    const ox = -this.cam.x, oy = -this.cam.y;
    ctx.save();
    ctx.translate(ox, oy);
    // Scan range ring around the ship.
    if (this.state === 'playing') {
      ctx.beginPath();
      ctx.arc(this.ship.x, this.ship.y, this.scanner.scanRange, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(45,212,191,0.10)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // Radiation zones.
    for (const z of this.world.zones) {
      const pulse = 0.10 + 0.05 * Math.sin(this.time * 2.4);
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(248,113,113,${pulse})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(248,113,113,0.45)';
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Route line to selected target.
    if (this.selected && this.state === 'playing') {
      ctx.beginPath();
      ctx.moveTo(this.ship.x, this.ship.y);
      ctx.lineTo(this.selected.x, this.selected.y);
      ctx.strokeStyle = 'rgba(45,212,191,0.55)';
      ctx.setLineDash([7, 6]);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Planets.
    for (const p of this.world.planets) this.drawPlanet(p);
    // Station.
    this.drawStation(this.world.station);
    // Asteroids.
    ctx.fillStyle = '#78716c';
    ctx.strokeStyle = '#a8a29e';
    for (const a of this.world.asteroids) {
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);
      ctx.beginPath();
      for (let i = 0; i < a.verts.length; i++) {
        const ang = (i / a.verts.length) * Math.PI * 2;
        const rr = a.r * a.verts[i];
        if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    // Scan pings.
    this.scanner.drawPings(ctx);
    // Survey progress ring.
    if (this.scanner.survey) {
      const s = this.scanner.survey;
      ctx.beginPath();
      ctx.arc(s.planet.x, s.planet.y, s.planet.r + 26, -Math.PI / 2, -Math.PI / 2 + (s.t / s.total) * Math.PI * 2);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    // Selection ring.
    if (this.selected && this.selected.r) {
      ctx.beginPath();
      ctx.arc(this.selected.x, this.selected.y, this.selected.r + 14, 0, Math.PI * 2);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Ship.
    this.ship.draw(ctx, this.time);
    ctx.restore();

    // Scan result callout, drawn in screen space so it is never clipped by
    // the camera: anchored to the planet's screen position, clamped on-screen.
    if (this.lastScan && this.time < this.lastScan.until) {
      const p = this.lastScan.planet;
      const res = RESOURCES[p.resource];
      const px = p.x - this.cam.x, py = p.y - this.cam.y;
      const bx = Math.min(Math.max(px - 130, 16), 1280 - 276);
      const by = Math.min(Math.max(py - p.r - 96, 56), 720 - 140);
      ctx.fillStyle = 'rgba(4,10,26,0.92)';
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, 260, 74, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`SCAN: ${p.name}`, bx + 12, by + 22);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '14px sans-serif';
      ctx.fillText(`${res.name} — ${p.value} cr · ${p.units} slot`, bx + 12, by + 44);
      ctx.fillStyle = p.hazard ? '#f87171' : '#4ade80';
      ctx.fillText(p.hazard ? `⚠ ${p.hazardText.toUpperCase()}` : 'Aman — siap di-survei [F]', bx + 12, by + 64);
    }

    // Title-screen backdrop drift (ship idle).
    if (this.state === 'title') {
      ctx.fillStyle = 'rgba(4,6,15,0.25)';
      ctx.fillRect(0, 0, w, h);
    }
  }

  drawPlanet(p) {
    const g = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.1, p.x, p.y, p.r);
    g.addColorStop(0, p.colors[2]);
    g.addColorStop(0.55, p.colors[0]);
    g.addColorStop(1, p.colors[1]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    // Surface bands.
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r * 0.92, p.r * 0.34, -0.25, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.stroke();
    // Rings.
    if (p.ring) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * 1.75, p.r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251,191,36,0.55)';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * 1.95, p.r * 0.5, -0.35, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251,191,36,0.25)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    // Surveyed check.
    if (p.surveyed) {
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('✓', p.x - 8, p.y - p.r - 26);
    }
    // Labels.
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name, p.x, p.y - p.r - 8);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = p.scanned ? '#fbbf24' : '#94a3b8';
    ctx.fillText(
      p.scanned ? `${RESOURCES[p.resource].name} ${p.value} cr${p.surveyed ? ' · ✓' : ''}` : p.kind,
      p.x, p.y + p.r + 18,
    );
    ctx.textAlign = 'left';
  }

  drawStation(st) {
    const pulse = 0.6 + 0.4 * Math.sin(this.time * 3);
    ctx.save();
    ctx.translate(st.x, st.y);
    // Docking arms.
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-st.r, 0); ctx.lineTo(st.r, 0);
    ctx.moveTo(0, -st.r * 0.7); ctx.lineTo(0, st.r * 0.7);
    ctx.stroke();
    // Hub.
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fillStyle = '#0e7490';
    ctx.fill();
    // Beacon.
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(251,191,36,${pulse})`;
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PELABUHAN CENDRAWASIH', st.x, st.y - st.r - 8);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('JUAL KARGO · ISI BAHAN BAKAR [F]', st.x, st.y + st.r + 18);
    ctx.textAlign = 'left';
  }
}

const game = new Game();

// Debug hook for the screenshot/playwright run: stages real game states through
// the game's own code paths (never fakes a render).
window.NUSA_DEBUG = {
  game,
  state() {
    return {
      state: game.state, mode: game.mode, day: game.day,
      timeLeft: Math.round(game.timeLeft), quota: game.quota, dayValue: game.dayValue,
      credits: game.credits, score: game.score, fuel: Math.round(game.ship.fuel),
      hull: Math.round(game.ship.hull), cargoUnits: game.cargoUnits,
      log: game.log.length, ship: { x: Math.round(game.ship.x), y: Math.round(game.ship.y) },
    };
  },
  // Start a campaign day with staged-but-real state (log entries, scanned planets).
  startDay(day, opts = {}) {
    game.startCampaign();
    game.day = day;
    game.setupDay(day, {});
    game.timeLeft = opts.timeLeft ?? 62;
    game.credits = opts.credits ?? 1240;
    game.score = opts.score ?? 8430;
    game.ship.fuel = opts.fuel ?? 210;
    game.dayValue = opts.dayValue ?? 832;
    game.cargoUnits = opts.cargoUnits ?? 6;
    game.cargoValue = opts.cargoValue ?? 832;
    game.dayFinds = opts.dayFinds ?? 6;
    game.fuelUsedToday = opts.fuelUsed ?? 0;
    const seedLog = opts.log || [
      ['H3 01:24', 'RINJANI: Sampel Bio 380 cr (+2 slot)'],
      ['H3 01:18', 'TOBA: Helium-3 300 cr (+2 slot)'],
      ['H3 01:11', 'BROMO: Titanium 260 cr (+2 slot)'],
      ['H3 01:07', 'KRAKATAU: Titanium 300 cr (+2 slot)'],
      ['H3 01:02', 'SEMERU: Titanium 240 cr (+1 slot)'],
    ];
    for (const [t, text] of seedLog) game.pushLog(text, '', t);    if (opts.scanned) for (const id of opts.scanned) {
      const p = game.world.planets.find((pp) => pp.id === id);
      if (p) p.scanned = true;
    }
    if (opts.near) {
      const p = game.world.planets.find((pp) => pp.id === opts.near);
      if (p) {
        game.ship.x = p.x - 320; game.ship.y = p.y + 180;
        game.ship.vx = 60; game.ship.vy = -30;
        game.selected = p;
      }
    }
    game.state = 'playing';
    game.hud.update();
    game.hud.renderLog();
    return this.state();
  },
  // Run the real survey-completion path for a planet (banner + log + score).
  completeSurvey(id) {
    const p = game.world.planets.find((pp) => pp.id === id);
    if (!p) return null;
    p.scanned = true;
    game.completeSurvey(p);
    return this.state();
  },
  endDay() { game.endDay(); return this.state(); },
};

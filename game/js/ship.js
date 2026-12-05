// ship.js — the survey ship SV Nusa Bintang: thrust, drift, fuel, hull, drawing.

import { FUEL_MAX, FUEL_DRAIN_PER_S, HULL_MAX, WORLD_W, WORLD_H } from './data.js';

export class Ship {
  constructor() {
    this.reset(2100, 1150);
  }

  reset(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.angle = -Math.PI / 2; // facing up
    this.fuel = FUEL_MAX; this.fuelMax = FUEL_MAX;
    this.hull = HULL_MAX;
    this.thrusting = false;
    this.flame = 0;
  }

  // input: {up, down, left, right} booleans. dt in seconds.
  update(dt, input, onOutOfFuel) {
    const ACCEL = 340;
    let ax = 0, ay = 0;
    if (input.up) ay -= 1;
    if (input.down) ay += 1;
    if (input.left) ax -= 1;
    if (input.right) ax += 1;
    const len = Math.hypot(ax, ay);
    this.thrusting = false;
    if (len > 0 && this.fuel > 0) {
      ax /= len; ay /= len;
      this.vx += ax * ACCEL * dt;
      this.vy += ay * ACCEL * dt;
      this.fuel = Math.max(0, this.fuel - FUEL_DRAIN_PER_S * dt);
      this.thrusting = true;
      this.flame = Math.min(1, this.flame + dt * 6);
      this.angle = Math.atan2(this.vy, this.vx);
      if (this.fuel <= 0 && onOutOfFuel) onOutOfFuel();
    } else {
      this.flame = Math.max(0, this.flame - dt * 4);
    }
    // Gentle drag so the ship stays controllable, but drift is still visible.
    const drag = Math.pow(0.35, dt);
    this.vx *= drag; this.vy *= drag;
    const speed = Math.hypot(this.vx, this.vy);
    const MAX_SPEED = 420;
    if (speed > MAX_SPEED) { this.vx *= MAX_SPEED / speed; this.vy *= MAX_SPEED / speed; }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Soft world bounds.
    if (this.x < 60) { this.x = 60; this.vx = Math.abs(this.vx) * 0.4; }
    if (this.x > WORLD_W - 60) { this.x = WORLD_W - 60; this.vx = -Math.abs(this.vx) * 0.4; }
    if (this.y < 60) { this.y = 60; this.vy = Math.abs(this.vy) * 0.4; }
    if (this.y > WORLD_H - 60) { this.y = WORLD_H - 60; this.vy = -Math.abs(this.vy) * 0.4; }
  }

  speed() { return Math.hypot(this.vx, this.vy); }

  headingDeg() {
    let d = (Math.atan2(this.vy, this.vx) * 180) / Math.PI;
    if (d < 0) d += 360;
    return Math.round(d);
  }

  // Estimated range left at current speed, in km (fuel / drain * speed).
  rangeKm() {
    const s = this.speed();
    if (s < 5) return Math.round(this.fuel * 2.2);
    return Math.round((this.fuel / FUEL_DRAIN_PER_S) * s * 0.9);
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    // Engine flame.
    if (this.flame > 0.05) {
      const fl = 16 + this.flame * 22 + Math.sin(time * 40) * 4;
      ctx.beginPath();
      ctx.moveTo(-12, 7);
      ctx.lineTo(-12 - fl, 0);
      ctx.lineTo(-12, -7);
      ctx.closePath();
      ctx.fillStyle = this.flame > 0.5 ? '#fb923c' : '#f97316';
      ctx.fill();
    }
    // Hull: a survey-ship silhouette — dart nose, wide survey wings, tail fins.
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-14, -16);
    ctx.lineTo(-10, -4);
    ctx.lineTo(-16, -3);
    ctx.lineTo(-16, 3);
    ctx.lineTo(-10, 4);
    ctx.lineTo(-14, 16);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    const grad = ctx.createLinearGradient(-16, 0, 20, 0);
    grad.addColorStop(0, '#0e7490');
    grad.addColorStop(0.6, '#2dd4bf');
    grad.addColorStop(1, '#a5f3fc');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#ecfeff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Cockpit.
    ctx.beginPath();
    ctx.arc(8, 0, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    // Survey dish on top.
    ctx.beginPath();
    ctx.arc(-4, -9, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    ctx.restore();
  }
}

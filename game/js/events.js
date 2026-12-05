// events.js — the between-day choice: pick 1 of 3 sector event cards.
// A discovery that changes the next move.

import { EVENTS } from './data.js';

export function pickThree(seed) {
  let a = (seed * 2654435761) >>> 0;
  const rnd = () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pool = [...EVENTS];
  const out = [];
  while (out.length < 3 && pool.length) {
    out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  }
  return out;
}

export function applyEvent(game, event) {
  event.apply(game);
  game.activeEvent = event;
  game.log.push({
    t: game.clockText(),
    text: `PERISTIWA: ${event.name} — ${event.text}`,
    kind: 'event',
  });
}

// data.js — static data for NUSANTARA ANTARIKSA: resources, worlds, quotas, events.
// Nothing here is read from the network; every name and number is the game's own.

export const WORLD_W = 4200;
export const WORLD_H = 3200;
export const DAY_SECONDS = 90;
export const SCAN_RANGE = 520;
export const SCAN_COOLDOWN_S = 3;
export const SURVEY_SECONDS = 3;
export const FUEL_MAX = 500;
export const FUEL_DRAIN_PER_S = 6;
export const CARGO_MAX = 12;
export const HULL_MAX = 100;

export const RESOURCES = {
  HE3: { id: 'HE3', name: 'Helium-3', unit: 'kg', color: '#7dd3fc', base: 320 },
  TITANIUM: { id: 'TITANIUM', name: 'Titanium', unit: 't', color: '#cbd5e1', base: 240 },
  BIO: { id: 'BIO', name: 'Sampel Bio', unit: 'sp', color: '#4ade80', base: 340 },
  ARTIFACT: { id: 'ARTIFACT', name: 'Artifak Kuno', unit: 'bh', color: '#fbbf24', base: 720 },
};

// Planet definitions: fixed positions and looks, values re-rolled each day in world.js.
export const PLANET_DEFS = [
  { id: 'merapi', name: 'MERAPI', kind: 'Raksasa Gas Bercincin', x: 3400, y: 700, r: 150, colors: ['#f97316', '#fbbf24', '#7c2d12'], ring: true, resource: 'HE3', hazard: 'radiation', hazardText: 'Cincin radiasi' },
  { id: 'rinjani', name: 'RINJANI', kind: 'Dunia Es', x: 900, y: 600, r: 95, colors: ['#bae6fd', '#38bdf8', '#e0f2fe'], ring: false, resource: 'BIO', hazard: null, hazardText: null },
  { id: 'bromo', name: 'BROMO', kind: 'Gurun Pasir', x: 2100, y: 2600, r: 110, colors: ['#fdba74', '#ea580c', '#78350f'], ring: false, resource: 'TITANIUM', hazard: null, hazardText: null },
  { id: 'cendrawasih', name: 'CENDRAWASIH', kind: 'Dunia Lautan', x: 700, y: 2200, r: 120, colors: ['#2dd4bf', '#0e7490', '#99f6e4'], ring: false, resource: 'BIO', hazard: null, hazardText: null },
  { id: 'komodo', name: 'KOMODO', kind: 'Vulkanik', x: 3800, y: 2400, r: 90, colors: ['#f87171', '#7f1d1d', '#fca5a5'], ring: false, resource: 'ARTIFACT', hazard: 'radiation', hazardText: 'Lava aktif' },
  { id: 'krakatau', name: 'KRAKATAU', kind: 'Sabuk Asteroid', x: 2600, y: 1500, r: 70, colors: ['#a8a29e', '#57534e', '#d6d3d1'], ring: false, resource: 'TITANIUM', hazard: 'asteroids', hazardText: 'Batu beterbangan' },
  { id: 'toba', name: 'TOBA', kind: 'Bulan Beku', x: 1500, y: 1300, r: 65, colors: ['#e0e7ff', '#818cf8', '#c7d2fe'], ring: false, resource: 'HE3', hazard: null, hazardText: null },
  { id: 'semeru', name: 'SEMERU', kind: 'Batu Karang', x: 3200, y: 1800, r: 80, colors: ['#d6a679', '#92400e', '#fde68a'], ring: false, resource: 'TITANIUM', hazard: null, hazardText: null },
  { id: 'jayawijaya', name: 'JAYAWIJAYA', kind: 'Raksasa Es', x: 1200, y: 2900, r: 130, colors: ['#a5f3fc', '#0891b2', '#ecfeff'], ring: true, resource: 'HE3', hazard: null, hazardText: null },
  { id: 'banda', name: 'BANDA', kind: 'Hutan Purba', x: 3900, y: 1300, r: 100, colors: ['#86efac', '#166534', '#bbf7d0'], ring: false, resource: 'ARTIFACT', hazard: 'asteroids', hazardText: 'Puing orbit' },
];

export const STATION = { id: 'station', name: 'PELABUHAN CENDRAWASIH', x: 2100, y: 1500, r: 90 };

// Survey-credit quota per expedition day (credits of cargo value collected that day).
export const QUOTAS = [600, 900, 1300, 1800, 2400, 3100, 4000];

// Between-day event cards: pick 1 of 3. id, name, text, effect.
export const EVENTS = [
  { id: 'tank', name: 'TANGKI CADANGAN', text: '+150 unit bahan bakar, langsung.', apply: (g) => { g.ship.fuel = Math.min(g.ship.fuelMax, g.ship.fuel + 150); } },
  { id: 'cargo', name: 'KARGO EKSTRA', text: '+4 slot kargo untuk sisa kampanye.', apply: (g) => { g.cargoMax += 4; } },
  { id: 'signal', name: 'SINYAL MISTERIUS', text: 'Planet terkaya besok langsung ter-scan.', apply: (g) => { g.nextDayReveal = true; } },
  { id: 'flare', name: 'BADAI MATAHARI', text: 'Besok semua nilai +50%, tapi zona radiasi membesar.', apply: (g) => { g.nextDayBoost = 1.5; g.nextDayRadiation = true; } },
  { id: 'blackmarket', name: 'PASAR GELAP', text: 'Besok harga bahan bakar separuh.', apply: (g) => { g.nextDayFuelHalf = true; } },
  { id: 'shield', name: 'PERISAI SURYA', text: 'Hull +25% dan kebal radiasi besok.', apply: (g) => { g.ship.hull = Math.min(HULL_MAX, g.ship.hull + 25); g.nextDayShield = true; } },
  { id: 'cache', name: 'DEPOT TERSEMBUNYI', text: '+300 kredit dari depot lama.', apply: (g) => { g.credits += 300; } },
  { id: 'nav', name: 'NAV-COM BARU', text: 'Jangkauan scan +200 km besok.', apply: (g) => { g.nextDayScanBoost = 200; } },
];

export const DAY_NAMES = [
  'EKSPEDISI 1 — GERBANG BANDA',
  'EKSPEDISI 2 — ARUS MERAPI',
  'EKSPEDISI 3 — JEJAK RINJANI',
  'EKSPEDISI 4 — BADAI KRAKATAU',
  'EKSPEDISI 5 — RAHASIA KOMODO',
  'EKSPEDISI 6 — LAUTAN CENDRAWASIH',
  'EKSPEDISI 7 — PUNCAK BANDA',
];

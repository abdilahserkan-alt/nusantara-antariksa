# NUSANTARA ANTARIKSA — Survei Laut Bintang

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) [![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/abdilahserkan-alt/nusantara-antariksa/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) [![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/abdilahserkan-alt/nusantara-antariksa/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Entry for [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200) on make.fun.

Pilot the survey ship **SV Nusa Bintang** across the named **Laut Banda** sector in the year 2147. A complete, original space exploration game that plays offline in a desktop browser from its own files.

## The game

- **7 expeditions, 10 worlds** — one 90-second survey day each, with a rising survey-credits quota. Between days, pick 1 of 3 sector event cards.
- **Fuel is the decision** — thrust burns fuel, and every route costs. Scan first, then fly: a wrong leg can strand you short of the station.
- **Scan, survey, sell** — scan planets (E) to reveal resources, value and hazards; survey/dock (F) to collect Helium-3, Titanium, Bio Samples and Artifacts; sell cargo and refuel at Pelabuhan Cendrawasih station.
- **Hazards that bite** — asteroid collisions and radiation zones damage the hull; hull at 0% fails the day. An emergency fuel drone (B) can save a stranded run.
- **A log of what was found** — every discovery is recorded with time, planet and value, and each day ends in a debrief with a P&L breakdown, best find, stars and grade.
- **Free Survey mode** — no clock, no quota, just the sector.
- **Dense HUD** — day, clock, fuel with range estimate, credits, cargo, quota bar, score, hull, speed, heading, distance and scan status, all numbers with units.
- **Sounds** — WebAudio beeps only, no network requests.

## Controls

- **WASD / arrows** — thrust (with real inertia and drift)
- **E** — scan the selected planet (range-limited, cooldown)
- **F** — survey / dock when close
- **B** — call the emergency fuel drone
- **M** — sector map
- **P** — pause, **Space** — brake

## Play

Open `game/index.html` in desktop Chrome. No build step, no network.

## Tech

Vanilla JavaScript + canvas, no libraries. Source is split one-job-per-file under `game/js/` (`main.js`, `ship.js`, `world.js`, `scan.js`, `hud.js`, `events.js`, `audio.js`, `data.js`). `main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

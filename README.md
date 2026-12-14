# ASHFALL

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jelogicid/ashfall/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jelogicid/ashfall/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**ASHFALL** is an original turn-based squad tactics game set in an ash-choked ruined city. Command a four-specialist fireteam across five sequential missions, using half/full cover, elevation, line-of-sight, and **OVERWATCH** reaction-fire cones to outmaneuver an intelligent enemy force.

Compete entry for the [make.fun Best Turn-Based Tactics Game](https://make.fun/c/best-turn-based-tactics-game-20261213-1600) bounty.

## Features
- **Signature OVERWATCH Mechanic**: Enter Overwatch to project a visible directional aim cone/arc across the tactical grid; enemies moving into the watched zone trigger automatic reaction fire during their turn.
- **4 Distinct Squad Classes**:
  - **Vanguard (Assault)**: High mobility, Breach Shot, Close-Quarters Overwatch.
  - **Longshot (Sniper)**: Extended sightline, Precision Rail, Deep-Lane Overwatch.
  - **Mender (Medic)**: Field Triage heal, Smoke Canister (blocks LoS), Suppression Fire.
  - **Sapper (Engineer)**: Deployable Barricade (creates half cover), Frag Charge (destroys cover), Turret Overwatch.
- **Tactical Grid & Terrain**: Top-down tilted tactical grid with procedural ash-ruin rendering, half cover, full cover, elevated platforms (+15% aim / +1 range), and destructible barricades.
- **5-Mission Campaign**:
  1. *Ashen Crossing* — Eliminate hostile patrol
  2. *Relay Courtyard* — Hold the perimeter for 5 turns
  3. *Shattered Viaduct* — Reach the extraction zone
  4. *Foundry Breach* — Eliminate entrenched heavy squad
  5. *Cinder Spire* — Defeat the Ashwarden Boss & escort
- **Between-Mission Armory**: Spend Salvage earned from missions to heal wounded operatives, upgrade weapons/armor, and unlock tactical perks.
- **100% Offline Static Web App**: Zero network requests, procedural Web Audio SFX, keyboard + mouse controls.

## Controls
- **Click Tile / Unit**: Select operative, move, or target enemy
- **1–4 / Tab**: Cycle squad operatives
- **M / A / O / R / S**: Move / Attack / Overwatch / Reload / Special Ability
- **Space / Enter**: End Turn
- **WASD / Arrow Keys**: Pan camera or move cursor
- **Esc**: Cancel current action / Back

## Running Locally
```bash
node serve.ts
# Open http://localhost:8080
```

## Packaging Dossier
```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

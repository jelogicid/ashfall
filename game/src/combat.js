// Combat calculations: hit/crit preview, cover/elevation modifiers, shot resolution, and specials.
import { TILE } from './constants.js';
import { getCoverAgainst, hasLineOfSight, inBounds, tileDistance } from './grid.js';

export function getEffectiveRange(grid, unit) {
  const onHigh = grid.tiles[unit.y][unit.x] === TILE.HIGH_GROUND ? 1 : 0;
  return unit.range + onHigh;
}

export function calculateShotPreview(grid, attacker, target, mode = 'normal') {
  const dist = tileDistance(attacker.x, attacker.y, target.x, target.y);
  const maxRange = getEffectiveRange(grid, attacker);
  const los = hasLineOfSight(grid, attacker.x, attacker.y, target.x, target.y);
  const inRange = dist <= maxRange + 0.35;

  const cover = getCoverAgainst(grid, attacker.x, attacker.y, target.x, target.y);
  const attackerHigh = grid.tiles[attacker.y][attacker.x] === TILE.HIGH_GROUND;
  const targetHigh = grid.tiles[target.y][target.x] === TILE.HIGH_GROUND;

  let hit = attacker.aim;
  let crit = 10 + (attacker.critBonus || 0);
  const breakdown = [{ label: 'Base Aim', val: `+${attacker.aim}%` }];

  if (attackerHigh) {
    hit += 15;
    breakdown.push({ label: 'High Ground', val: '+15%' });
  }
  if (targetHigh) {
    hit -= 10;
    breakdown.push({ label: 'Target Elevated', val: '-10%' });
  }

  let coverMod = cover.mod;
  if (mode === 'breach' && cover.type === 'HALF') {
    coverMod = 0;
    breakdown.push({ label: 'Breach (Ignores Half)', val: '0%' });
  } else if (coverMod !== 0) {
    hit += coverMod;
    breakdown.push({ label: cover.label, val: `${coverMod}%` });
  } else {
    crit += 20;
    breakdown.push({ label: 'Flanked / Exposed', val: '+20% CRIT' });
  }

  if (dist > maxRange * 0.75) {
    const penalty = Math.round((dist - maxRange * 0.75) * 6);
    if (penalty > 0) {
      hit -= penalty;
      breakdown.push({ label: 'Long Range', val: `-${penalty}%` });
    }
  }

  if (mode === 'overwatch') {
    const owPen = attacker.overwatchPenalty ?? -10;
    if (owPen !== 0) {
      hit += owPen;
      breakdown.push({ label: 'Reaction Shot', val: `${owPen}%` });
    }
  } else if (mode === 'pinpoint') {
    hit += 20;
    crit += 35;
    breakdown.push({ label: 'Pinpoint Aim', val: '+20% AIM / +35% CRIT' });
  } else if (mode === 'breach') {
    crit += 15;
  }

  const hitChance = Math.max(12, Math.min(98, Math.round(hit)));
  const critChance = Math.max(5, Math.min(85, Math.round(crit)));

  const effectiveArmor = mode === 'breach' ? 0 : (target.armor || 0);
  const dmgMin = Math.max(1, attacker.dmgMin - effectiveArmor);
  const dmgMax = Math.max(1, attacker.dmgMax - effectiveArmor);

  return {
    canShoot: los && inRange && attacker.ammo > 0,
    los,
    inRange,
    dist: Number(dist.toFixed(1)),
    hitChance,
    critChance,
    dmgMin,
    dmgMax,
    cover,
    breakdown,
  };
}

export function resolveShot(rng, grid, attacker, target, mode = 'normal') {
  const preview = calculateShotPreview(grid, attacker, target, mode);
  const roll = rng() * 100;
  const hit = roll <= preview.hitChance;
  if (!hit) {
    const missReason =
      preview.cover.type !== 'NONE'
        ? `MISSED (${preview.cover.label} ${preview.cover.mod}%)`
        : 'MISSED (EVADED)';
    return { hit: false, crit: false, damage: 0, preview, missReason };
  }
  const crit = rng() * 100 <= preview.critChance;
  const baseDmg =
    preview.dmgMin + Math.floor(rng() * (preview.dmgMax - preview.dmgMin + 1));
  const damage = crit ? Math.round(baseDmg * 1.5) : baseDmg;
  return { hit: true, crit, damage, preview, missReason: null };
}

export function applyFragExplosion(grid, units, cx, cy, baseDmg = 5) {
  const hits = [];
  const destroyedCover = [];

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const tx = cx + dx;
      const ty = cy + dy;
      if (!inBounds(grid, tx, ty)) continue;
      if (grid.tiles[ty][tx] === TILE.HALF_COVER || grid.tiles[ty][tx] === TILE.FULL_COVER) {
        grid.tiles[ty][tx] = TILE.RUBBLE;
        destroyedCover.push({ x: tx, y: ty });
      }
      const u = units.find((unit) => unit.hp > 0 && unit.x === tx && unit.y === ty);
      if (u) {
        const dmg = dx === 0 && dy === 0 ? baseDmg + 1 : baseDmg;
        u.hp = Math.max(0, u.hp - dmg);
        hits.push({ unit: u, dmg });
      }
    }
  }
  return { hits, destroyedCover };
}

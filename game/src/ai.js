// Enemy AI decision-making: readable intent, cover-seeking, flanking, and Overwatch-aware movement.
import { calculateShotPreview } from './combat.js';
import {
  getReachableTiles,
  getTileCoverStatus,
  manhattan,
  reconstructPath,
  tileDistance,
} from './grid.js';

export function computeEnemyIntent(grid, enemy, squad) {
  const aliveSquad = squad.filter((u) => u.hp > 0);
  if (aliveSquad.length === 0) return { label: 'IDLE', target: null };

  let bestTarget = aliveSquad[0];
  let bestScore = -Infinity;
  for (const ally of aliveSquad) {
    const p = calculateShotPreview(grid, enemy, ally, 'normal');
    const dist = tileDistance(enemy.x, enemy.y, ally.x, ally.y);
    const score = (p.canShoot ? p.hitChance : 15) - dist * 4 + (ally.maxHp - ally.hp) * 3;
    if (score > bestScore) {
      bestScore = score;
      bestTarget = ally;
    }
  }
  return {
    label: enemy.type === 'stalker' ? `FLANK ${bestTarget.name}` : `TARGET ${bestTarget.name}`,
    target: bestTarget,
  };
}

export function planEnemyTurn(grid, enemy, allUnits) {
  const allies = allUnits.filter((u) => u.team === 'ally' && u.hp > 0);
  if (allies.length === 0) return { path: [], action: 'none', target: null };

  const intent = computeEnemyIntent(grid, enemy, allies);
  const focus = intent.target || allies[0];

  const { dist, parent } = getReachableTiles(grid, enemy, allUnits);
  let bestTile = { x: enemy.x, y: enemy.y, score: -Infinity };

  // Evaluate current tile + all reachable tiles
  const candidates = [{ x: enemy.x, y: enemy.y }];
  for (const k of dist.keys()) {
    const [x, y] = k.split(',').map(Number);
    if (x !== enemy.x || y !== enemy.y) candidates.push({ x, y });
  }

  for (const tile of candidates) {
    const virtualAttacker = { ...enemy, x: tile.x, y: tile.y };
    const preview = calculateShotPreview(grid, virtualAttacker, focus, 'normal');
    const cover = getTileCoverStatus(grid, tile.x, tile.y);
    const coverScore = cover === 'FULL' ? 28 : cover === 'HALF' ? 16 : 0;
    const d = manhattan(tile.x, tile.y, focus.x, focus.y);

    let score = coverScore;
    if (preview.canShoot) {
      score += 45 + preview.hitChance * 0.6;
    } else {
      // Move closer to target
      score += Math.max(0, 35 - d * 3.5);
    }

    // Marksmen prefer staying near max range
    if (enemy.type === 'marksman' && d < 4) score -= 22;
    // Stalkers prefer getting close
    if (enemy.type === 'stalker') score += Math.max(0, 20 - d * 2);

    if (score > bestTile.score) {
      bestTile = { x: tile.x, y: tile.y, score };
    }
  }

  const path =
    bestTile.x === enemy.x && bestTile.y === enemy.y
      ? []
      : reconstructPath(parent, enemy.x, enemy.y, bestTile.x, bestTile.y);

  return {
    path,
    target: focus,
    intent,
  };
}

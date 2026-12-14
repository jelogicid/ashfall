// Tactical grid math: reachability, A* pathfinding, line-of-sight, cover, and Overwatch cone geometry.
import { COVER_MOD, TILE } from './constants.js';

export function inBounds(grid, x, y) {
  return x >= 0 && y >= 0 && x < grid.width && y < grid.height;
}

export function tileDistance(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function manhattan(x1, y1, x2, y2) {
  return Math.abs(x2 - x1) + Math.abs(y2 - y1);
}

export function isPassableTile(tileType) {
  return tileType !== TILE.HALF_COVER && tileType !== TILE.FULL_COVER;
}

export function moveCost(tileType) {
  return tileType === TILE.RUBBLE ? 2 : 1;
}

export function unitAt(units, x, y, ignoreId = null) {
  return units.find((u) => u.hp > 0 && u.id !== ignoreId && u.x === x && u.y === y) || null;
}

export function getReachableTiles(grid, unit, units) {
  const maxMove = unit.move;
  const dist = new Map();
  const parent = new Map();
  const key = (x, y) => `${x},${y}`;
  const startKey = key(unit.x, unit.y);
  dist.set(startKey, 0);

  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    const curKey = key(cur.x, cur.y);
    if (cur.cost > (dist.get(curKey) ?? Infinity)) continue;

    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(grid, nx, ny)) continue;
      const t = grid.tiles[ny][nx];
      if (!isPassableTile(t)) continue;
      if (unitAt(units, nx, ny, unit.id)) continue;

      const nCost = cur.cost + moveCost(t);
      if (nCost > maxMove) continue;
      const nKey = key(nx, ny);
      if (nCost < (dist.get(nKey) ?? Infinity)) {
        dist.set(nKey, nCost);
        parent.set(nKey, curKey);
        queue.push({ x: nx, y: ny, cost: nCost });
      }
    }
  }

  return { dist, parent };
}

export function reconstructPath(parent, startX, startY, endX, endY) {
  const key = (x, y) => `${x},${y}`;
  const endKey = key(endX, endY);
  const startKey = key(startX, startY);
  if (!parent.has(endKey) && endKey !== startKey) return [];
  const path = [];
  let cur = endKey;
  while (cur && cur !== startKey) {
    const [x, y] = cur.split(',').map(Number);
    path.unshift({ x, y });
    cur = parent.get(cur);
  }
  return path;
}

export function hasLineOfSight(grid, x1, y1, x2, y2) {
  let cx = x1;
  let cy = y1;
  const dx = Math.abs(x2 - x1);
  const dy = Math.abs(y2 - y1);
  const sx = x1 < x2 ? 1 : -1;
  const sy = y1 < y2 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    if ((cx !== x1 || cy !== y1) && (cx !== x2 || cy !== y2)) {
      if (grid.tiles[cy][cx] === TILE.FULL_COVER) return false;
    }
    if (cx === x2 && cy === y2) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
  return true;
}

export function getCoverAgainst(grid, attackerX, attackerY, targetX, targetY) {
  const vx = attackerX - targetX;
  const vy = attackerY - targetY;
  const len = Math.hypot(vx, vy) || 1;
  const nx = vx / len;
  const ny = vy / len;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let best = { label: 'EXPOSED', mod: COVER_MOD.NONE, type: 'NONE' };
  for (const [dx, dy] of dirs) {
    const dot = dx * nx + dy * ny;
    if (dot < 0.28) continue;
    const cx = targetX + dx;
    const cy = targetY + dy;
    if (!inBounds(grid, cx, cy)) continue;
    const t = grid.tiles[cy][cx];
    if (t === TILE.FULL_COVER) {
      return { label: 'FULL COVER', mod: COVER_MOD.FULL, type: 'FULL' };
    }
    if (t === TILE.HALF_COVER && best.type === 'NONE') {
      best = { label: 'HALF COVER', mod: COVER_MOD.HALF, type: 'HALF' };
    }
  }

  if (best.type === 'NONE' && grid.tiles[targetY][targetX] === TILE.RUBBLE) {
    return { label: 'RUBBLE', mod: -10, type: 'RUBBLE' };
  }
  return best;
}

export function getTileCoverStatus(grid, x, y) {
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  let best = 'NONE';
  for (const [dx, dy] of dirs) {
    const cx = x + dx;
    const cy = y + dy;
    if (!inBounds(grid, cx, cy)) continue;
    const t = grid.tiles[cy][cx];
    if (t === TILE.FULL_COVER) return 'FULL';
    if (t === TILE.HALF_COVER) best = 'HALF';
  }
  return best;
}

export function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function isPointInOverwatchCone(unit, tx, ty, grid) {
  if (!unit.overwatch || unit.ammo <= 0 || unit.hp <= 0) return false;
  const range = unit.range + (grid.tiles[unit.y][unit.x] === TILE.HIGH_GROUND ? 1 : 0);
  const d = tileDistance(unit.x, unit.y, tx, ty);
  if (d < 0.5 || d > range + 0.35) return false;
  const angleToTile = Math.atan2(ty - unit.y, tx - unit.x);
  const diff = Math.abs(normalizeAngle(angleToTile - unit.overwatch.angle));
  if (diff > unit.overwatch.spread) return false;
  return hasLineOfSight(grid, unit.x, unit.y, tx, ty);
}

export function getOverwatchTiles(grid, unit) {
  if (!unit.overwatch) return [];
  const tiles = [];
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      if (!isPassableTile(grid.tiles[y][x])) continue;
      if (isPointInOverwatchCone(unit, x, y, grid)) {
        tiles.push({ x, y });
      }
    }
  }
  return tiles;
}

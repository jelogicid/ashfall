// Procedural 2.5D tilted tactical canvas renderer: ash ruins, cover, Overwatch cones, unit silhouettes, and combat FX.
import { PALETTE, TILE, TILE_H, TILE_W } from './constants.js';
import { getOverwatchTiles, getTileCoverStatus } from './grid.js';

export function getBoardOrigin(canvas, grid) {
  const boardW = grid.width * TILE_W;
  const boardH = grid.height * TILE_H;
  const ox = Math.floor((canvas.width - boardW) / 2) + 12;
  const oy = Math.floor((canvas.height - boardH) / 2) - 4;
  return { ox, oy };
}

export function screenToTile(canvas, grid, sx, sy) {
  const { ox, oy } = getBoardOrigin(canvas, grid);
  const tx = Math.floor((sx - ox) / TILE_W);
  const ty = Math.floor((sy - oy) / TILE_H);
  if (tx < 0 || ty < 0 || tx >= grid.width || ty >= grid.height) return null;
  return { x: tx, y: ty };
}

export function tileToCenter(canvas, grid, tx, ty) {
  const { ox, oy } = getBoardOrigin(canvas, grid);
  return {
    cx: ox + tx * TILE_W + TILE_W / 2,
    cy: oy + ty * TILE_H + TILE_H / 2,
  };
}

export function renderGame(ctx, canvas, state, timeMs) {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Atmospheric ash-city backdrop
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 80, w * 0.5, h * 0.5, w * 0.72);
  bg.addColorStop(0, '#1e2129');
  bg.addColorStop(0.65, '#13151b');
  bg.addColorStop(1, '#0b0c10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Distant ruined skyline silhouettes
  drawRuinedHorizon(ctx, w, h);

  if (!state.grid) {
    drawAshParticles(ctx, state.ashParticles, w, h, timeMs);
    return;
  }

  const { grid } = state;
  const { ox, oy } = getBoardOrigin(canvas, grid);

  // Board drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(ox - 8, oy + 10, grid.width * TILE_W + 16, grid.height * TILE_H + 10);

  // Draw tiles
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      drawTile(ctx, ox + x * TILE_W, oy + y * TILE_H, x, y, grid.tiles[y][x], timeMs);
    }
  }

  // Draw reachable movement tiles
  if (state.mode === 'move' && state.reachable && state.selectedUnit) {
    for (const k of state.reachable.dist.keys()) {
      const [rx, ry] = k.split(',').map(Number);
      if (rx === state.selectedUnit.x && ry === state.selectedUnit.y) continue;
      const px = ox + rx * TILE_W;
      const py = oy + ry * TILE_H;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fillRect(px + 2, py + 2, TILE_W - 4, TILE_H - 4);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE_W - 5, TILE_H - 5);
    }
  }

  // Draw frag charge AoE preview
  if (state.mode === 'special' && state.selectedUnit?.classId === 'engineer' && state.hoverTile) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = state.hoverTile.x + dx;
        const ty = state.hoverTile.y + dy;
        if (tx < 0 || ty < 0 || tx >= grid.width || ty >= grid.height) continue;
        ctx.fillStyle = 'rgba(255, 107, 43, 0.28)';
        ctx.fillRect(ox + tx * TILE_W + 2, oy + ty * TILE_H + 2, TILE_W - 4, TILE_H - 4);
        ctx.strokeStyle = PALETTE.emberBright;
        ctx.strokeRect(ox + tx * TILE_W + 2, oy + ty * TILE_H + 2, TILE_W - 4, TILE_H - 4);
      }
    }
  }

  // Draw active OVERWATCH cones for all units in overwatch
  for (const u of state.units) {
    if (u.hp > 0 && u.overwatch) {
      drawOverwatchCone(ctx, canvas, grid, u, timeMs, false);
    }
  }

  // Draw live OVERWATCH aim preview cone when player is aiming overwatch
  if (state.mode === 'overwatch' && state.selectedUnit && state.hoverPos) {
    const { cx, cy } = tileToCenter(canvas, grid, state.selectedUnit.x, state.selectedUnit.y);
    const angle = Math.atan2(state.hoverPos.y - cy, state.hoverPos.x - cx);
    const spread = ((state.selectedUnit.overwatchAngle || 48) * Math.PI) / 180;
    const previewUnit = {
      ...state.selectedUnit,
      overwatch: { angle, spread },
    };
    drawOverwatchCone(ctx, canvas, grid, previewUnit, timeMs, true);
  }

  // Draw hover tile cursor & path preview
  if (state.hoverTile) {
    const { x, y } = state.hoverTile;
    const px = ox + x * TILE_W;
    const py = oy + y * TILE_H;
    ctx.strokeStyle = state.mode === 'overwatch' ? PALETTE.emberBright : '#f3f4f6';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 2, py + 2, TILE_W - 4, TILE_H - 4);

    if (state.mode === 'move' && state.hoverPath && state.hoverPath.length > 0) {
      drawMovePath(ctx, canvas, grid, state.selectedUnit, state.hoverPath);
      const cov = getTileCoverStatus(grid, x, y);
      if (cov !== 'NONE') {
        drawFloatingTag(ctx, px + TILE_W / 2, py - 8, `${cov} COVER`, cov === 'FULL' ? '#4ade80' : '#fbbf24');
      }
    }
  }

  // Draw 2.5D obstacles & units sorted back-to-front by row
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const t = grid.tiles[y][x];
      if (t === TILE.HALF_COVER || t === TILE.FULL_COVER) {
        drawCoverBlock(ctx, ox + x * TILE_W, oy + y * TILE_H, t);
      }
    }
    const rowUnits = state.units.filter((u) => u.hp > 0 && Math.round(u.renderY ?? u.y) === y);
    for (const u of rowUnits) {
      drawUnit(ctx, canvas, grid, u, state.selectedUnit?.id === u.id, timeMs);
    }
  }

  // Draw shot preview line & hit% callout
  if (state.shotPreview && state.selectedUnit && state.hoverTarget) {
    drawShotPreviewLine(ctx, canvas, grid, state.selectedUnit, state.hoverTarget, state.shotPreview);
  }

  // Draw OVERWATCH cone labels on top of walls so they are always legible
  for (const u of state.units) {
    if (u.hp > 0 && u.overwatch) {
      drawOverwatchLabel(ctx, canvas, grid, u, false);
    }
  }
  if (state.mode === 'overwatch' && state.selectedUnit && state.hoverPos) {
    const { cx, cy } = tileToCenter(canvas, grid, state.selectedUnit.x, state.selectedUnit.y);
    const angle = Math.atan2(state.hoverPos.y - cy, state.hoverPos.x - cx);
    const spread = ((state.selectedUnit.overwatchAngle || 48) * Math.PI) / 180;
    drawOverwatchLabel(ctx, canvas, grid, { ...state.selectedUnit, overwatch: { angle, spread } }, true);
  }

  // Draw active tracer beams / explosions / floating combat text
  drawEffects(ctx, state.effects, timeMs);
  drawBannerCallout(ctx, w, state.banner, timeMs);
  drawAshParticles(ctx, state.ashParticles, w, h, timeMs);
}

function drawRuinedHorizon(ctx, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(18, 20, 26, 0.75)';
  const pillars = [
    [0.03, 0.28, 0.05], [0.09, 0.19, 0.04], [0.15, 0.34, 0.06],
    [0.82, 0.31, 0.05], [0.89, 0.22, 0.04], [0.94, 0.29, 0.05],
  ];
  for (const [rx, rh, rw] of pillars) {
    ctx.fillRect(w * rx, h * (1 - rh), w * rw, h * rh);
  }
  ctx.restore();
}

function drawTile(ctx, px, py, gx, gy, type, timeMs) {
  const checker = (gx + gy) % 2 === 0;
  let base = checker ? '#1f222a' : '#1b1e25';
  if (type === TILE.HIGH_GROUND) base = checker ? '#2d323e' : '#282c37';
  if (type === TILE.RUBBLE) base = '#242327';
  if (type === TILE.EVAC) base = '#132a2e';

  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE_W, TILE_H);

  // Subtle asphalt grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE_W - 1, TILE_H - 1);

  if (type === TILE.HIGH_GROUND) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
    ctx.strokeRect(px + 3, py + 3, TILE_W - 6, TILE_H - 6);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HIGH +15%', px + TILE_W / 2, py + TILE_H - 6);
  } else if (type === TILE.RUBBLE) {
    ctx.fillStyle = '#3b3d46';
    ctx.fillRect(px + 10, py + 12, 12, 8);
    ctx.fillRect(px + 30, py + 24, 15, 9);
    ctx.fillRect(px + 20, py + 28, 9, 6);
  } else if (type === TILE.EVAC) {
    const pulse = 0.4 + 0.3 * Math.sin(timeMs * 0.005);
    ctx.strokeStyle = `rgba(45, 212, 191, ${pulse + 0.25})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 4, py + 4, TILE_W - 8, TILE_H - 8);
    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EVAC', px + TILE_W / 2, py + TILE_H / 2 + 3);
  }
}

function drawCoverBlock(ctx, px, py, type) {
  ctx.save();
  if (type === TILE.HALF_COVER) {
    // Waist-high concrete barrier with ember hazard stripe
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(px + 7, py + 16, TILE_W - 14, TILE_H - 18);
    ctx.fillStyle = '#3d424f';
    ctx.fillRect(px + 6, py + 10, TILE_W - 12, TILE_H - 16);
    ctx.fillStyle = '#525868';
    ctx.fillRect(px + 6, py + 10, TILE_W - 12, 6);
    ctx.fillStyle = PALETTE.emberBright;
    ctx.fillRect(px + 10, py + 18, TILE_W - 20, 3);
    ctx.fillStyle = '#e5e7eb';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('1/2', px + TILE_W / 2, py + 31);
  } else {
    // Tall reinforced ruined pillar (Full Cover)
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(px + 7, py + 8, TILE_W - 10, TILE_H - 6);
    ctx.fillStyle = '#2d313b';
    ctx.fillRect(px + 5, py - 8, TILE_W - 10, TILE_H - 2);
    ctx.fillStyle = '#474d5c';
    ctx.fillRect(px + 5, py - 8, TILE_W - 10, 12);
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 5.5, py - 7.5, TILE_W - 11, TILE_H - 3);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WALL', px + TILE_W / 2, py + 20);
  }
  ctx.restore();
}

function drawOverwatchCone(ctx, canvas, grid, unit, timeMs, isPreview) {
  const { cx, cy } = tileToCenter(canvas, grid, unit.x, unit.y);
  const { angle, spread } = unit.overwatch;
  const rangePx = (unit.range + (grid.tiles[unit.y][unit.x] === TILE.HIGH_GROUND ? 1 : 0)) * TILE_W * 0.92;

  ctx.save();

  // Highlight watched grid tiles inside the cone
  const watchedTiles = getOverwatchTiles(grid, unit);
  const { ox, oy } = getBoardOrigin(canvas, grid);
  const pulse = 0.14 + 0.06 * Math.sin(timeMs * 0.006);
  for (const t of watchedTiles) {
    ctx.fillStyle = isPreview
      ? 'rgba(255, 154, 60, 0.20)'
      : `rgba(255, 107, 43, ${pulse})`;
    ctx.fillRect(ox + t.x * TILE_W + 2, oy + t.y * TILE_H + 2, TILE_W - 4, TILE_H - 4);
  }

  // Smooth directional Overwatch aim cone
  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, rangePx);
  grad.addColorStop(0, 'rgba(255, 107, 43, 0.40)');
  grad.addColorStop(0.7, 'rgba(255, 154, 60, 0.16)');
  grad.addColorStop(1, 'rgba(255, 107, 43, 0.03)');

  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, rangePx, angle - spread, angle + spread);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = isPreview ? '#fbbf24' : 'rgba(255, 154, 60, 0.85)';
  ctx.lineWidth = isPreview ? 2.2 : 1.8;
  ctx.setLineDash([7, 5]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

function drawOverwatchLabel(ctx, canvas, grid, unit, isPreview) {
  const { cx, cy } = tileToCenter(canvas, grid, unit.x, unit.y);
  const { angle } = unit.overwatch;
  const rangePx = (unit.range + (grid.tiles[unit.y][unit.x] === TILE.HIGH_GROUND ? 1 : 0)) * TILE_W * 0.92;
  const lx = cx + Math.cos(angle) * Math.min(rangePx * 0.56, 135);
  const ly = cy + Math.sin(angle) * Math.min(rangePx * 0.56, 105);
  const label = isPreview ? 'AIM OVERWATCH' : `OVERWATCH • ${unit.name.toUpperCase()}`;

  ctx.save();
  ctx.font = 'bold 10px sans-serif';
  const tw = ctx.measureText(label).width + 14;
  ctx.fillStyle = 'rgba(17, 19, 23, 0.92)';
  ctx.strokeStyle = PALETTE.emberBright;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(lx - tw / 2, ly - 10, tw, 20, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.emberBright;
  ctx.textAlign = 'center';
  ctx.fillText(label, lx, ly + 3.5);
  ctx.restore();
}

function drawUnit(ctx, canvas, grid, unit, isSelected, timeMs) {
  const ux = unit.renderX ?? unit.x;
  const uy = unit.renderY ?? unit.y;
  const { cx, cy } = tileToCenter(canvas, grid, ux, uy);
  const isAlly = unit.team === 'ally';

  ctx.save();

  // Selection ring
  if (isSelected) {
    const rPulse = 20 + Math.sin(timeMs * 0.008) * 2;
    ctx.strokeStyle = PALETTE.emberBright;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, rPulse, rPulse * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Base tactical ring
  ctx.fillStyle = isAlly ? 'rgba(56, 189, 248, 0.22)' : 'rgba(239, 68, 68, 0.22)';
  ctx.strokeStyle = isAlly ? (unit.color || PALETTE.cyan) : PALETTE.danger;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 5, 16, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Unit silhouette body
  const bodyColor = isAlly ? (unit.color || '#38bdf8') : unit.type === 'boss' ? '#f97316' : '#ef4444';
  const scale = unit.type === 'boss' ? 1.28 : 1;

  // Torso
  ctx.fillStyle = '#181b22';
  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - 9 * scale, cy - 11 * scale, 18 * scale, 17 * scale, 5);
  ctx.fill();
  ctx.stroke();

  // Head / Helmet
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(cx, cy - 14 * scale, 5.5 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Class / Enemy distinct gear silhouette
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 2;
  if (isAlly) {
    if (unit.classId === 'sniper') {
      // Long rail barrel
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy - 4);
      ctx.lineTo(cx + 19, cy - 10);
      ctx.stroke();
    } else if (unit.classId === 'medic') {
      // Cross emblem
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(cx - 4, cy - 5, 8, 2.5);
      ctx.fillRect(cx - 1.25, cy - 7.5, 2.5, 8);
    } else if (unit.classId === 'engineer') {
      // Visor + wrench/satchel
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(cx - 4, cy - 15, 8, 3);
    } else {
      // Assault carbine + shoulder plate
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy - 3);
      ctx.lineTo(cx + 14, cy - 6);
      ctx.stroke();
    }
  } else {
    // Enemy visor glow
    ctx.fillStyle = unit.type === 'boss' ? '#fbbf24' : '#fca5a5';
    ctx.fillRect(cx - 4 * scale, cy - 15 * scale, 8 * scale, 2.5);
  }

  // HP Bar above unit
  const barW = 34 * scale;
  const barX = cx - barW / 2;
  const barY = cy - 26 * scale;
  ctx.fillStyle = 'rgba(10, 11, 15, 0.9)';
  ctx.fillRect(barX - 1, barY - 1, barW + 2, 6);
  const hpPct = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = isAlly ? '#4ade80' : '#ef4444';
  ctx.fillRect(barX, barY, barW * hpPct, 4);

  // Overwatch badge or Cover shield
  if (unit.overwatch) {
    ctx.fillStyle = PALETTE.ember;
    ctx.fillRect(cx - 18, barY - 13, 36, 11);
    ctx.fillStyle = '#111317';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OW', cx, barY - 5);
  } else if (!isAlly && unit.intentLabel) {
    ctx.fillStyle = 'rgba(20, 14, 16, 0.85)';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(unit.intentLabel, cx, barY - 4);
  }

  // Cover indicator dot
  const cov = getTileCoverStatus(grid, unit.x, unit.y);
  if (cov !== 'NONE') {
    ctx.fillStyle = cov === 'FULL' ? '#38bdf8' : '#fbbf24';
    ctx.beginPath();
    ctx.arc(cx + 16, cy + 5, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawMovePath(ctx, canvas, grid, unit, path) {
  if (!unit || path.length === 0) return;
  ctx.save();
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  const start = tileToCenter(canvas, grid, unit.x, unit.y);
  ctx.moveTo(start.cx, start.cy);
  for (const step of path) {
    const pt = tileToCenter(canvas, grid, step.x, step.y);
    ctx.lineTo(pt.cx, pt.cy);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawShotPreviewLine(ctx, canvas, grid, attacker, target, preview) {
  const a = tileToCenter(canvas, grid, attacker.x, attacker.y);
  const b = tileToCenter(canvas, grid, target.x, target.y);

  ctx.save();
  ctx.strokeStyle = preview.canShoot ? PALETTE.emberBright : '#6b7280';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(a.cx, a.cy - 6);
  ctx.lineTo(b.cx, b.cy - 6);
  ctx.stroke();
  ctx.setLineDash([]);

  const text = preview.canShoot
    ? `${preview.hitChance}% HIT • ${preview.dmgMin}-${preview.dmgMax} DMG`
    : !preview.los
    ? 'NO LINE OF SIGHT'
    : 'OUT OF RANGE';
  drawFloatingTag(ctx, b.cx, b.cy - 38, text, preview.canShoot ? PALETTE.emberBright : '#f87171');
  ctx.restore();
}

function drawFloatingTag(ctx, x, y, text, color) {
  ctx.save();
  ctx.font = 'bold 10px sans-serif';
  const w = ctx.measureText(text).width + 12;
  ctx.fillStyle = 'rgba(15, 17, 22, 0.92)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 10, w, 18, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 2.5);
  ctx.restore();
}

function drawEffects(ctx, effects, timeMs) {
  for (const fx of effects) {
    const age = timeMs - fx.start;
    const t = Math.min(1, age / fx.duration);
    ctx.save();
    if (fx.type === 'tracer') {
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = fx.color || PALETTE.emberBright;
      ctx.lineWidth = 3.5 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.moveTo(fx.x1, fx.y1);
      ctx.lineTo(fx.x2, fx.y2);
      ctx.stroke();

      // Muzzle flare
      ctx.fillStyle = '#fff7ed';
      ctx.beginPath();
      ctx.arc(fx.x1, fx.y1, 7 * (1 - t), 0, Math.PI * 2);
      ctx.fill();
    } else if (fx.type === 'blast') {
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = PALETTE.ember;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 14 + t * 58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 107, 43, 0.25)';
      ctx.fill();
    } else if (fx.type === 'text') {
      ctx.globalAlpha = 1 - Math.pow(t, 2);
      ctx.font = fx.bold ? '900 13px sans-serif' : 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(fx.text, fx.x + 1, fx.y - t * 24 + 1);
      ctx.fillStyle = fx.color || '#fff';
      ctx.fillText(fx.text, fx.x, fx.y - t * 24);
    }
    ctx.restore();
  }
}

function drawBannerCallout(ctx, w, banner, timeMs) {
  if (!banner || timeMs > banner.until) return;
  ctx.save();
  ctx.font = '900 15px sans-serif';
  const tw = ctx.measureText(banner.text).width + 32;
  const bx = w / 2 - tw / 2;
  const by = 68;
  ctx.fillStyle = 'rgba(20, 16, 14, 0.94)';
  ctx.strokeStyle = banner.color || PALETTE.emberBright;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx, by, tw, 30, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = banner.color || PALETTE.emberBright;
  ctx.textAlign = 'center';
  ctx.fillText(banner.text, w / 2, by + 20);
  ctx.restore();
}

function drawAshParticles(ctx, particles, w, h, timeMs) {
  ctx.save();
  for (const p of particles) {
    const px = ((p.x + timeMs * p.vx) % w + w) % w;
    const py = ((p.y + timeMs * p.vy) % h + h) % h;
    ctx.fillStyle = p.ember ? `rgba(255, 120, 45, ${p.alpha})` : `rgba(180, 185, 195, ${p.alpha})`;
    ctx.beginPath();
    ctx.arc(px, py, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

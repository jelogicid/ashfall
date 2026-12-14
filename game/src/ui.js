// HUD, turn-order strip, squad cards, target breakdown, mission select, and armory UI.

export function renderHud(state, callbacks) {
  const topHud = document.getElementById('top-hud');
  const squadPanel = document.getElementById('squad-panel');
  const targetPanel = document.getElementById('target-panel');
  const actionBar = document.getElementById('action-bar');
  const combatLog = document.getElementById('combat-log');

  if (state.screen !== 'battle') {
    topHud.classList.add('hidden');
    squadPanel.classList.add('hidden');
    targetPanel.classList.add('hidden');
    actionBar.classList.add('hidden');
    combatLog.classList.add('hidden');
    return;
  }

  topHud.classList.remove('hidden');
  squadPanel.classList.remove('hidden');
  actionBar.classList.remove('hidden');
  combatLog.classList.remove('hidden');

  document.getElementById('mission-title').textContent = `${state.mission.code}: ${state.mission.name}`;
  const objEl = document.getElementById('mission-obj');
  if (state.mission.objectiveType === 'survive') {
    objEl.textContent = `Hold ${Math.min(state.turn, state.mission.surviveTurns)}/${state.mission.surviveTurns} turns`;
  } else {
    objEl.textContent = state.mission.objectiveText;
  }
  document.getElementById('turn-counter').textContent =
    state.phase === 'player' ? `TURN ${state.turn} • SQUAD` : `TURN ${state.turn} • ENEMY`;
  document.getElementById('score-counter').textContent = `SCORE ${state.score}`;

  // Turn order strip
  const turnOrderEl = document.getElementById('turn-order');
  const activeUnits = state.units.filter((u) => u.hp > 0);
  turnOrderEl.innerHTML = activeUnits
    .slice(0, 8)
    .map((u) => {
      const cls = [
        'turn-chip',
        u.team === 'ally' ? 'ally' : 'enemy',
        state.selectedUnit?.id === u.id ? 'active' : '',
        u.overwatch ? 'overwatch' : '',
      ]
        .filter(Boolean)
        .join(' ');
      return `<div class="${cls}">${u.name.split(' ')[0]}${u.overwatch ? ' [OW]' : ''}</div>`;
    })
    .join('');

  // Left squad panel
  const allies = state.units.filter((u) => u.team === 'ally');
  squadPanel.innerHTML = allies
    .map((u, idx) => {
      const selected = state.selectedUnit?.id === u.id ? 'selected' : '';
      const dead = u.hp <= 0 ? 'dead' : '';
      const hpPct = Math.round((u.hp / u.maxHp) * 100);
      const low = hpPct <= 35 ? 'low' : '';
      const pips = [0, 1]
        .map((i) => `<span class="ap-pip ${i < u.ap ? 'full' : ''}"></span>`)
        .join('');
      return `
        <div class="unit-card ${selected} ${dead}" data-select-unit="${u.id}">
          <div class="unit-card-head">
            <span class="unit-name">[${idx + 1}] ${u.name}</span>
            <span class="unit-class">${u.role}</span>
          </div>
          <div class="hp-bar-wrap"><div class="hp-bar-fill ${low}" style="width:${hpPct}%"></div></div>
          <div class="unit-meta">
            <span>HP ${u.hp}/${u.maxHp} • AMMO ${u.ammo}/${u.maxAmmo}</span>
            ${u.overwatch ? '<span class="ow-pill">OVERWATCH</span>' : `<div class="ap-pips">${pips}</div>`}
          </div>
        </div>`;
    })
    .join('');

  squadPanel.querySelectorAll('[data-select-unit]').forEach((el) => {
    el.addEventListener('click', () => callbacks.onSelectUnit(el.dataset.selectUnit));
  });

  // Right target / preview panel
  if (state.shotPreview && state.hoverTarget) {
    const p = state.shotPreview;
    const t = state.hoverTarget;
    targetPanel.classList.remove('hidden');
    targetPanel.innerHTML = `
      <div class="target-title">TARGET: ${t.name}</div>
      <div class="target-row"><span>HP / Armor</span><span class="target-val">${t.hp}/${t.maxHp} (${t.armor || 0} ARM)</span></div>
      <div class="target-row"><span>Hit Chance</span><span class="target-val ${p.hitChance >= 70 ? 'good' : p.hitChance >= 45 ? 'warn' : 'bad'}">${p.hitChance}%</span></div>
      <div class="target-row"><span>Crit Chance</span><span class="target-val warn">${p.critChance}%</span></div>
      <div class="target-row"><span>Est. Damage</span><span class="target-val">${p.dmgMin}–${p.dmgMax}</span></div>
      <div class="target-row"><span>Cover</span><span class="target-val">${p.cover.label}</span></div>
      ${p.breakdown.map((b) => `<div class="target-row"><span>${b.label}</span><span class="target-val">${b.val}</span></div>`).join('')}
    `;
  } else if (state.selectedUnit) {
    const u = state.selectedUnit;
    targetPanel.classList.remove('hidden');
    targetPanel.innerHTML = `
      <div class="target-title">${u.name} • ${u.role}</div>
      <div class="target-row"><span>Action Points</span><span class="target-val warn">${u.ap} / 2 AP</span></div>
      <div class="target-row"><span>Move / Range</span><span class="target-val">${u.move} / ${u.range} tiles</span></div>
      <div class="target-row"><span>Weapon DMG</span><span class="target-val">${u.dmgMin}–${u.dmgMax}</span></div>
      <div class="target-row"><span>Base Aim</span><span class="target-val">${u.aim}%</span></div>
      <div class="target-row"><span>Special</span><span class="target-val">${u.specialName}</span></div>
      <div class="target-row"><span style="color:#9ca3af;font-size:11px">${u.specialDesc}</span></div>
    `;
  } else {
    targetPanel.classList.add('hidden');
  }

  // Bottom action bar
  const u = state.selectedUnit;
  const canAct = state.phase === 'player' && u && u.hp > 0 && u.ap > 0 && !state.busy;
  const buttons = [
    { id: 'move', label: 'MOVE', sub: '1 AP', key: 'M', disabled: !canAct },
    { id: 'attack', label: 'FIRE', sub: '1 AP', key: 'A', disabled: !canAct || u?.ammo <= 0 },
    {
      id: 'overwatch',
      label: 'OVERWATCH',
      sub: '1 AP CONE',
      key: 'O',
      disabled: !canAct || u?.ammo <= 0,
      extraClass: 'overwatch-btn',
    },
    {
      id: 'special',
      label: u?.specialName || 'SPECIAL',
      sub: u?.cd > 0 ? `CD ${u.cd}` : '1 AP',
      key: 'S',
      disabled: !canAct || (u?.cd ?? 0) > 0,
    },
    {
      id: 'reload',
      label: 'RELOAD',
      sub: '1 AP',
      key: 'R',
      disabled: !canAct || u?.ammo >= u?.maxAmmo,
    },
  ];

  const actEl = document.getElementById('action-buttons');
  actEl.innerHTML = buttons
    .map(
      (b) => `
      <button class="act-btn ${b.extraClass || ''} ${state.mode === b.id ? 'active' : ''}"
        data-mode="${b.id}" ${b.disabled ? 'disabled' : ''}>
        <span class="act-label">${b.label} <kbd>${b.key}</kbd></span>
        <span class="act-sub">${b.sub}</span>
      </button>`
    )
    .join('');

  actEl.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => callbacks.onSetMode(btn.dataset.mode));
  });

  // Combat log
  combatLog.innerHTML = state.logs
    .slice(-4)
    .map((l) => `<div class="log-entry ${l.kind || ''}">${l.text}</div>`)
    .join('');
}

export function renderOverlay(state, missions, callbacks) {
  const root = document.getElementById('overlay-root');
  if (state.screen === 'battle' && !state.modal) {
    root.classList.add('empty');
    root.innerHTML = '';
    return;
  }
  root.classList.remove('empty');

  if (state.screen === 'title') {
    root.innerHTML = `
      <div class="modal-card" style="max-width:640px;text-align:center">
        <div class="modal-title">ASH<span>FALL</span></div>
        <p class="modal-sub">
          Lead a 4-specialist fireteam through an ash-choked ruined city.<br/>
          Use <strong>Half &amp; Full Cover</strong>, <strong>High Ground</strong>, and directional
          <strong>OVERWATCH</strong> reaction-fire cones to survive 5 tactical operations.
        </p>
        <div style="display:flex;justify-content:center;gap:12px;margin-top:22px">
          <button class="btn-primary" id="btn-start-campaign">DEPLOY SQUAD</button>
          <button class="btn-secondary" id="btn-quick-skirmish">MISSION SELECT</button>
        </div>
      </div>`;
    document.getElementById('btn-start-campaign').onclick = () => callbacks.onStartMission(0);
    document.getElementById('btn-quick-skirmish').onclick = () => callbacks.onOpenMissions();
    return;
  }

  if (state.screen === 'missions') {
    root.innerHTML = `
      <div class="modal-card">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <div class="modal-title" style="font-size:22px">SECTOR <span>OPERATIONS</span></div>
            <p class="modal-sub">Select next tactical deployment • Salvage: <strong style="color:#fbbf24">${state.salvage}</strong> • Score: <strong style="color:#4ade80">${state.score}</strong></p>
          </div>
          <button class="btn-secondary" id="btn-open-armory">SQUAD ARMORY</button>
        </div>
        <div class="grid-cards">
          ${missions
            .map((m, idx) => {
              const done = state.completedMissions.includes(m.id);
              const unlocked = idx === 0 || state.completedMissions.includes(missions[idx - 1].id);
              const cls = done ? 'completed' : unlocked ? 'available' : 'locked';
              const status = done ? 'CLEARED' : unlocked ? 'ACTIVE' : 'LOCKED';
              return `
                <div class="mission-node ${cls}">
                  <div class="badge-row">
                    <span style="color:#ff9a3c">${m.code}</span>
                    <span style="color:${done ? '#4ade80' : unlocked ? '#fbbf24' : '#6b7280'}">${status}</span>
                  </div>
                  <div style="font-weight:800;font-size:15px">${m.name}</div>
                  <div style="font-size:12px;color:#9ca3af">${m.subtitle}</div>
                  <div style="font-size:12px;color:#e5e7eb;margin-top:4px">${m.objectiveText}</div>
                  <div style="font-size:11px;color:#fbbf24">Reward: +${m.salvageReward} Salvage</div>
                  <button class="btn-primary" style="margin-top:8px;padding:7px 12px;font-size:12px"
                    data-launch-mission="${idx}" ${unlocked ? '' : 'disabled'}>
                    ${done ? 'REPLAY' : 'DEPLOY'}
                  </button>
                </div>`;
            })
            .join('')}
        </div>
      </div>`;
    document.getElementById('btn-open-armory').onclick = () => callbacks.onOpenArmory();
    root.querySelectorAll('[data-launch-mission]').forEach((btn) => {
      btn.onclick = () => callbacks.onStartMission(Number(btn.dataset.launchMission));
    });
    return;
  }

  if (state.screen === 'armory') {
    root.innerHTML = `
      <div class="modal-card">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <div class="modal-title" style="font-size:22px">SQUAD <span>ARMORY &amp; TRIAGE</span></div>
            <p class="modal-sub">Available Salvage: <strong style="color:#fbbf24">${state.salvage} SLV</strong> — Heal wounded operatives or upgrade gear before deployment.</p>
          </div>
          <button class="btn-primary" id="btn-armory-next">CONTINUE TO MISSIONS</button>
        </div>
        <div class="armory-grid">
          ${state.roster
            .map(
              (u) => `
            <div class="armory-unit">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <strong style="font-size:15px;color:${u.color}">${u.name} (${u.role})</strong>
                <span style="font-size:12px;color:${u.hp < u.maxHp ? '#f87171' : '#4ade80'}">HP ${u.hp}/${u.maxHp}</span>
              </div>
              <div style="font-size:12px;color:#9ca3af;margin-top:4px">
                DMG ${u.dmgMin}–${u.dmgMax} • AIM ${u.aim}% • ARMOR ${u.armor} • MOVE ${u.move}
              </div>
              <div class="armory-actions">
                <button class="upg-btn" data-upg="heal:${u.id}" ${state.salvage < 30 || u.hp >= u.maxHp ? 'disabled' : ''}>
                  Medkit +6 HP (30 SLV)
                </button>
                <button class="upg-btn" data-upg="weapon:${u.id}" ${state.salvage < 60 ? 'disabled' : ''}>
                  +1 DMG / +5% Aim (60 SLV)
                </button>
                <button class="upg-btn" data-upg="armor:${u.id}" ${state.salvage < 50 ? 'disabled' : ''}>
                  +2 Max HP / +1 Arm (50 SLV)
                </button>
              </div>
            </div>`
            )
            .join('')}
        </div>
      </div>`;
    document.getElementById('btn-armory-next').onclick = () => callbacks.onOpenMissions();
    root.querySelectorAll('[data-upg]').forEach((btn) => {
      btn.onclick = () => {
        const [kind, uid] = btn.dataset.upg.split(':');
        callbacks.onUpgrade(kind, uid);
      };
    });
    return;
  }

  if (state.modal === 'victory' || state.modal === 'defeat') {
    const win = state.modal === 'victory';
    root.innerHTML = `
      <div class="modal-card" style="max-width:540px;text-align:center">
        <div class="modal-title">${win ? 'OPERATION <span>CLEARED</span>' : 'SQUAD <span>LOST</span>'}</div>
        <p class="modal-sub">
          ${win ? `${state.mission.name} secured. Earned +${state.mission.salvageReward} Salvage.` : 'All operatives were incapacitated in the ash sector.'}
          <br/>Total Campaign Score: <strong style="color:#fbbf24">${state.score}</strong>
        </p>
        <div style="display:flex;justify-content:center;gap:12px;margin-top:20px">
          ${win ? '<button class="btn-primary" id="btn-post-armory">SQUAD ARMORY</button>' : '<button class="btn-primary" id="btn-retry-mission">RETRY MISSION</button>'}
          <button class="btn-secondary" id="btn-post-missions">MISSION MAP</button>
        </div>
      </div>`;
    if (win) {
      document.getElementById('btn-post-armory').onclick = () => callbacks.onOpenArmory();
    } else {
      document.getElementById('btn-retry-mission').onclick = () => callbacks.onRetryMission();
    }
    document.getElementById('btn-post-missions').onclick = () => callbacks.onOpenMissions();
    return;
  }

  if (state.modal === 'help') {
    root.innerHTML = `
      <div class="modal-card" style="max-width:560px">
        <div class="modal-title" style="font-size:20px">TACTICAL <span>CONTROLS</span></div>
        <p class="modal-sub">
          <strong>Mouse:</strong> Click unit or tile to Move, Fire, Aim Overwatch cone, or use Special.<br/>
          <strong>1–4 / Tab:</strong> Select / cycle squad operatives.<br/>
          <strong>M / A / O / S / R:</strong> Move / Fire / Overwatch / Special / Reload.<br/>
          <strong>Space / Enter:</strong> End Squad Turn.<br/>
          <strong>Cover:</strong> Half Cover (-25% Hit), Full Cover (-45% Hit), High Ground (+15% Aim, +1 Range).
        </p>
        <div style="margin-top:18px;text-align:right">
          <button class="btn-primary" id="btn-close-help">RESUME</button>
        </div>
      </div>`;
    document.getElementById('btn-close-help').onclick = () => callbacks.onCloseModal();
  }
}

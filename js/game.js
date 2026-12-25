// 《海克斯防线》v2 核心引擎（7类特性怪物 + 克制专精 + 8种专属武器特效 + 裂变/破盾/反隐/禁疗 + 云顶海克斯）
import { COLS, ROWS, MAPS, SYNERGIES, TOWERS, MONSTER_ARCHETYPES, HEX_AUGMENTS, META_TALENTS, getTowerDef } from './data.js';
import { renderArena } from './renderer.js';
import { ttAdapter } from './tt-adapter.js';
import { sfx } from './audio.js';

const META_KEY = 'hex_td_meta_v1';
const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

const canvas = $('td-canvas');
const ctx = canvas.getContext('2d');

let uidSeq = Date.now();

class HexTDGame {
  constructor() {
    this.w = 390;
    this.h = 520;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.speed = 1;
    this.paused = false;
    this.revivedThisRun = false;

    this.loadMeta();
    this.resize();
    this.bindEvents();
    this.startMap(this.meta.selectedMap || 0);
  }

  loadMeta() {
    const saved = ttAdapter.getStorage(META_KEY, null);
    this.meta = saved || {
      stardust: 25,
      unlockedMap: 0,
      selectedMap: 0,
      talents: { start_gold: 0, global_atk: 0, base_hp: 0, hex_reroll: 0 },
    };
  }

  saveMeta() {
    ttAdapter.setStorage(META_KEY, this.meta);
  }

  startMap(mapIdx) {
    this.map = MAPS[mapIdx] || MAPS[0];
    this.meta.selectedMap = this.map.id;
    this.saveMeta();

    this.pathSet = new Set(this.map.path.map(([c, r]) => `${c},${r}`));
    this.wave = 1;
    this.maxWaves = 10;
    this.inWave = false;
    this.revivedThisRun = false;
    this.time = 0;
    this.shake = 0;
    this.kills = 0;

    const t = this.meta.talents;
    this.hp = 20 + t.base_hp * 4;
    this.maxHp = this.hp;
    this.gold = 14 + t.start_gold * 4;

    this.hexes = [];
    this.mods = {
      interestRate: 0.10,
      rerollCost: 2,
      freeRerollChance: 0,
      globalAtk: t.global_atk * 0.08,
      globalRate: 0,
      meltMult: 1.65,
      superconductVuln: 0.35,
      toxBlastMult: 1.5,
      extraChains: 0,
      boltStun: false,
      executePct: 0,
      poisonCrit: false,
      soloCarry: false,
      doubleCastChance: 0,
      starLord: false,
      allSynPlus: 0,
      adjOverclock: false,
      killGoldStep: 0,
    };

    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.beams = [];
    this.groundZones = [];
    this.particles = [];
    this.wavesFx = [];
    this.floaters = [];

    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.boss = null;

    this.selectedShopIdx = null;
    this.selectedTowerUid = null;
    this.shop = [];
    this.rollShop(true);

    $('boss-bar-wrap').classList.add('hidden');
    $('tower-popover').classList.add('hidden');
    this.syncUI();
    this.openHexModal(1);
  }

  resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    this.w = Math.max(280, rect.width);
    this.h = Math.max(300, rect.height);
    canvas.width = Math.floor(this.w * this.dpr);
    canvas.height = Math.floor(this.h * this.dpr);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.cell = Math.floor(Math.min((this.w - 16) / COLS, (this.h - 16) / ROWS));
    this.gridW = this.cell * COLS;
    this.gridH = this.cell * ROWS;
    this.ox = Math.floor((this.w - this.gridW) / 2);
    this.oy = Math.floor((this.h - this.gridH) / 2);
  }

  cellCenter(c, r) {
    return { x: this.ox + (c + 0.5) * this.cell, y: this.oy + (r + 0.5) * this.cell };
  }

  // ===== 羁绊与属性 =====

  getSynergyCounts() {
    const counts = { fire: this.mods.allSynPlus, ice: this.mods.allSynPlus, bolt: this.mods.allSynPlus, poison: this.mods.allSynPlus };
    for (const tw of this.towers) counts[getTowerDef(tw.defId).synergy] += 1;
    return counts;
  }

  getTowerStats(tw) {
    const def = getTowerDef(tw.defId);
    const syns = this.getSynergyCounts();
    let starAtk = tw.star === 3 ? 3.2 : (tw.star === 2 ? 1.8 : 1.0);
    let starRate = tw.star === 3 ? 1.32 : (tw.star === 2 ? 1.15 : 1.0);
    let crit = def.crit || 0.10;

    if (this.mods.starLord) {
      if (tw.star === 2) starAtk *= 1.4;
      if (tw.star === 3) { starAtk *= 2.1; crit += 0.40; }
    }

    let atkMult = 1 + this.mods.globalAtk;
    let rateMult = 1 + this.mods.globalRate;

    if (def.synergy === 'fire' && syns.fire >= 2) atkMult += 0.25;
    if (def.synergy === 'bolt' && syns.bolt >= 2) rateMult += 0.28;

    if (this.mods.soloCarry) {
      if (this.towers.filter(x => x.defId === tw.defId).length === 1) { atkMult += 0.65; rateMult += 0.35; }
    }
    if (this.mods.adjOverclock) {
      let adj = 0;
      for (const o of this.towers) if (o !== tw && Math.abs(o.col - tw.col) + Math.abs(o.row - tw.row) === 1) adj++;
      atkMult += adj * 0.18; rateMult += adj * 0.22;
    }

    return {
      atk: Math.round(def.atk * starAtk * atkMult),
      rate: def.rate * starRate * rateMult,
      rangePx: def.range * this.cell,
      crit: clamp(crit, 0, 0.95),
      syns,
    };
  }

  // ===== 商店与建塔合星 =====

  rollShop(free = false) {
    if (!free) {
      if (Math.random() >= this.mods.freeRerollChance) {
        if (this.gold < this.mods.rerollCost) {
          this.addFloater(this.w / 2, this.h - 30, '金币不足!', '#ff4c6a');
          sfx.hurt();
          return;
        }
        this.gold -= this.mods.rerollCost;
      } else {
        this.addFloater(this.w / 2, this.h - 40, '🎫 黄金门票免费刷新!', '#ffca4b');
      }
      sfx.click();
    }
    this.selectedShopIdx = null;
    this.shop = Array.from({ length: 4 }, () => {
      const pool = this.wave <= 2 ? TOWERS.filter(t => t.cost <= 4) : TOWERS;
      return { defId: pool[Math.floor(Math.random() * pool.length)].id, sold: false };
    });
    this.syncUI();
  }

  onShopCardClick(idx) {
    const slot = this.shop[idx];
    if (!slot || slot.sold) return;
    const def = getTowerDef(slot.defId);
    if (this.gold < def.cost) {
      this.addFloater(this.w / 2, this.h - 30, `需要 ${def.cost} 金币`, '#ff4c6a');
      sfx.hurt();
      return;
    }

    const existing = this.towers.find(t => t.defId === def.id && t.star === 1);
    if (existing) {
      this.gold -= def.cost;
      slot.sold = true;
      this.selectedShopIdx = null;
      existing.star = 2;
      const pos = this.cellCenter(existing.col, existing.row);
      this.spawnParticles(pos.x, pos.y, '#ffca4b', 22, 180);
      this.addFloater(pos.x, pos.y - 20, `★★ ${def.name} 升星!`, '#ffca4b');
      this.checkChainMerge(existing);
      sfx.merge();
      ttAdapter.vibrate('medium');
      this.syncUI();
      return;
    }

    this.selectedTowerUid = null;
    $('tower-popover').classList.add('hidden');
    this.selectedShopIdx = this.selectedShopIdx === idx ? null : idx;
    sfx.click();
    this.syncUI();
  }

  checkChainMerge(tw) {
    if (tw.star >= 3) return;
    const mate = this.towers.find(x => x !== tw && x.defId === tw.defId && x.star === tw.star);
    if (mate) {
      this.towers = this.towers.filter(x => x !== mate);
      tw.star += 1;
      const pos = this.cellCenter(tw.col, tw.row);
      this.spawnParticles(pos.x, pos.y, '#d280ff', 36, 260);
      this.addFloater(pos.x, pos.y - 26, `★★★ 传说 ${getTowerDef(tw.defId).name}!`, '#ffca4b');
      this.shake = 10;
      sfx.merge();
      ttAdapter.vibrate('heavy');
    }
  }

  placeTowerAt(col, row) {
    if (this.selectedShopIdx === null) return;
    if (this.pathSet.has(`${col},${row}`)) return;
    if (this.towers.some(t => t.col === col && t.row === row)) return;

    const slot = this.shop[this.selectedShopIdx];
    const def = getTowerDef(slot.defId);
    if (this.gold < def.cost) return;

    this.gold -= def.cost;
    slot.sold = true;
    this.selectedShopIdx = null;
    this.towers.push({
      uid: `tw_${uidSeq++}`,
      defId: def.id, col, row, star: 1,
      cd: 0.1, frozen: 0, angle: 0, recoil: 0,
      rampTarget: null, rampStacks: 0, totalDmg: 0,
    });
    const pos = this.cellCenter(col, row);
    this.spawnParticles(pos.x, pos.y, SYNERGIES[def.synergy].color, 14, 150);
    sfx.build();
    ttAdapter.vibrate('light');
    this.syncUI();
  }

  sellSelectedTower() {
    const idx = this.towers.findIndex(t => t.uid === this.selectedTowerUid);
    if (idx === -1) return;
    const tw = this.towers.splice(idx, 1)[0];
    const def = getTowerDef(tw.defId);
    const refund = Math.max(2, Math.round(def.cost * (tw.star === 3 ? 3.2 : (tw.star === 2 ? 1.8 : 0.8))));
    this.gold += refund;
    this.selectedTowerUid = null;
    $('tower-popover').classList.add('hidden');
    sfx.coin();
    this.syncUI();
  }

  // ===== 海克斯三选一 =====

  openHexModal(stageNum) {
    this.paused = true;
    sfx.hexOpen();

    const allowedTiers =
      stageNum === 1 ? ['silver', 'gold'] :
      stageNum === 2 ? ['gold', 'prismatic'] : ['prismatic', 'gold'];

    const ownedIds = new Set(this.hexes.map(h => h.id));
    const getPool = () => HEX_AUGMENTS.filter(h => !ownedIds.has(h.id) && allowedTiers.includes(h.tier));
    let choices = getPool().sort(() => Math.random() - 0.5).slice(0, 3);
    const rerollsLeft = [1 + this.meta.talents.hex_reroll, 1 + this.meta.talents.hex_reroll, 1 + this.meta.talents.hex_reroll];

    const render = () => {
      const tierLabel = { silver: '银色强化', gold: '金色强化', prismatic: '🌈 棱彩终极强化' };
      $('modal-layer').classList.remove('hidden');
      $('modal-card').innerHTML = `
        <div class="m-kicker">HEXTECH AUGMENT · 第 ${stageNum}/3 次海克斯</div>
        <div class="m-title">选择你的阵容方向</div>
        <div class="m-sub">海克斯将永久改变本局机制与上限 · 每张卡可单独重随</div>
        <div class="hex-list">
          ${choices.map((h, i) => `
            <div class="hex-choice ${h.tier}" data-pick="${i}">
              <div class="hc-icon">${h.icon}</div>
              <div class="hc-body">
                <div class="hc-tier">${tierLabel[h.tier]}</div>
                <div class="hc-name">${h.name}</div>
                <div class="hc-desc">${h.desc}</div>
              </div>
              <button class="hex-reroll-btn" data-rr="${i}" ${rerollsLeft[i] <= 0 ? 'disabled' : ''}>🎲 ${rerollsLeft[i]}</button>
            </div>
          `).join('')}
        </div>
        <div class="cta-row">
          <button class="cta-gold" id="btn-ad-reroll">🎬 激励视频：全刷 3 张海克斯</button>
        </div>
      `;

      $('modal-card').querySelectorAll('[data-rr]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const i = Number(btn.dataset.rr);
          if (rerollsLeft[i] <= 0) return;
          rerollsLeft[i]--;
          const used = new Set(choices.map(x => x.id));
          const cands = getPool().filter(x => !used.has(x.id));
          if (cands.length > 0) choices[i] = cands[Math.floor(Math.random() * cands.length)];
          sfx.click();
          render();
        });
      });

      $('modal-card').querySelectorAll('[data-pick]').forEach(card => {
        card.addEventListener('click', () => {
          const picked = choices[Number(card.dataset.pick)];
          this.hexes.push(picked);
          picked.apply(this);
          sfx.merge();
          ttAdapter.vibrate('medium');
          $('modal-layer').classList.add('hidden');
          this.paused = false;
          this.syncUI();
        });
      });

      $('btn-ad-reroll').addEventListener('click', () => {
        ttAdapter.showRewardedAd(() => {
          choices = getPool().sort(() => Math.random() - 0.5).slice(0, 3);
          sfx.hexOpen();
          render();
        });
      });
    };
    render();
  }

  // ===== 多样化怪物波次编排 =====

  makeMonsterSpec(archKey, hpScale) {
    const a = MONSTER_ARCHETYPES[archKey];
    return {
      ...a,
      isBoss: false,
      hp: Math.round(a.hp * hpScale),
      shield: Math.round((a.shield || 0) * hpScale),
      maxShield: Math.round((a.shield || 0) * hpScale),
    };
  }

  startWave() {
    if (this.inWave) return;
    if (this.towers.length === 0) {
      this.addFloater(this.w / 2, this.h / 2, '先买 1 座防御塔放上高台！', '#ffca4b');
      sfx.hurt();
      return;
    }
    this.inWave = true;
    this.selectedShopIdx = null;
    this.spawnQueue = [];
    this.spawnTimer = 0.2;

    const w = this.wave;
    const hpScale = this.map.difficulty * Math.pow(1.28, w - 1);
    const count = 8 + w * 2;

    // 随波次循序渐进引入 7 类特性怪物，让玩家体验针对性克制！
    for (let i = 0; i < count; i++) {
      let arch = 'grunt';
      if (w === 1) arch = i % 3 === 0 ? 'sprinter' : 'grunt';
      else if (w === 2) arch = i % 3 === 0 ? 'shielder' : (i % 4 === 1 ? 'sprinter' : 'grunt');
      else if (w === 3) arch = i % 3 === 0 ? 'splitter' : (i % 4 === 1 ? 'shielder' : 'sprinter');
      else if (w === 4) arch = i % 4 === 0 ? 'golem' : (i % 4 === 1 ? 'healer' : (i % 3 === 0 ? 'splitter' : 'shielder'));
      else if (w >= 5) {
        const pool = ['sprinter', 'shielder', 'splitter', 'golem', 'healer', 'stealth'];
        arch = pool[(i + w) % pool.length];
      }
      this.spawnQueue.push(this.makeMonsterSpec(arch, hpScale));
    }

    if (w === 5 || w === 10) {
      const isFinal = w === 10;
      const sh = Math.round((isFinal ? 420 : 160) * hpScale);
      this.spawnQueue.push({
        isBoss: true,
        isFinalBoss: isFinal,
        kind: isFinal ? this.map.bossKind : 'boss_lava',
        name: isFinal ? this.map.bossName : '精英破城盾王',
        skill: isFinal ? this.map.bossSkill : 'shield',
        hp: Math.round((isFinal ? 1650 : 620) * hpScale),
        shield: sh, maxShield: sh,
        armor: isFinal ? 0.25 : 0.15,
        speed: isFinal ? 0.52 : 0.65,
        reward: isFinal ? 25 : 12,
        r: isFinal ? 19 : 16,
        color: isFinal ? '#d280ff' : '#ffca4b',
      });
      sfx.boss();
      this.shake = 10;
    }
    this.syncUI();
  }

  spawnEnemyFromSpec(spec, startIdx = 0, startProg = 0) {
    const path = this.map.path;
    const idx = clamp(startIdx, 0, path.length - 2);
    const p1 = this.cellCenter(path[idx][0], path[idx][1]);
    const p2 = this.cellCenter(path[idx + 1][0], path[idx + 1][1]);
    const e = {
      ...spec,
      maxHp: spec.hp,
      x: p1.x + (p2.x - p1.x) * startProg,
      y: p1.y + (p2.y - p1.y) * startProg,
      dirAngle: Math.atan2(p2.y - p1.y, p2.x - p1.x),
      pathIdx: idx, progress: startProg,
      seed: Math.random() * 10,
      slowTimer: 0, freezeTimer: 0,
      burnTimer: 0, burnDps: 0,
      poisonStacks: 0, poisonTimer: 0,
      vulnTimer: 0, vulnAmt: 0,
      stunTimer: 0, revealedTimer: 0,
      skillCd: 4.5, didHalfSplit: false, hitFlash: 0,
    };
    this.enemies.push(e);
    if (e.isBoss) {
      this.boss = e;
      $('boss-bar-wrap').classList.remove('hidden');
      $('boss-name').textContent = e.name;
      $('boss-skill-tag').textContent = e.isFinalBoss ? this.map.bossDesc.slice(0, 16) : '精英重盾(雷霆破盾)';
    }
  }

  // ===== 克制伤害与元素反应 =====

  dealDamage(e, rawDmg, element, canCrit = false, sourceTower = null) {
    if (e.hp <= 0) return;
    const syns = this.getSynergyCounts();
    const tDef = sourceTower ? getTowerDef(sourceTower.defId) : null;
    let dmg = rawDmg;

    // 虚空隐刃潜行减伤 50%（被寒冰/剧毒破隐后失效！）
    if (e.stealthed && e.revealedTimer <= 0) {
      if (element === 'ice' || element === 'poison') {
        e.revealedTimer = 5.0;
        this.addFloater(e.x, e.y - 18, '👁 破隐现形!', '#4cd8ff');
      } else {
        dmg *= 0.5;
      }
    }

    const critChance = sourceTower ? this.getTowerStats(sourceTower).crit : 0.1;
    const isCrit = canCrit && Math.random() < critChance;
    if (isCrit) dmg *= 1.85;

    // 破甲专精：毒液塔 / 2剧毒无视重甲！
    let armor = e.armor || 0;
    if (element === 'poison') armor = 0; // 剧毒天然无视护甲，专克黑曜石巨像！
    else if (e.poisonStacks > 0 && syns.poison >= 2) armor = Math.max(0, armor - 0.40);
    if (e.vulnTimer > 0) armor = 0;

    const vulnMult = 1 + (e.vulnTimer > 0 ? e.vulnAmt : 0) + (e.slowTimer > 0 && syns.ice >= 2 ? 0.22 : 0);
    dmg = dmg * (1 - armor) * vulnMult;

    if (element === 'ice' && syns.ice >= 4 && e.freezeTimer > 0) dmg += e.maxHp * 0.06;

    // 元素组合反应
    if (element === 'fire' && (e.slowTimer > 0 || e.freezeTimer > 0)) {
      e.slowTimer = 0;
      const blast = dmg * this.mods.meltMult;
      dmg += blast;
      this.wavesFx.push({ x: e.x, y: e.y, r: 6, maxR: 54, speed: 240, color: '#ff8a4c', width: 3 });
      this.addFloater(e.x, e.y - 18, `💥 融化 ${Math.round(blast)}`, '#ff9c4a');
      sfx.react();
    } else if (element === 'bolt' && (e.slowTimer > 0 || e.freezeTimer > 0)) {
      e.vulnTimer = 4.0; e.vulnAmt = this.mods.superconductVuln;
      if (e.shield > 0) { e.shield = 0; e.stunTimer = Math.max(e.stunTimer, 1.0); }
      this.wavesFx.push({ x: e.x, y: e.y, r: 6, maxR: 50, speed: 220, color: '#4cd8ff', width: 2.5 });
      this.addFloater(e.x, e.y - 18, '⚡ 超导破甲!', '#4cd8ff');
      sfx.react();
    } else if (element === 'fire' && e.poisonStacks >= 3) {
      const burst = e.poisonStacks * 24 * this.mods.toxBlastMult;
      e.poisonStacks = 0; dmg += burst;
      this.wavesFx.push({ x: e.x, y: e.y, r: 8, maxR: 60, speed: 260, color: '#4be895', width: 3 });
      this.addFloater(e.x, e.y - 18, `🌋 焚毒 ${Math.round(burst)}`, '#4be895');
      sfx.boom();
    }

    if (element === 'bolt' && isCrit && syns.bolt >= 4) {
      dmg += rawDmg * 1.85;
      this.beams.push({ kind: 'sky', x1: e.x, y1: 0, x2: e.x, y2: e.y, color: '#ffd84d', life: 0.16, maxLife: 0.16 });
    }

    // 破盾专精：轨道炮 3.5 倍破盾并震晕，特斯拉/2雷霆 2.8 倍破盾！
    if (e.shield > 0) {
      const shieldMult = tDef?.kind === 'railgun' ? 3.5 : (element === 'bolt' ? (syns.bolt >= 2 ? 3.0 : 2.5) : 1.0);
      const shieldDmg = dmg * shieldMult;
      if (shieldDmg >= e.shield) {
        const overflow = (shieldDmg - e.shield) / shieldMult;
        e.shield = 0;
        dmg = overflow;
        this.wavesFx.push({ x: e.x, y: e.y, r: 4, maxR: 38, speed: 220, color: '#62d4ff', width: 2.8 });
        if (tDef?.kind === 'railgun' || element === 'bolt') {
          e.stunTimer = Math.max(e.stunTimer, 1.2);
          this.addFloater(e.x, e.y - 20, '⚡ 破盾震晕!', '#62d4ff');
          sfx.react();
        }
      } else {
        e.shield -= shieldDmg;
        dmg = 0;
      }
    }

    e.hp -= dmg;
    e.hitFlash = 0.1;
    if (sourceTower) sourceTower.totalDmg += dmg;

    if (!e.isBoss && this.mods.executePct > 0 && e.hp > 0 && e.hp / e.maxHp <= this.mods.executePct) {
      e.hp = 0;
      this.addFloater(e.x, e.y - 14, '💀 斩杀!', '#4be895');
    }
    if (isCrit && dmg > 0) this.addFloater(e.x, e.y - 10, `${Math.round(dmg)}!`, '#ffca4b');
  }

  killEnemy(e) {
    this.kills += 1;
    this.gold += e.reward;
    if (this.mods.killGoldStep > 0 && this.kills % this.mods.killGoldStep === 0) {
      this.gold += 2;
      this.addFloater(e.x, e.y - 20, '+2🪙 拾荒', '#ffca4b');
    }

    // 裂变母体死亡 -> 原地裂变出 3 只高速小史莱姆！
    if (e.splitCount && e.splitCount > 0) {
      const hpScale = this.map.difficulty * Math.pow(1.28, this.wave - 1);
      this.addFloater(e.x, e.y - 18, `🦠 裂变 ×${e.splitCount}!`, '#a8ff4d');
      for (let k = 0; k < e.splitCount; k++) {
        const sub = this.makeMonsterSpec('mini_slime', hpScale);
        this.spawnEnemyFromSpec(sub, e.pathIdx, clamp(e.progress + (k - 1) * 0.16, 0, 0.95));
      }
    }

    // 4剧毒传染
    if (this.getSynergyCounts().poison >= 4 && e.poisonStacks > 0) {
      for (const o of this.enemies) {
        if (o !== e && o.hp > 0 && dist(o.x, o.y, e.x, e.y) < this.cell * 1.6) {
          o.poisonStacks += e.poisonStacks; o.poisonTimer = 4.5;
        }
      }
    }

    this.spawnParticles(e.x, e.y, e.color, e.isBoss ? 38 : 12, e.isBoss ? 220 : 145);
    if (e.isBoss) {
      this.boss = null;
      $('boss-bar-wrap').classList.add('hidden');
      this.shake = 12;
      sfx.boom();
    }
  }

  // ===== 主循环 =====

  update(rawDt) {
    if (this.paused) return;
    const dt = rawDt * this.speed;
    this.time += dt;
    this.shake = Math.max(0, this.shake - rawDt * 24);

    if (this.inWave && this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnEnemyFromSpec(this.spawnQueue.shift());
        this.spawnTimer = 0.60;
      }
    }

    const path = this.map.path;
    const survived = [];
    for (const e of this.enemies) {
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.slowTimer = Math.max(0, e.slowTimer - dt);
      e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      e.vulnTimer = Math.max(0, e.vulnTimer - dt);
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      e.revealedTimer = Math.max(0, e.revealedTimer - dt);

      // 再生魔偶回血（被烈焰灼烧时重伤禁疗 -75%！）
      if (e.regenRate && e.hp > 0 && e.hp < e.maxHp) {
        const healMult = e.burnTimer > 0 ? 0.25 : 1.0;
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * e.regenRate * healMult * dt);
      }

      if (e.burnTimer > 0) { e.burnTimer -= dt; e.hp -= e.burnDps * dt; }
      if (e.poisonTimer > 0 && e.poisonStacks > 0) {
        e.poisonTimer -= dt;
        let pdps = e.poisonStacks * (5.5 + e.maxHp * 0.0085);
        if (this.mods.poisonCrit && Math.random() < 0.25 * dt * 5) pdps *= 1.8;
        e.hp -= pdps * dt;
      }

      if (e.isBoss && e.hp > 0) {
        e.skillCd -= dt;
        if (e.skill === 'split_heal') {
          const healMult = e.burnTimer > 0 ? 0.25 : 1.0;
          e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.015 * healMult * dt);
          if (!e.didHalfSplit && e.hp < e.maxHp * 0.55) {
            e.didHalfSplit = true;
            this.addFloater(e.x, e.y - 26, '🟣 虚空分身裂变!', '#d280ff');
            const hpScale = this.map.difficulty * Math.pow(1.28, this.wave - 1);
            for (let k = 0; k < 4; k++) {
              this.spawnEnemyFromSpec(this.makeMonsterSpec('sprinter', hpScale), e.pathIdx, clamp(e.progress + k * 0.08, 0, 0.95));
            }
          }
        }
        if (e.skillCd <= 0) {
          e.skillCd = 5.5;
          if (e.skill === 'shield') {
            const addSh = Math.round(e.maxHp * 0.24);
            e.shield += addSh; e.maxShield = Math.max(e.maxShield || 1, e.shield);
            this.addFloater(e.x, e.y - 24, '🔥 熔岩护盾开启!', '#ffca4b');
            sfx.boss();
          } else if (e.skill === 'freeze_tower' && this.towers.length > 0) {
            const top = [...this.towers].sort((a, b) => b.totalDmg - a.totalDmg)[0];
            if (top) {
              top.frozen = 3.0;
              const p = this.cellCenter(top.col, top.row);
              this.addFloater(p.x, p.y - 18, '❄️ 塔被冰封 3秒!', '#4cd8ff');
              sfx.zap();
            }
          }
        }
      }

      if (e.hp <= 0) { this.killEnemy(e); continue; }

      if (e.freezeTimer <= 0 && e.stunTimer <= 0) {
        const syns = this.getSynergyCounts();
        const slowMult = e.slowTimer > 0 ? (syns.ice >= 2 ? 0.52 : 0.70) : 1.0;
        const step = (e.speed * this.cell * 1.15 * slowMult * dt) / this.cell;
        e.progress += step;
        while (e.progress >= 1 && e.pathIdx < path.length - 1) {
          e.progress -= 1; e.pathIdx += 1;
        }
        if (e.pathIdx >= path.length - 1) {
          const dmgBase = e.isBoss ? 8 : 1;
          this.hp = Math.max(0, this.hp - dmgBase);
          this.shake = 10; sfx.hurt(); ttAdapter.vibrate('heavy');
          if (e.isBoss) { this.boss = null; $('boss-bar-wrap').classList.add('hidden'); }
          if (this.hp <= 0) { this.onDefeat(); return; }
          continue;
        }
        const p1 = this.cellCenter(path[e.pathIdx][0], path[e.pathIdx][1]);
        const p2 = this.cellCenter(path[e.pathIdx + 1][0], path[e.pathIdx + 1][1]);
        e.x = p1.x + (p2.x - p1.x) * e.progress;
        e.y = p1.y + (p2.y - p1.y) * e.progress;
        e.dirAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      }
      survived.push(e);
    }
    this.enemies = survived;

    // 防御塔瞄准、后坐力与专属开火
    for (const tw of this.towers) {
      tw.recoil = Math.max(0, (tw.recoil || 0) - dt * 6);
      if (tw.frozen > 0) { tw.frozen -= dt; continue; }
      tw.cd -= dt;
      if (tw.cd > 0) continue;

      const pos = this.cellCenter(tw.col, tw.row);
      const st = this.getTowerStats(tw);
      const def = getTowerDef(tw.defId);

      // 磁暴轨道炮优先锁定有护盾目标，其余优先打最靠近终点的敌人！
      const inRange = this.enemies.filter(e => e.hp > 0 && dist(pos.x, pos.y, e.x, e.y) <= st.rangePx);
      if (inRange.length === 0) continue;
      inRange.sort((a, b) => {
        if (def.kind === 'railgun' && (b.shield > 0) !== (a.shield > 0)) return b.shield > 0 ? 1 : -1;
        return (b.pathIdx + b.progress) - (a.pathIdx + a.progress);
      });
      const target = inRange[0];

      tw.angle = Math.atan2(target.y - pos.y, target.x - pos.x);
      tw.recoil = 1.0;
      tw.cd = 1 / st.rate;

      const casts = Math.random() < this.mods.doubleCastChance ? 2 : 1;
      for (let c = 0; c < casts; c++) this.fireTower(tw, pos, target, st);
    }

    // 弹道更新（带抛物线进度 prog）
    this.projectiles = this.projectiles.filter(pr => {
      if (pr.target && pr.target.hp > 0 && pr.def.kind !== 'mortar') {
        pr.tx = pr.target.x; pr.ty = pr.target.y;
      }
      const total = Math.max(10, pr.totalDist);
      const step = pr.speed * dt;
      pr.traveled += step;
      pr.prog = clamp(pr.traveled / total, 0, 1);

      const ang = Math.atan2(pr.ty - pr.y, pr.tx - pr.x);
      if (dist(pr.x, pr.y, pr.tx, pr.ty) <= step + 8) {
        this.onProjectileHit(pr);
        return false;
      }
      pr.x += Math.cos(ang) * step;
      pr.y += Math.sin(ang) * step;
      return true;
    });

    this.groundZones = this.groundZones.filter(z => { z.life -= dt; return z.life > 0; });
    this.beams = this.beams.filter(b => { b.life -= dt; return b.life > 0; });
    this.wavesFx = this.wavesFx.filter(w => { w.r += w.speed * dt; return w.r < w.maxR; });
    this.particles = this.particles.filter(p => { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.life > 0; });
    this.floaters = this.floaters.filter(f => { f.life -= dt; f.y -= 26 * dt; return f.life > 0; });

    if (this.inWave && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.onWaveComplete();
    }
    this.syncHUDFast();
  }

  fireTower(tw, pos, target, st) {
    const def = getTowerDef(tw.defId);

    if (def.kind === 'tesla') {
      const hitSet = new Set([target]);
      let cur = target;
      const chains = (def.chains || 3) + (st.syns.bolt >= 2 ? 1 : 0) + this.mods.extraChains;
      let lx = pos.x, ly = pos.y;
      for (let i = 0; i < chains && cur; i++) {
        this.beams.push({ kind: 'tesla', x1: lx, y1: ly, x2: cur.x, y2: cur.y, color: '#ffd84d', life: 0.16, maxLife: 0.16 });
        this.dealDamage(cur, st.atk * Math.pow(0.88, i), 'bolt', true, tw);
        if (this.mods.boltStun && Math.random() < 0.25) cur.stunTimer = Math.max(cur.stunTimer, 0.8);
        lx = cur.x; ly = cur.y;
        cur = this.enemies.find(e => e.hp > 0 && !hitSet.has(e) && dist(lx, ly, e.x, e.y) < this.cell * 2.2);
        if (cur) hitSet.add(cur);
      }
      sfx.zap();
      return;
    }

    if (def.kind === 'laser') {
      if (tw.rampTarget === target) tw.rampStacks = Math.min(12, tw.rampStacks + 1);
      else { tw.rampTarget = target; tw.rampStacks = 0; }
      const dmg = st.atk * (1 + tw.rampStacks * 0.24);
      this.beams.push({ kind: 'laser', x1: pos.x, y1: pos.y, x2: target.x, y2: target.y, stacks: tw.rampStacks, life: 0.14, maxLife: 0.14 });
      this.dealDamage(target, dmg, 'fire', true, tw);
      target.burnTimer = 2.6; target.burnDps = Math.max(target.burnDps, st.atk * 0.35);
      this.spawnParticles(target.x, target.y, '#ff984a', 3, 90);
      return;
    }

    if (def.kind === 'railgun') {
      // 磁暴轨道炮：瞬发蓝白贯穿光束 + 磁环波！
      this.beams.push({ kind: 'railgun', x1: pos.x, y1: pos.y, x2: target.x, y2: target.y, life: 0.22, maxLife: 0.22 });
      this.dealDamage(target, st.atk, 'bolt', true, tw);
      this.spawnParticles(target.x, target.y, '#4cd8ff', 10, 180);
      this.shake = Math.max(this.shake, 3.5);
      sfx.zap();
      return;
    }

    this.projectiles.push({
      tw, def, st, target,
      x: pos.x, y: pos.y, tx: target.x, ty: target.y,
      totalDist: dist(pos.x, pos.y, target.x, target.y), traveled: 0, prog: 0,
      speed: def.kind === 'mortar' ? 320 : (def.kind === 'hive' ? 340 : 520),
      color: SYNERGIES[def.synergy].color,
    });
  }

  onProjectileHit(pr) {
    const { tw, def, st, target, tx, ty } = pr;
    const hitList = def.splash
      ? this.enemies.filter(e => e.hp > 0 && dist(e.x, e.y, tx, ty) <= def.splash * this.cell)
      : (target && target.hp > 0 ? [target] : []);

    // 专属落地地面视觉特效！
    if (def.kind === 'mortar') {
      this.groundZones.push({ kind: 'lava', x: tx, y: ty, r: def.splash * this.cell, life: 0.75, maxLife: 0.75, seed: Math.random() * 10 });
      this.wavesFx.push({ x: tx, y: ty, r: 6, maxR: def.splash * this.cell, speed: 240, color: '#ff6b4a', width: 2.8 });
      this.spawnParticles(tx, ty, '#ff8a4c', 12, 160);
      sfx.boom();
    } else if (def.kind === 'blizzard') {
      this.groundZones.push({ kind: 'blizzard', x: tx, y: ty, r: def.splash * this.cell, life: 1.2, maxLife: 1.2, seed: Math.random() * 10 });
      this.wavesFx.push({ x: tx, y: ty, r: 8, maxR: def.splash * this.cell, speed: 210, color: '#7beeff', width: 2.2 });
      sfx.zap();
    } else if (def.kind === 'venom') {
      this.groundZones.push({ kind: 'poison', x: tx, y: ty, r: this.cell * 0.65, life: 1.4, maxLife: 1.4, seed: Math.random() * 10 });
    } else if (def.kind === 'hive') {
      this.wavesFx.push({ x: tx, y: ty, r: 6, maxR: def.splash * this.cell, speed: 250, color: '#a8ff70', width: 2.5 });
      this.spawnParticles(tx, ty, '#a8ff70', 10, 150);
      sfx.boom();
    } else if (def.kind === 'icicle') {
      this.spawnParticles(tx, ty, '#8aefff', 6, 120);
    }

    for (const e of hitList) {
      this.dealDamage(e, st.atk, def.synergy, true, tw);
      if (def.synergy === 'fire') {
        e.burnTimer = 3.2; e.burnDps = Math.max(e.burnDps, st.atk * 0.3);
        if (st.syns.fire >= 4 && Math.random() < 0.30) {
          this.wavesFx.push({ x: e.x, y: e.y, r: 8, maxR: 62, speed: 260, color: '#ff6b4a', width: 3 });
          for (const o of this.enemies) if (dist(o.x, o.y, e.x, e.y) < 62) o.hp -= st.atk * 0.55;
        }
      } else if (def.kind === 'icicle') {
        e.slowTimer = Math.max(e.slowTimer, 3.0);
      } else if (def.kind === 'blizzard') {
        e.slowTimer = Math.max(e.slowTimer, 3.4);
        if (!e.isBoss && Math.random() < 0.35) e.freezeTimer = Math.max(e.freezeTimer, 1.4);
      } else if (def.synergy === 'poison') {
        e.poisonStacks += (tw.star >= 2 ? 2 : 1);
        e.poisonTimer = 4.5;
      }
    }
  }

  onWaveComplete() {
    this.inWave = false;
    const interest = Math.min(12, Math.floor(this.gold * this.mods.interestRate));
    const waveGold = 7 + this.wave;
    this.gold += waveGold + interest;
    sfx.coin();

    if (this.wave >= this.maxWaves) { this.onVictory(); return; }

    this.addFloater(this.w / 2, this.h * 0.4, `过关! +${waveGold}🪙 (利息 +${interest})`, '#ffca4b');
    this.wave += 1;
    this.rollShop(true);
    this.syncUI();

    if (this.wave === 5) this.openHexModal(2);
    else if (this.wave === 8) this.openHexModal(3);
  }

  onVictory() {
    this.paused = true;
    const rewardDust = 35 + this.map.id * 25;
    this.meta.stardust += rewardDust;
    if (this.map.id + 1 > this.meta.unlockedMap && this.map.id + 1 < MAPS.length) this.meta.unlockedMap = this.map.id + 1;
    this.saveMeta();
    sfx.merge();

    $('modal-layer').classList.remove('hidden');
    $('modal-card').innerHTML = `
      <div class="m-kicker">VICTORY · 关卡突破</div>
      <div class="m-title">🎉 通关 ${this.map.name}</div>
      <div class="m-sub">你用海克斯与克制阵容击溃了 ${this.map.bossName}！<br/>获得局外永久奖励：<strong style="color:#d280ff">+${rewardDust} 星尘 ✨</strong></div>
      <div class="cta-row">
        <button class="cta-gold" id="btn-share">📤 分享抖音战绩</button>
        <button class="cta-primary" id="btn-next-map">${this.map.id + 1 < MAPS.length ? '挑战下一关' : '再战本关'}</button>
      </div>`;
    $('btn-share').addEventListener('click', () => {
      if (!ttAdapter.shareResult(`我用 ${this.hexes.map(h => h.name).join('+')} 通关了海克斯防线 ${this.map.name}！`)) {
        this.addFloater(this.w / 2, this.h / 2, '已复制战绩分享文案!', '#4cd8ff');
      }
    });
    $('btn-next-map').addEventListener('click', () => {
      $('modal-layer').classList.add('hidden'); this.paused = false;
      this.startMap(Math.min(MAPS.length - 1, this.map.id + 1));
    });
  }

  onDefeat() {
    this.paused = true;
    const dust = Math.max(8, this.wave * 3);
    this.meta.stardust += dust;
    this.saveMeta();
    sfx.hurt();

    $('modal-layer').classList.remove('hidden');
    $('modal-card').innerHTML = `
      <div class="m-kicker">DEFEAT · 防线失守</div>
      <div class="m-title">止步第 ${this.wave} 波</div>
      <div class="m-sub">获得 <strong style="color:#d280ff">+${dust} 星尘 ✨</strong>（可用于升级永久天赋）</div>
      <div class="cta-row">
        ${!this.revivedThisRun ? '<button class="cta-gold" id="btn-revive">🎬 激励复活 (+10血清屏)</button>' : ''}
        <button class="cta-primary" id="btn-retry">重开本关</button>
      </div>`;
    const rev = $('btn-revive');
    if (rev) {
      rev.addEventListener('click', () => {
        ttAdapter.showRewardedAd(() => {
          this.revivedThisRun = true; this.hp = 10;
          this.enemies = this.enemies.filter(e => e.isBoss);
          $('modal-layer').classList.add('hidden'); this.paused = false;
          this.addFloater(this.w / 2, this.h / 2, '✨ 激励复活成功!', '#ffca4b');
          this.syncUI();
        });
      });
    }
    $('btn-retry').addEventListener('click', () => {
      $('modal-layer').classList.add('hidden'); this.paused = false;
      this.startMap(this.map.id);
    });
  }

  openMapModal() {
    this.paused = true;
    $('modal-layer').classList.remove('hidden');
    $('modal-card').innerHTML = `
      <div class="m-kicker">CAMPAIGN · 关卡与怪物图鉴</div>
      <div class="m-title">选择战区</div>
      <div class="list-stack">
        ${MAPS.map(m => {
          const locked = m.id > this.meta.unlockedMap;
          return `<div class="row-card">
            <div><strong>${m.name}</strong><small>Boss：${m.bossName} · ${m.bossDesc}</small></div>
            <button data-map="${m.id}" ${locked ? 'disabled' : ''}>${locked ? '未解锁' : '进入'}</button>
          </div>`;
        }).join('')}
      </div>
      <div class="cta-row"><button class="cta-ghost" id="btn-m-close">返回战斗</button></div>`;
    $('btn-m-close').addEventListener('click', () => { $('modal-layer').classList.add('hidden'); this.paused = false; });
    $('modal-card').querySelectorAll('[data-map]').forEach(b => {
      b.addEventListener('click', () => { $('modal-layer').classList.add('hidden'); this.paused = false; this.startMap(Number(b.dataset.map)); });
    });
  }

  openTalentModal() {
    this.paused = true;
    const render = () => {
      $('modal-layer').classList.remove('hidden');
      $('modal-card').innerHTML = `
        <div class="m-kicker">PERMANENT TALENTS · 局外成长</div>
        <div class="m-title">星尘天赋树 · ✨ ${this.meta.stardust}</div>
        <div class="list-stack">
          ${META_TALENTS.map(t => {
            const lv = this.meta.talents[t.id] || 0;
            const cost = t.baseCost + lv * 15;
            const maxed = lv >= t.maxLv;
            return `<div class="row-card">
              <div><strong>${t.name} <span style="color:#ffca4b">Lv.${lv}/${t.maxLv}</span></strong><small>${t.desc}</small></div>
              <button data-tal="${t.id}" ${maxed || this.meta.stardust < cost ? 'disabled' : ''}>${maxed ? '已满级' : `✨ ${cost}`}</button>
            </div>`;
          }).join('')}
        </div>
        <div class="cta-row"><button class="cta-ghost" id="btn-t-close">返回战斗</button></div>`;
      $('btn-t-close').addEventListener('click', () => { $('modal-layer').classList.add('hidden'); this.paused = false; this.syncUI(); });
      $('modal-card').querySelectorAll('[data-tal]').forEach(b => {
        b.addEventListener('click', () => {
          const t = META_TALENTS.find(x => x.id === b.dataset.tal);
          const lv = this.meta.talents[t.id] || 0;
          const cost = t.baseCost + lv * 15;
          if (lv < t.maxLv && this.meta.stardust >= cost) {
            this.meta.stardust -= cost; this.meta.talents[t.id] = lv + 1;
            if (t.id === 'global_atk') this.mods.globalAtk += 0.08;
            this.saveMeta(); sfx.merge(); render();
          }
        });
      });
    };
    render();
  }

  spawnParticles(x, y, color, count = 10, speed = 150) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(speed * 0.25, speed);
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rand(1.5, 3.2), color, life: 0.38, maxLife: 0.38 });
    }
  }

  addFloater(x, y, text, color = '#fff') {
    this.floaters.push({ x, y, text, color, life: 0.95, maxLife: 0.95 });
  }

  render() {
    renderArena(ctx, this);
  }

  syncHUDFast() {
    $('hud-hp').textContent = String(this.hp);
    $('hud-gold').textContent = String(this.gold);
    $('hud-interest').textContent = `+${Math.min(12, Math.floor(this.gold * this.mods.interestRate))}`;
    if (this.boss) $('boss-fill').style.width = `${clamp((this.boss.hp / this.boss.maxHp) * 100, 0, 100)}%`;
  }

  syncUI() {
    $('hud-map').textContent = this.map.short;
    $('hud-wave').textContent = `${this.wave}/${this.maxWaves}`;
    $('hud-stardust').textContent = String(this.meta.stardust);
    $('reroll-cost').textContent = `${this.mods.rerollCost}🪙`;
    $('btn-wave').textContent = this.inWave ? `⚔ 第 ${this.wave} 波激战中` : `⚔ 开始第 ${this.wave} 波`;
    $('btn-wave').disabled = this.inWave;
    $('place-hint').classList.toggle('hidden', this.selectedShopIdx === null);

    const syns = this.getSynergyCounts();
    $('syn-row').innerHTML = Object.values(SYNERGIES).map(s => {
      const c = syns[s.id];
      const cls = c >= 4 ? 't2' : (c >= 2 ? 't1' : '');
      return `<div class="syn-tag ${cls}" title="${s.t2} | ${s.t4}">${s.icon}${s.name} ${c}/4</div>`;
    }).join('');

    $('hex-row').innerHTML = this.hexes.map(h =>
      `<div class="hex-dot ${h.tier}" title="${h.name}：${h.desc}">${h.icon}</div>`
    ).join('');

    $('shop-grid').innerHTML = this.shop.map((slot, i) => {
      const def = getTowerDef(slot.defId);
      const syn = SYNERGIES[def.synergy];
      const canMerge = !slot.sold && this.towers.some(t => t.defId === def.id && t.star === 1);
      return `<div class="shop-card ${slot.sold ? 'sold' : ''} ${this.selectedShopIdx === i ? 'selected' : ''} ${canMerge ? 'can-merge' : ''}" data-s="${i}">
        ${canMerge ? '<span class="merge-pill">合 ★2</span>' : ''}
        <div class="sc-icon">${def.icon}</div>
        <div class="sc-name">${def.name}</div>
        <div class="sc-tag" style="color:${syn.color}">${def.counterTag}</div>
        <div class="sc-cost">🪙 ${def.cost}</div>
      </div>`;
    }).join('');
    $('shop-grid').querySelectorAll('[data-s]').forEach(el => {
      el.addEventListener('click', () => this.onShopCardClick(Number(el.dataset.s)));
    });

    const selTw = this.towers.find(t => t.uid === this.selectedTowerUid);
    const pop = $('tower-popover');
    if (selTw) {
      const def = getTowerDef(selTw.defId);
      const st = this.getTowerStats(selTw);
      const refund = Math.max(2, Math.round(def.cost * (selTw.star === 3 ? 3.2 : (selTw.star === 2 ? 1.8 : 0.8))));
      pop.classList.remove('hidden');
      pop.innerHTML = `
        <div class="tp-info">
          <strong>${def.icon} ${def.name} ${'★'.repeat(selTw.star)} · <span style="color:#ffca4b">${def.counterTag}</span></strong>
          <span>攻 ${st.atk} · 速 ${st.rate.toFixed(2)}/s · 累计伤 ${Math.round(selTw.totalDmg)}</span>
        </div>
        <div class="tp-btns">
          <button class="sell" id="btn-sell-tw">出售 +${refund}🪙</button>
          <button id="btn-close-pop">✕</button>
        </div>`;
      $('btn-sell-tw').addEventListener('click', () => this.sellSelectedTower());
      $('btn-close-pop').addEventListener('click', () => { this.selectedTowerUid = null; pop.classList.add('hidden'); });
    } else {
      pop.classList.add('hidden');
    }
    this.syncHUDFast();
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    }
    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = this.w / Math.max(1, rect.width);
      const sy = this.h / Math.max(1, rect.height);
      const col = Math.floor(((e.clientX - rect.left) * sx - this.ox) / this.cell);
      const row = Math.floor(((e.clientY - rect.top) * sy - this.oy) / this.cell);
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return;
      const existing = this.towers.find(t => t.col === col && t.row === row);
      if (existing) {
        this.selectedShopIdx = null;
        this.selectedTowerUid = this.selectedTowerUid === existing.uid ? null : existing.uid;
        sfx.click(); this.syncUI();
      } else if (this.selectedShopIdx !== null) {
        this.placeTowerAt(col, row);
      } else {
        this.selectedTowerUid = null; this.syncUI();
      }
    });

    $('btn-reroll').addEventListener('click', () => this.rollShop(false));
    $('btn-wave').addEventListener('click', () => this.startWave());
    $('btn-menu').addEventListener('click', () => this.openMapModal());
    $('btn-talents').addEventListener('click', () => this.openTalentModal());

    $('btn-speed').addEventListener('click', () => {
      this.speed = this.speed === 1 ? 2 : (this.speed === 2 ? 3 : 1);
      $('btn-speed').textContent = `${this.speed}×`;
      $('btn-speed').classList.toggle('active', this.speed > 1);
    });
    $('btn-mute').addEventListener('click', () => {
      $('btn-mute').textContent = sfx.toggleMute() ? '🔇' : '🔊';
    });
  }
}

const game = new HexTDGame();
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt);
  game.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

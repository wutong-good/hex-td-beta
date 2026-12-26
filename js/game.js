// 《元素海克斯防线 v1.0》核心引擎：6大原神元素反应 + 10把个性武器(含SSR) + Boss掉钻抽卡 + 武器/怪物图鉴
import { COLS, ROWS, MAPS, SYNERGIES, REACTIONS, TOWERS, MONSTER_ARCHETYPES, HEX_AUGMENTS, META_TALENTS, getTowerDef } from './data.js';
import { isEN, toggleLang, tx, EN_MAPS, EN_SYNERGIES, EN_REACTIONS, EN_TOWERS, EN_MONSTERS, EN_HEX, EN_TALENTS } from './i18n.js';
import { renderArena } from './renderer.js';
import { ttAdapter } from './tt-adapter.js';
import { sfx } from './audio.js';

const META_KEY = 'hex_td_meta_v2';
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

  // ===== 局外永久成长 + 钻石 + 抽卡解锁与升阶 =====

  loadMeta() {
    const saved = ttAdapter.getStorage(META_KEY, null);
    this.meta = saved || {
      stardust: 20,
      diamonds: 30, // 刚好够 1 抽体验，想五连/十连抽 SSR 自然驱动看广与打 Boss！
      pityCount: 0,
      unlockedMap: 0,
      selectedMap: 0,
      unlockedSSR: [],
      cardRanks: {},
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
    this.hp = 18 + t.base_hp * 4;
    this.maxHp = this.hp;
    this.gold = 12 + t.start_gold * 4;
    this.adGoldUses = 3; // 每局限 3 次看广领紧急军费 +15 金币
    this.adSsrUsed = false; // 每局限 1 次看广召唤临时 ★★ SSR 助战！

    this.hexes = [];
    this.mods = {
      interestRate: 0.10,
      rerollCost: 2,
      freeRerollChance: 0,
      globalAtk: t.global_atk * 0.08,
      globalRate: 0,
      meltMult: 2.2,
      superconductVuln: 0.40,
      overloadBoost: 1.0,
      toxBlastMult: 1.65,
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
      if (tw.star === 3) { starAtk *= 2.15; crit += 0.40; }
    }

    // 抽卡重复突破升阶：每阶永久 +15% 伤害！
    const cardRank = this.meta.cardRanks[tw.defId] || 0;
    let atkMult = (1 + this.mods.globalAtk) * (1 + cardRank * 0.15);
    let rateMult = 1 + this.mods.globalRate;

    if (def.synergy === 'fire' && syns.fire >= 2) atkMult += 0.25;
    if (def.synergy === 'bolt' && syns.bolt >= 2) rateMult += 0.28;

    if (this.mods.soloCarry && this.towers.filter(x => x.defId === tw.defId).length === 1) {
      atkMult += 0.70; rateMult += 0.35;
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
      cardRank,
    };
  }

  // ===== 商店与建塔合星 =====

  getAvailableShopPool() {
    return TOWERS.filter(t => {
      if (t.gachaOnly && !this.meta.unlockedSSR.includes(t.id)) return false;
      if (this.wave <= 2 && t.cost >= 5 && !t.gachaOnly) return false;
      return true;
    });
  }

  rollShop(free = false) {
    if (!free) {
      if (Math.random() >= this.mods.freeRerollChance) {
        if (this.gold < this.mods.rerollCost) {
          this.addFloater(this.w / 2, this.h - 30, '金币不足!', '#ff4d6d');
          sfx.hurt();
          return;
        }
        this.gold -= this.mods.rerollCost;
      } else {
        this.addFloater(this.w / 2, this.h - 40, '🎫 黄金门票免费刷新!', '#ffd466');
      }
      sfx.click();
    }
    this.selectedShopIdx = null;
    const pool = this.getAvailableShopPool();
    this.shop = Array.from({ length: 4 }, () => ({
      defId: pool[Math.floor(Math.random() * pool.length)].id,
      sold: false,
    }));
    this.syncUI();
  }

  onShopCardClick(idx) {
    const slot = this.shop[idx];
    if (!slot || slot.sold) return;
    const def = getTowerDef(slot.defId);
    if (this.gold < def.cost) {
      this.addFloater(this.w / 2, this.h - 30, `需要 ${def.cost} 金币`, '#ff4d6d');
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
      this.spawnParticles(pos.x, pos.y, '#ffd466', 24, 180);
      this.addFloater(pos.x, pos.y - 20, `★★ ${def.name} 升星!`, '#ffd466');
      this.checkChainMerge(existing);
      sfx.merge(); ttAdapter.vibrate('medium');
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
      this.spawnParticles(pos.x, pos.y, '#e08aff', 38, 260);
      this.addFloater(pos.x, pos.y - 26, `★★★ 传说 ${getTowerDef(tw.defId).name}!`, '#ffd466');
      this.shake = 10;
      sfx.merge(); ttAdapter.vibrate('heavy');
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
    this.spawnParticles(pos.x, pos.y, SYNERGIES[def.synergy].color, 16, 150);
    sfx.build(); ttAdapter.vibrate('light');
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

  // ===== 海克斯强化弹窗 =====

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
      const en = isEN();
      const tierLabel = en
        ? { silver: tx('tierSilver'), gold: tx('tierGold'), prismatic: tx('tierPrismatic') }
        : { silver: '银色强化', gold: '金色强化', prismatic: '🌈 棱彩终极强化' };
      $('modal-layer').classList.remove('hidden');
      $('modal-card').innerHTML = `
        <div class="m-kicker">${en ? tx('hexKicker', stageNum) : `HEXTECH AUGMENT · 第 ${stageNum}/3 次海克斯`}</div>
        <div class="m-title">${en ? tx('hexTitle') : '选择你的阵容方向'}</div>
        <div class="m-sub">${en ? tx('hexSub') : '搭配 6 大元素反应突破高难 Boss · 每张卡可单独重随'}</div>
        <div class="hex-list">
          ${choices.map((h, i) => `
            <div class="hex-choice ${h.tier}" data-pick="${i}">
              <div class="hc-icon">${h.icon}</div>
              <div class="hc-body">
                <div class="hc-tier">${tierLabel[h.tier]}</div>
                <div class="hc-name">${en ? (EN_HEX[h.id]?.name || h.name) : h.name}</div>
                <div class="hc-desc">${en ? (EN_HEX[h.id]?.desc || h.desc) : h.desc}</div>
              </div>
              <button class="hex-reroll-btn" data-rr="${i}" ${rerollsLeft[i] <= 0 ? 'disabled' : ''}>🎲 ${rerollsLeft[i]}</button>
            </div>
          `).join('')}
        </div>
        <div class="cta-row">
          <button class="cta-gold" id="btn-ad-reroll">${en ? tx('hexAdReroll') : '🎬 激励视频：全刷 3 张海克斯'}</button>
        </div>`;

      $('modal-card').querySelectorAll('[data-rr]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const i = Number(btn.dataset.rr);
          if (rerollsLeft[i] <= 0) return;
          rerollsLeft[i]--;
          const used = new Set(choices.map(x => x.id));
          const cands = getPool().filter(x => !used.has(x.id));
          if (cands.length > 0) choices[i] = cands[Math.floor(Math.random() * cands.length)];
          sfx.click(); render();
        });
      });

      $('modal-card').querySelectorAll('[data-pick]').forEach(card => {
        card.addEventListener('click', () => {
          const picked = choices[Number(card.dataset.pick)];
          this.hexes.push(picked);
          picked.apply(this);
          sfx.merge(); ttAdapter.vibrate('medium');
          $('modal-layer').classList.add('hidden');
          this.paused = false;
          this.syncUI();
        });
      });

      $('btn-ad-reroll').addEventListener('click', () => {
        ttAdapter.showRewardedAd(() => {
          choices = getPool().sort(() => Math.random() - 0.5).slice(0, 3);
          sfx.hexOpen(); render();
        });
      });
    };
    render();
  }

  // ===== 🎰 钻石祈愿抽卡系统（Boss 掉落钻石抽取 SSR 武器 & 永久突破升阶） =====

  doGachaPulls(count) {
    const cost = count === 10 ? 260 : (count === 5 ? 140 : 30);
    if (this.meta.diamonds < cost) return null;
    this.meta.diamonds -= cost;

    const results = [];
    for (let i = 0; i < count; i++) {
      this.meta.pityCount += 1;
      const isSSR = this.meta.pityCount >= 10 || Math.random() < 0.16;
      let picked;
      if (isSSR) {
        this.meta.pityCount = 0;
        const ssrs = TOWERS.filter(t => t.rarity === 'SSR');
        // 优先偏向未拥有的 SSR，减少歪卡挫败感
        const unowned = ssrs.filter(t => !this.meta.unlockedSSR.includes(t.id));
        const pool = (unowned.length > 0 && Math.random() < 0.72) ? unowned : ssrs;
        picked = pool[Math.floor(Math.random() * pool.length)];
        const isNew = !this.meta.unlockedSSR.includes(picked.id);
        if (isNew) this.meta.unlockedSSR.push(picked.id);
        else this.meta.cardRanks[picked.id] = (this.meta.cardRanks[picked.id] || 0) + 1;
        results.push({ def: picked, isNew, rank: this.meta.cardRanks[picked.id] || 0 });
      } else {
        const pool = TOWERS.filter(t => t.rarity !== 'SSR');
        picked = pool[Math.floor(Math.random() * pool.length)];
        this.meta.cardRanks[picked.id] = (this.meta.cardRanks[picked.id] || 0) + 1;
        results.push({ def: picked, isNew: false, rank: this.meta.cardRanks[picked.id] });
      }
    }
    this.saveMeta();
    sfx.merge();
    ttAdapter.vibrate('heavy');
    return results;
  }

  openGachaModal(lastResults = null) {
    this.paused = true;
    $('modal-layer').classList.remove('hidden');
    const en = isEN();
    const pityLeft = Math.max(1, 10 - this.meta.pityCount);
    const totalSSR = TOWERS.filter(t => t.rarity === 'SSR').length;

    $('modal-card').innerHTML = `
      <div class="m-kicker">${en ? tx('gachaKicker', this.meta.unlockedSSR.length, totalSSR) : `STARLIGHT WISH · SSR 收集 ${this.meta.unlockedSSR.length}/${totalSSR}`}</div>
      <div class="m-title">${en ? tx('gachaTitle', this.meta.diamonds) : `🎰 星辉武器祈愿 · 💎 ${this.meta.diamonds}`}</div>
      <div class="m-sub">${en ? tx('gachaSub', pityLeft) : `Boss & 宝藏哥布林爆钻石 · 重复卡永久突破 <strong style="color:#ffd466">+15%伤</strong><br/>SSR 概率 16% · 距必出 <strong style="color:#ffd466">SSR 限定武器</strong> 还差 <strong>${pityLeft}</strong> 抽`}</div>
      ${lastResults ? `
        <div class="gacha-results">
          ${lastResults.map(r => `
            <div class="gacha-card ${r.def.rarity.toLowerCase()}">
              <div style="font-size:24px">${r.def.icon}</div>
              <div style="font-size:10.5px;font-weight:900;color:${r.def.rarity === 'SSR' ? '#ffd466' : '#fff'}">${r.def.rarity}·${en ? (EN_TOWERS[r.def.id]?.name || r.def.name) : r.def.name}</div>
              <div style="font-size:9.5px;color:#52f09a;margin-top:2px">${r.isNew ? (en ? tx('newPool') : '✨ 解锁入池!') : (en ? tx('rankUp', r.rank) : `阶+${r.rank} (+${r.rank * 15}%)`)}</div>
            </div>
          `).join('')}
        </div>
      ` : `
        <div class="list-stack" style="margin-bottom:8px">
          ${TOWERS.filter(t => t.rarity === 'SSR').map(t => {
            const owned = this.meta.unlockedSSR.includes(t.id);
            return `<div class="row-card ssr">
              <div><strong>${t.icon} [SSR] ${en ? (EN_TOWERS[t.id]?.name || t.name) : t.name} ${owned ? (en ? tx('unlocked') : '✅已解锁') : (en ? tx('lockedGacha') : '🔒限定')}</strong><small>${en ? (EN_TOWERS[t.id]?.desc || t.desc) : t.desc}</small></div>
            </div>`;
          }).join('')}
        </div>
      `}
      <div class="sticky-footer">
        <div class="cta-row" style="margin-top:0">
          <button class="cta-gold" id="btn-pull-1" ${this.meta.diamonds < 30 ? 'disabled' : ''}>${en ? tx('pull1') : '单抽 💎30'}</button>
          <button class="cta-gold" id="btn-pull-5" ${this.meta.diamonds < 140 ? 'disabled' : ''}>${en ? tx('pull5') : '五连 💎140'}</button>
          <button class="cta-primary" id="btn-pull-10" ${this.meta.diamonds < 260 ? 'disabled' : ''}>${en ? tx('pull10') : '十连 💎260'}</button>
        </div>
        <div class="cta-row" style="margin-top:6px">
          <button class="cta-gold" id="btn-ad-dia">${en ? tx('adDia') : '🎬 激励领 💎25'}</button>
          <button class="cta-ghost" id="btn-g-close">${en ? tx('back') : '返回战场'}</button>
        </div>
      </div>`;

    $('btn-pull-1').addEventListener('click', () => { const r = this.doGachaPulls(1); if (r) { this.syncUI(); this.openGachaModal(r); } });
    $('btn-pull-5').addEventListener('click', () => { const r = this.doGachaPulls(5); if (r) { this.syncUI(); this.openGachaModal(r); } });
    $('btn-pull-10').addEventListener('click', () => { const r = this.doGachaPulls(10); if (r) { this.syncUI(); this.openGachaModal(r); } });
    $('btn-ad-dia').addEventListener('click', () => {
      ttAdapter.showRewardedAd(() => {
        this.meta.diamonds += 25; this.saveMeta(); sfx.coin(); this.syncUI(); this.openGachaModal(lastResults);
      });
    });
    $('btn-g-close').addEventListener('click', () => { $('modal-layer').classList.add('hidden'); this.paused = false; this.syncUI(); });
  }

  // ===== 📖 图鉴系统（武器大全 / 怪物大全 / 元素反应表） =====

  openCodexModal(tab = 'weapons') {
    this.paused = true;
    $('modal-layer').classList.remove('hidden');

    const en = isEN();
    let bodyHtml = '';
    if (tab === 'weapons') {
      bodyHtml = `<div class="list-stack">
        ${TOWERS.map(t => {
          const syn = SYNERGIES[t.synergy];
          const rank = this.meta.cardRanks[t.id] || 0;
          const locked = t.gachaOnly && !this.meta.unlockedSSR.includes(t.id);
          const tName = en ? (EN_TOWERS[t.id]?.name || t.name) : t.name;
          const tTag = en ? (EN_TOWERS[t.id]?.tag || t.counterTag) : t.counterTag;
          const tDesc = en ? (EN_TOWERS[t.id]?.desc || t.desc) : t.desc;
          const sName = en ? EN_SYNERGIES[t.synergy].name : syn.name;
          return `<div class="row-card ${t.rarity === 'SSR' ? 'ssr' : ''}" style="opacity:${locked ? 0.65 : 1}">
            <div>
              <strong>${t.icon} [${t.rarity}] ${tName} <span style="color:${syn.color}">${syn.icon}${sName}</span> ${rank > 0 ? `<span style="color:#ffd466">${en ? `R+${rank}` : `阶+${rank}`}</span>` : ''}</strong>
              <small>${tTag} · ATK ${t.atk} · SPD ${t.rate} · ${t.cost}🪙</small>
              <small>${tDesc}</small>
            </div>
            <span style="font-size:10px;color:${locked ? '#ff8e9e' : '#52f09a'};white-space:nowrap">${locked ? (en ? tx('lockedGacha') : '🔒抽卡解锁') : (en ? tx('owned') : '已拥有')}</span>
          </div>`;
        }).join('')}
      </div>`;
    } else if (tab === 'monsters') {
      bodyHtml = `<div class="list-stack">
        ${Object.values(MONSTER_ARCHETYPES).map(m => `
          <div class="row-card">
            <div>
              <strong>${m.icon} ${en ? (EN_MONSTERS[m.kind]?.name || m.name) : m.name} <span style="color:#b2a8cb;font-size:10px">HP ${m.hp} ${m.shield ? `SH ${m.shield}` : ''}</span></strong>
              <small>${en ? (EN_MONSTERS[m.kind]?.trait || m.trait) : `特性：${m.trait}`}</small>
              <small style="color:#ffd466">${en ? `Counter: ${EN_MONSTERS[m.kind]?.weak || m.weak}` : `克制攻略：${m.weak}`}</small>
            </div>
          </div>
        `).join('')}
        ${MAPS.map((mp, idx) => `
          <div class="row-card ssr">
            <div>
              <strong>👑 [Boss] ${en ? EN_MAPS[idx].bossName : mp.bossName} (${en ? EN_MAPS[idx].short : mp.short})</strong>
              <small>${en ? EN_MAPS[idx].bossDesc : mp.bossDesc}</small>
              <small style="color:#7ef0ff">${en ? `Drops: 💎 ${mp.diamondDrop} Gems` : `击杀必爆：💎 ${mp.diamondDrop} 钻石`}</small>
            </div>
          </div>
        `).join('')}
      </div>`;
    } else {
      bodyHtml = `<div class="list-stack">
        ${REACTIONS.map(r => `
          <div class="row-card">
            <div>
              <strong style="color:${r.color}">${en ? EN_REACTIONS[r.id].pair : r.pair} ＝ 【${en ? EN_REACTIONS[r.id].name : r.name}】</strong>
              <small>${en ? EN_REACTIONS[r.id].desc : r.desc}</small>
            </div>
          </div>
        `).join('')}
      </div>`;
    }

    $('modal-card').innerHTML = `
      <div class="m-kicker">${en ? tx('codexKicker') : 'ARCANE CODEX · 元素防线战略百科'}</div>
      <div class="m-title">${en ? tx('codexTitle') : '📖 战略图鉴大全'}</div>
      <div class="tabs-bar">
        <button class="tab-pill ${tab === 'weapons' ? 'active' : ''}" data-ct="weapons">${en ? tx('tabWeapons', TOWERS.length) : `⚔ 武器(${TOWERS.length})`}</button>
        <button class="tab-pill ${tab === 'monsters' ? 'active' : ''}" data-ct="monsters">${en ? tx('tabMonsters', Object.keys(MONSTER_ARCHETYPES).length + MAPS.length) : `👾 怪物(${Object.keys(MONSTER_ARCHETYPES).length + MAPS.length})`}</button>
        <button class="tab-pill ${tab === 'reactions' ? 'active' : ''}" data-ct="reactions">${en ? tx('tabReactions') : '✨ 6大反应'}</button>
      </div>
      ${bodyHtml}
      <div class="sticky-footer"><div class="cta-row" style="margin-top:0"><button class="cta-ghost" style="flex:1" id="btn-c-close">${en ? tx('back') : '返回战场'}</button></div></div>`;

    $('modal-card').querySelectorAll('[data-ct]').forEach(b => {
      b.addEventListener('click', () => { sfx.click(); this.openCodexModal(b.dataset.ct); });
    });
    $('btn-c-close').addEventListener('click', () => { $('modal-layer').classList.add('hidden'); this.paused = false; });
  }

  // ===== 波次与怪物 =====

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
      this.addFloater(this.w / 2, this.h / 2, '先买 1 座防御塔放上高台！', '#ffd466');
      sfx.hurt();
      return;
    }
    this.inWave = true;
    this.selectedShopIdx = null;
    this.spawnQueue = [];
    this.spawnTimer = 0.2;

    const w = this.wave;
    const hpScale = this.map.difficulty * Math.pow(1.36, w - 1);
    const count = 10 + w * 2;

    for (let i = 0; i < count; i++) {
      let arch = 'grunt';
      if (w === 1) arch = i % 3 === 0 ? 'sprinter' : 'grunt';
      else if (w === 2) arch = i % 3 === 0 ? 'shielder' : (i % 4 === 1 ? 'sprinter' : 'grunt');
      else if (w === 3) arch = i % 3 === 0 ? 'splitter' : (i % 4 === 1 ? 'bomber' : 'shielder');
      else if (w === 4) arch = ['golem', 'healer', 'drummer', 'splitter', 'shielder'][i % 5];
      else if (w === 5 || w === 6) arch = ['arcane_orb', 'frost_beast', 'rod_beetle', 'stealth', 'bomber', 'drummer'][i % 6];
      else if (w >= 7) {
        const pool = ['blink_bat', 'twin_titan', 'arcane_orb', 'frost_beast', 'rod_beetle', 'stealth', 'healer', 'splitter', 'bomber', 'drummer'];
        arch = pool[(i + w * 2) % pool.length];
      }
      this.spawnQueue.push(this.makeMonsterSpec(arch, hpScale));
    }

    // 第 3 / 6 / 8 波随机乱入黄金宝藏哥布林（击杀爆 +15🪙 + 💎8 钻！）
    if (w === 3 || w === 6 || w === 8) {
      this.spawnQueue.splice(Math.floor(this.spawnQueue.length / 2), 0, this.makeMonsterSpec('goblin', hpScale));
    }

    if (w === 5 || w === 10) {
      const isFinal = w === 10;
      const sh = Math.round((isFinal ? 520 : 210) * hpScale);
      this.spawnQueue.push({
        isBoss: true, isFinalBoss: isFinal,
        kind: isFinal ? this.map.bossKind : 'boss_lava',
        name: isFinal ? this.map.bossName : '精英破城盾王',
        skill: isFinal ? this.map.bossSkill : 'shield',
        hp: Math.round((isFinal ? 1950 : 750) * hpScale),
        shield: sh, maxShield: sh,
        armor: isFinal ? 0.28 : 0.16,
        speed: isFinal ? 0.54 : 0.66,
        reward: isFinal ? 30 : 15,
        diamondDrop: isFinal ? (this.map.diamondDrop || 60) : 24,
        r: isFinal ? 20 : 17,
        color: isFinal ? '#e08aff' : '#ffd466',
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
      aura: null, auraTimer: 0, // 原神式头顶元素附着！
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
      $('boss-name').textContent = `👑 ${e.name}`;
      $('boss-skill-tag').textContent = `击杀爆 💎${e.diamondDrop}`;
    }
  }

  // ===== 原神式 6 大元素反应与克制伤害引擎 =====

  dealDamage(e, rawDmg, element, canCrit = false, sourceTower = null, allowReaction = true) {
    if (e.hp <= 0) return;
    const syns = this.getSynergyCounts();
    const tDef = sourceTower ? getTowerDef(sourceTower.defId) : null;
    let dmg = rawDmg;

    // 隐身怪反隐检测
    if (e.stealthed && e.revealedTimer <= 0) {
      if (element === 'ice' || element === 'poison') {
        e.revealedTimer = 5.0;
        this.addFloater(e.x, e.y - 18, '👁 破隐现形!', '#5ce6ff');
      } else {
        dmg *= 0.5;
      }
    }

    const critChance = sourceTower ? this.getTowerStats(sourceTower).crit : 0.12;
    const isCrit = canCrit && Math.random() < critChance;
    if (isCrit) dmg *= 1.85;

    // 破甲专精
    let armor = e.armor || 0;
    if (element === 'poison') armor = 0;
    else if (e.poisonStacks > 0 && syns.poison >= 2) armor = Math.max(0, armor - 0.45);
    if (e.vulnTimer > 0) armor = 0;

    const vulnMult = 1 + (e.vulnTimer > 0 ? e.vulnAmt : 0) + (e.slowTimer > 0 && syns.ice >= 2 ? 0.22 : 0);
    dmg = dmg * (1 - armor) * vulnMult;

    // 怪物元素抗性/弱点
    if (e.fireWeak && element === 'fire') dmg *= e.fireWeak;
    if (e.boltResist && element === 'bolt') dmg *= e.boltResist;
    // 奥术魔免灵：单次受击伤害上限
    if (e.dmgCapRatio) dmg = Math.min(dmg, e.maxHp * e.dmgCapRatio);

    if (element === 'ice' && syns.ice >= 4 && e.freezeTimer > 0) dmg += e.maxHp * 0.06;

    // ===== 6 大两两元素反应结算 =====
    if (allowReaction && element) {
      const prev = e.auraTimer > 0 ? e.aura : null;
      if (prev && prev !== element) {
        const pair = [prev, element].sort().join('+');
        e.aura = null; e.auraTimer = 0; // 消耗元素附着

        if (pair === 'fire+ice') {
          // 1. 融化爆裂
          const blast = dmg * (this.mods.meltMult - 1);
          dmg += blast;
          this.wavesFx.push({ x: e.x, y: e.y, r: 6, maxR: 54, speed: 250, color: '#ff9642', width: 3 });
          this.addFloater(e.x, e.y - 20, `💥 融化 ${Math.round(dmg)}`, '#ff9642');
          sfx.react();
        } else if (pair === 'bolt+ice') {
          // 2. 超导破甲
          e.vulnTimer = 5.0; e.vulnAmt = this.mods.superconductVuln;
          if (e.shield > 0) { e.shield = 0; e.stunTimer = Math.max(e.stunTimer, 1.1); }
          this.wavesFx.push({ x: e.x, y: e.y, r: 6, maxR: 52, speed: 230, color: '#5ce6ff', width: 2.8 });
          this.addFloater(e.x, e.y - 20, '⚡ 超导破甲!', '#5ce6ff');
          sfx.react();
        } else if (pair === 'bolt+fire') {
          // 3. 超载击退（沿路径倒推救命！）
          const rad = 64 * this.mods.overloadBoost;
          const kb = (e.isBoss ? 0.18 : 0.68) * this.mods.overloadBoost;
          this.wavesFx.push({ x: e.x, y: e.y, r: 8, maxR: rad, speed: 290, color: '#ff52a8', width: 3.2 });
          this.addFloater(e.x, e.y - 20, '💣 超载击退!', '#ff52a8');
          for (const o of this.enemies) {
            if (o.hp > 0 && dist(o.x, o.y, e.x, e.y) <= rad) {
              o.hp -= dmg * 0.75;
              o.stunTimer = Math.max(o.stunTimer, 0.7);
              // 沿路径向后退
              o.progress -= kb;
              while (o.progress < 0 && o.pathIdx > 0) { o.pathIdx -= 1; o.progress += 1; }
              o.progress = Math.max(0, o.progress);
            }
          }
          this.shake = Math.max(this.shake, 4);
          sfx.boom();
        } else if (pair === 'fire+poison') {
          // 4. 烈焰焚毒
          const stacks = Math.max(2, e.poisonStacks);
          const burst = stacks * 26 * this.mods.toxBlastMult;
          e.poisonStacks = 0; dmg += burst;
          this.groundZones.push({ kind: 'lava', x: e.x, y: e.y, r: 52, life: 2.2, maxLife: 2.2, seed: Math.random() * 10 });
          this.wavesFx.push({ x: e.x, y: e.y, r: 8, maxR: 60, speed: 260, color: '#52f09a', width: 3 });
          this.addFloater(e.x, e.y - 20, `🌋 焚毒 ${Math.round(burst)}`, '#52f09a');
          sfx.boom();
        } else if (pair === 'ice+poison') {
          // 5. 霜毒结晶
          if (!e.isBoss) e.freezeTimer = Math.max(e.freezeTimer, 1.8);
          e.poisonStacks = Math.max(2, e.poisonStacks * 2);
          e.poisonTimer = 5.0;
          this.wavesFx.push({ x: e.x, y: e.y, r: 6, maxR: 48, speed: 220, color: '#8ef5ff', width: 2.6 });
          this.addFloater(e.x, e.y - 20, '🧊 霜毒结晶!', '#8ef5ff');
          sfx.react();
        } else if (pair === 'bolt+poison') {
          // 6. 激化蔓生：炸出 3 道追踪毒电弹！
          this.addFloater(e.x, e.y - 20, '✨ 激化蔓生!', '#d5ff55');
          const others = this.enemies.filter(o => o !== e && o.hp > 0 && dist(o.x, o.y, e.x, e.y) < this.cell * 2.6).slice(0, 3);
          for (const o of others) {
            this.projectiles.push({
              isSpark: true, def: { kind: 'spark', synergy: 'bolt' }, tw: sourceTower,
              st: { atk: rawDmg * 0.9, syns }, target: o,
              x: e.x, y: e.y, tx: o.x, ty: o.y, totalDist: dist(e.x, e.y, o.x, o.y), traveled: 0, prog: 0, speed: 560, color: '#d5ff55',
            });
          }
          sfx.zap();
        }
      } else {
        // 挂上当前元素附着，等待其他元素触发反应！
        e.aura = element;
        e.auraTimer = 4.5;
      }
    }

    if (element === 'bolt' && isCrit && syns.bolt >= 4) {
      dmg += rawDmg * 1.85;
      this.beams.push({ kind: 'sky', x1: e.x, y1: 0, x2: e.x, y2: e.y, color: '#ffe055', life: 0.16, maxLife: 0.16 });
    }

    // 破盾专精（轨道炮 3.5× 破盾震晕；雷神审判塔无视护盾！）
    if (e.shield > 0 && tDef?.kind !== 'raiden') {
      const shieldMult = tDef?.kind === 'railgun' ? 3.5 : (element === 'bolt' ? (syns.bolt >= 2 ? 3.0 : 2.5) : 1.0);
      const shieldDmg = dmg * shieldMult;
      if (shieldDmg >= e.shield) {
        const overflow = (shieldDmg - e.shield) / shieldMult;
        e.shield = 0; dmg = overflow;
        this.wavesFx.push({ x: e.x, y: e.y, r: 4, maxR: 40, speed: 230, color: '#5ce6ff', width: 2.8 });
        if (tDef?.kind === 'railgun' || element === 'bolt') {
          e.stunTimer = Math.max(e.stunTimer, 1.3);
          this.addFloater(e.x, e.y - 22, '⚡ 破盾震晕!', '#5ce6ff');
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
      this.addFloater(e.x, e.y - 14, '💀 斩杀!', '#52f09a');
    }
    if (isCrit && dmg > 0) this.addFloater(e.x, e.y - 10, `${Math.round(dmg)}!`, '#ffd466');
  }

  killEnemy(e) {
    this.kills += 1;
    this.gold += e.reward;
    if (this.mods.killGoldStep > 0 && this.kills % this.mods.killGoldStep === 0) {
      this.gold += 2;
      this.addFloater(e.x, e.y - 20, '+2🪙 拾荒', '#ffd466');
    }

    // Boss 或黄金宝藏哥布林击杀爆钻石！
    if (e.diamondDrop) {
      this.meta.diamonds += e.diamondDrop;
      this.saveMeta();
      this.addFloater(e.x, e.y - 28, `💎 掉落 +${e.diamondDrop} 钻石!`, '#7ef0ff');
    }

    // 自爆炎魔死亡震晕最近防御塔
    if (e.deathStunTower && this.towers.length > 0) {
      const near = [...this.towers].sort((a, b) => {
        const pa = this.cellCenter(a.col, a.row), pb = this.cellCenter(b.col, b.row);
        return dist(e.x, e.y, pa.x, pa.y) - dist(e.x, e.y, pb.x, pb.y);
      })[0];
      if (near) {
        const p = this.cellCenter(near.col, near.row);
        if (dist(e.x, e.y, p.x, p.y) < this.cell * 2.4) {
          near.frozen = Math.max(near.frozen, 1.8);
          this.addFloater(p.x, p.y - 16, '💣 自爆震晕!', '#ff526f');
        }
      }
    }

    // 双生泰坦分裂出 1 盾卫 + 1 黑曜石巨像！
    if (e.splitPair) {
      const hpScale = this.map.difficulty * Math.pow(1.30, this.wave - 1);
      this.addFloater(e.x, e.y - 22, '🧬 泰坦双生分裂!', '#ff85b3');
      e.splitPair.forEach((k, idx) => {
        this.spawnEnemyFromSpec(this.makeMonsterSpec(k, hpScale), e.pathIdx, clamp(e.progress + (idx === 0 ? -0.15 : 0.15), 0, 0.95));
      });
    }

    if (e.splitCount && e.splitCount > 0) {
      const hpScale = this.map.difficulty * Math.pow(1.30, this.wave - 1);
      this.addFloater(e.x, e.y - 18, `🦠 裂变 ×${e.splitCount}!`, '#a8ff4d');
      for (let k = 0; k < e.splitCount; k++) {
        this.spawnEnemyFromSpec(this.makeMonsterSpec('mini_slime', hpScale), e.pathIdx, clamp(e.progress + (k - 1) * 0.16, 0, 0.95));
      }
    }

    if (this.getSynergyCounts().poison >= 4 && e.poisonStacks > 0) {
      for (const o of this.enemies) {
        if (o !== e && o.hp > 0 && dist(o.x, o.y, e.x, e.y) < this.cell * 1.6) {
          o.poisonStacks += e.poisonStacks; o.poisonTimer = 4.5;
        }
      }
    }

    this.spawnParticles(e.x, e.y, e.color, e.isBoss ? 40 : 12, e.isBoss ? 230 : 145);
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
        this.spawnTimer = 0.58;
      }
    }

    // 持续地面区域伤害（毒沼 / 熔岩火海）
    for (const z of this.groundZones) {
      z.life -= dt;
      if (z.dps && z.dps > 0) {
        for (const e of this.enemies) {
          if (e.hp > 0 && dist(e.x, e.y, z.x, z.y) <= z.r) {
            e.hp -= z.dps * dt;
            if (z.kind === 'poison') { e.poisonTimer = 3.5; e.poisonStacks = Math.min(15, e.poisonStacks + dt * 1.4); e.aura = e.aura || 'poison'; e.auraTimer = 3; }
          }
        }
      }
    }
    this.groundZones = this.groundZones.filter(z => z.life > 0);

    const path = this.map.path;
    const survived = [];
    for (const e of this.enemies) {
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.auraTimer = Math.max(0, e.auraTimer - dt);
      if (e.auraTimer <= 0) e.aura = null;
      e.slowTimer = Math.max(0, e.slowTimer - dt);
      e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      e.vulnTimer = Math.max(0, e.vulnTimer - dt);
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      e.revealedTimer = Math.max(0, e.revealedTimer - dt);

      if (e.regenRate && e.hp > 0 && e.hp < e.maxHp) {
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * e.regenRate * (e.burnTimer > 0 ? 0.25 : 1.0) * dt);
      }
      if (e.burnTimer > 0) { e.burnTimer -= dt; e.hp -= e.burnDps * dt; }
      if (e.poisonTimer > 0 && e.poisonStacks > 0) {
        e.poisonTimer -= dt;
        let pdps = e.poisonStacks * (5.5 + e.maxHp * 0.0085);
        if (this.mods.poisonCrit && Math.random() < 0.25 * dt * 5) pdps *= 1.8;
        e.hp -= pdps * dt;
      }

      // 深渊闪烁蝠周期向前瞬移
      if (e.blinkCd && e.hp > 0 && e.freezeTimer <= 0 && e.stunTimer <= 0) {
        e.blinkTimer = (e.blinkTimer ?? e.blinkCd) - dt;
        if (e.blinkTimer <= 0) {
          e.blinkTimer = e.blinkCd;
          e.progress += 1.1;
          while (e.progress >= 1 && e.pathIdx < path.length - 1) { e.progress -= 1; e.pathIdx += 1; }
          this.addFloater(e.x, e.y - 14, '🦇 闪烁!', '#f08cff');
        }
      }

      if (e.isBoss && e.hp > 0) {
        e.skillCd -= dt;
        if (e.skill === 'split_heal' || e.skill === 'brood_regen' || e.skill === 'omni_boss') {
          e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.015 * (e.burnTimer > 0 ? 0.25 : 1.0) * dt);
          if (!e.didHalfSplit && e.hp < e.maxHp * 0.55) {
            e.didHalfSplit = true;
            this.addFloater(e.x, e.y - 26, '🟣 分身裂变潮!', '#e08aff');
            const hpScale = this.map.difficulty * Math.pow(1.30, this.wave - 1);
            for (let k = 0; k < 4; k++) this.spawnEnemyFromSpec(this.makeMonsterSpec('sprinter', hpScale), e.pathIdx, clamp(e.progress + k * 0.08, 0, 0.95));
          }
        }
        if (e.skillCd <= 0) {
          e.skillCd = 5.2;
          const activeSkill = e.skill === 'omni_boss' ? ['shield', 'freeze_tower', 'brood_regen'][Math.floor(Math.random() * 3)] : e.skill;
          if (activeSkill === 'shield') {
            e.shield += Math.round(e.maxHp * 0.24); e.maxShield = Math.max(e.maxShield || 1, e.shield);
            this.addFloater(e.x, e.y - 24, '🔥 熔岩护盾开启!', '#ffd466'); sfx.boss();
          } else if ((activeSkill === 'freeze_tower' || activeSkill === 'emp_dash') && this.towers.length > 0) {
            const cnt = activeSkill === 'emp_dash' ? 2 : 1;
            const tops = [...this.towers].sort((a, b) => b.totalDmg - a.totalDmg).slice(0, cnt);
            for (const top of tops) {
              top.frozen = 2.8;
              const p = this.cellCenter(top.col, top.row);
              this.addFloater(p.x, p.y - 18, activeSkill === 'emp_dash' ? '⚡ 雷暴麻痹!' : '❄️ 塔被冰封!', '#5ce6ff');
            }
            sfx.zap();
          } else if (activeSkill === 'brood_regen') {
            const hpScale = this.map.difficulty * Math.pow(1.30, this.wave - 1);
            this.spawnEnemyFromSpec(this.makeMonsterSpec('splitter', hpScale), e.pathIdx, e.progress);
            this.addFloater(e.x, e.y - 24, '☠️ 孵化裂变母体!', '#a8ff4d');
          }
        }
      }

      if (e.hp <= 0) { this.killEnemy(e); continue; }

      if ((e.freezeTimer <= 0 || e.iceImmune) && e.stunTimer <= 0) {
        const syns = this.getSynergyCounts();
        let slowMult = e.slowTimer > 0 ? (syns.ice >= 2 ? 0.52 : 0.70) : 1.0;
        if (e.iceImmune) slowMult = 1 - (1 - slowMult) * 0.45;
        // 战鼓督军周围加速光环
        const hasted = this.enemies.some(o => o !== e && o.auraHaste && o.hp > 0 && dist(o.x, o.y, e.x, e.y) < this.cell * 1.8);
        const step = (e.speed * this.cell * 1.16 * slowMult * (hasted ? 1.32 : 1) * dt) / this.cell;
        e.progress += step;
        while (e.progress >= 1 && e.pathIdx < path.length - 1) { e.progress -= 1; e.pathIdx += 1; }
        if (e.pathIdx >= path.length - 1) {
          if (!e.noBaseDmg) {
            this.hp = Math.max(0, this.hp - (e.isBoss ? 8 : 1));
            this.shake = 10; sfx.hurt(); ttAdapter.vibrate('heavy');
          }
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

    // 10 座高个性武器开火逻辑
    for (const tw of this.towers) {
      tw.recoil = Math.max(0, (tw.recoil || 0) - dt * 6);
      if (tw.frozen > 0) { tw.frozen -= dt; continue; }
      tw.cd -= dt;
      if (tw.cd > 0) continue;

      const pos = this.cellCenter(tw.col, tw.row);
      const st = this.getTowerStats(tw);
      const def = getTowerDef(tw.defId);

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
      for (let c = 0; c < casts; c++) this.fireTower(tw, pos, target, inRange, st);
    }

    // 弹道更新
    this.projectiles = this.projectiles.filter(pr => {
      if (pr.target && pr.target.hp > 0 && pr.def.kind !== 'mortar' && pr.def.kind !== 'meteor') {
        pr.tx = pr.target.x; pr.ty = pr.target.y;
      }
      const total = Math.max(10, pr.totalDist);
      const step = pr.speed * dt;
      pr.traveled += step;
      pr.prog = clamp(pr.traveled / total, 0, 1);

      if (pr.def.kind === 'meteor') {
        if (pr.prog >= 1) { this.onProjectileHit(pr); return false; }
        return true;
      }
      const ang = Math.atan2(pr.ty - pr.y, pr.tx - pr.x);
      if (dist(pr.x, pr.y, pr.tx, pr.ty) <= step + 8) { this.onProjectileHit(pr); return false; }
      pr.x += Math.cos(ang) * step; pr.y += Math.sin(ang) * step;
      return true;
    });

    this.beams = this.beams.filter(b => { b.life -= dt; return b.life > 0; });
    this.wavesFx = this.wavesFx.filter(w => { w.r += w.speed * dt; return w.r < w.maxR; });
    this.particles = this.particles.filter(p => { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.life > 0; });
    this.floaters = this.floaters.filter(f => { f.life -= dt; f.y -= 26 * dt; return f.life > 0; });

    if (this.inWave && this.spawnQueue.length === 0 && this.enemies.length === 0) this.onWaveComplete();
    this.syncHUDFast();
  }

  fireTower(tw, pos, target, inRange, st) {
    const def = getTowerDef(tw.defId);

    if (def.kind === 'blizzard') {
      // 360° 原地暴风雪脉冲环（直接破隐 + 范围冻结！）
      this.groundZones.push({ kind: 'blizzard', x: pos.x, y: pos.y, r: st.rangePx, life: 0.9, maxLife: 0.9, seed: Math.random() * 10 });
      this.wavesFx.push({ x: pos.x, y: pos.y, r: 10, maxR: st.rangePx, speed: 320, color: '#8ef5ff', width: 2.5 });
      for (const e of inRange) {
        this.dealDamage(e, st.atk, 'ice', true, tw);
        e.slowTimer = Math.max(e.slowTimer, 3.4);
        if (!e.isBoss && Math.random() < 0.35) e.freezeTimer = Math.max(e.freezeTimer, 1.4);
      }
      sfx.zap();
      return;
    }

    if (def.kind === 'icicle') {
      // 三连发扇形冰棱（最多同时锁定 3 个目标！）
      const targets = inRange.slice(0, 3);
      for (const t of targets) {
        this.projectiles.push({
          tw, def, st, target: t, x: pos.x, y: pos.y, tx: t.x, ty: t.y,
          totalDist: dist(pos.x, pos.y, t.x, t.y), traveled: 0, prog: 0, speed: 560, color: '#5ce6ff',
        });
      }
      return;
    }

    if (def.kind === 'hive') {
      // 同时发射 2 架追踪无人机！
      const targets = inRange.slice(0, 2);
      for (let i = 0; i < 2; i++) {
        const t = targets[i % targets.length];
        this.projectiles.push({
          tw, def, st, target: t, x: pos.x + (i === 0 ? -8 : 8), y: pos.y, tx: t.x, ty: t.y,
          totalDist: dist(pos.x, pos.y, t.x, t.y), traveled: 0, prog: 0, speed: 340, color: '#b4ff75',
        });
      }
      return;
    }

    if (def.kind === 'tesla') {
      const hitSet = new Set([target]);
      let cur = target;
      const chains = (def.chains || 4) + (st.syns.bolt >= 2 ? 1 : 0) + this.mods.extraChains;
      let lx = pos.x, ly = pos.y;
      for (let i = 0; i < chains && cur; i++) {
        this.beams.push({ kind: 'tesla', x1: lx, y1: ly, x2: cur.x, y2: cur.y, color: '#ffe055', life: 0.16, maxLife: 0.16 });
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
      const dmg = st.atk * (1 + tw.rampStacks * 0.25);
      this.beams.push({ kind: 'laser', x1: pos.x, y1: pos.y, x2: target.x, y2: target.y, stacks: tw.rampStacks, life: 0.14, maxLife: 0.14 });
      this.dealDamage(target, dmg, 'fire', true, tw);
      target.burnTimer = 2.8; target.burnDps = Math.max(target.burnDps, st.atk * 0.35);
      return;
    }

    if (def.kind === 'railgun') {
      this.beams.push({ kind: 'railgun', x1: pos.x, y1: pos.y, x2: target.x, y2: target.y, life: 0.22, maxLife: 0.22 });
      this.dealDamage(target, st.atk, 'bolt', true, tw);
      this.spawnParticles(target.x, target.y, '#5ce6ff', 10, 180);
      this.shake = Math.max(this.shake, 3.5);
      sfx.zap();
      return;
    }

    if (def.kind === 'raiden') {
      // SSR 雷神审判塔：召唤 5 道天雷矩阵无视护盾暴击斩杀！
      const targets = inRange.slice(0, 5);
      for (const t of targets) {
        this.beams.push({ kind: 'raiden', x1: t.x + rand(-22, 22), y1: 0, x2: t.x, y2: t.y, life: 0.24, maxLife: 0.24 });
        this.dealDamage(t, st.atk, 'bolt', true, tw);
        this.spawnParticles(t.x, t.y, '#e08aff', 8, 160);
      }
      this.shake = Math.max(this.shake, 5);
      sfx.zap();
      return;
    }

    if (def.kind === 'zero') {
      // SSR 绝对零度核：全范围冰封 + 10% 碎冰真伤！
      this.groundZones.push({ kind: 'blizzard', x: pos.x, y: pos.y, r: st.rangePx, life: 1.2, maxLife: 1.2, seed: Math.random() * 10 });
      this.wavesFx.push({ x: pos.x, y: pos.y, r: 10, maxR: st.rangePx, speed: 340, color: '#8ef5ff', width: 3.5 });
      for (const e of inRange) {
        this.dealDamage(e, st.atk + e.hp * 0.10, 'ice', true, tw);
        e.slowTimer = 4.0;
        if (!e.isBoss && !e.iceImmune) e.freezeTimer = Math.max(e.freezeTimer, 2.2);
      }
      sfx.react();
      return;
    }

    if (def.kind === 'dragon') {
      // SSR 灭世毒龙巢：翡翠毒龙吐息波！
      this.beams.push({ kind: 'dragon', x1: pos.x, y1: pos.y, x2: target.x, y2: target.y, life: 0.24, maxLife: 0.24 });
      this.groundZones.push({ kind: 'poison', x: target.x, y: target.y, r: def.splash * this.cell, life: 3.5, maxLife: 3.5, dps: st.atk * 0.4, seed: Math.random() * 10 });
      for (const e of this.enemies) {
        if (e.hp > 0 && dist(e.x, e.y, target.x, target.y) <= def.splash * this.cell) {
          e.armor = 0; e.poisonStacks += 5; e.poisonTimer = 5.0;
          this.dealDamage(e, st.atk, 'poison', true, tw);
        }
      }
      sfx.boom();
      return;
    }

    if (def.kind === 'solaris') {
      // SSR 烈日裁决塔：全图 3 道追踪太阳光矛 + 100% 禁疗！
      const targets = [...this.enemies].filter(e => e.hp > 0).sort((a, b) => b.hp - a.hp).slice(0, 3);
      for (const t of targets) {
        this.beams.push({ kind: 'solaris', x1: pos.x, y1: pos.y, x2: t.x, y2: t.y, life: 0.2, maxLife: 0.2 });
        this.dealDamage(t, st.atk, 'fire', true, tw);
        t.burnTimer = 4.0; t.burnDps = Math.max(t.burnDps, st.atk * 0.45);
      }
      sfx.zap();
      return;
    }

    if (def.kind === 'chrono') {
      this.projectiles.push({
        tw, def, st, target, x: pos.x, y: pos.y, tx: target.x, ty: target.y,
        totalDist: dist(pos.x, pos.y, target.x, target.y), traveled: 0, prog: 0, speed: 460, color: '#e08aff',
      });
      return;
    }

    if (def.kind === 'meteor') {
      // SSR 终焉星陨炮：天降巨型陨石！
      this.projectiles.push({
        tw, def, st, target, x: target.x, y: target.y, tx: target.x, ty: target.y,
        totalDist: 160, traveled: 0, prog: 0, speed: 340, color: '#ff6b42',
      });
      return;
    }

    this.projectiles.push({
      tw, def, st, target, x: pos.x, y: pos.y, tx: target.x, ty: target.y,
      totalDist: dist(pos.x, pos.y, target.x, target.y), traveled: 0, prog: 0,
      speed: def.kind === 'mortar' ? 320 : 480,
      color: SYNERGIES[def.synergy].color,
    });
  }

  onProjectileHit(pr) {
    const { tw, def, st, target, tx, ty } = pr;
    if (pr.isSpark) {
      if (target && target.hp > 0) this.dealDamage(target, st.atk, 'bolt', false, tw, false);
      return;
    }

    const hitList = def.splash
      ? this.enemies.filter(e => e.hp > 0 && dist(e.x, e.y, tx, ty) <= def.splash * this.cell)
      : (target && target.hp > 0 ? [target] : []);

    if (def.kind === 'zero') {
      // SSR 绝对零度核：全范围冰封 + 10% 碎冰真伤！
      this.groundZones.push({ kind: 'blizzard', x: pos.x, y: pos.y, r: st.rangePx, life: 1.2, maxLife: 1.2, seed: Math.random() * 10 });
      this.wavesFx.push({ x: pos.x, y: pos.y, r: 10, maxR: st.rangePx, speed: 340, color: '#8ef5ff', width: 3.5 });
      for (const e of inRange) {
        this.dealDamage(e, st.atk + e.hp * 0.10, 'ice', true, tw);
        e.slowTimer = 4.0;
        if (!e.isBoss && !e.iceImmune) e.freezeTimer = Math.max(e.freezeTimer, 2.2);
      }
      sfx.react();
      return;
    }

    if (def.kind === 'dragon') {
      // SSR 灭世毒龙巢：翡翠毒龙吐息波！
      this.beams.push({ kind: 'dragon', x1: pos.x, y1: pos.y, x2: target.x, y2: target.y, life: 0.24, maxLife: 0.24 });
      this.groundZones.push({ kind: 'poison', x: target.x, y: target.y, r: def.splash * this.cell, life: 3.5, maxLife: 3.5, dps: st.atk * 0.4, seed: Math.random() * 10 });
      for (const e of this.enemies) {
        if (e.hp > 0 && dist(e.x, e.y, target.x, target.y) <= def.splash * this.cell) {
          e.armor = 0; e.poisonStacks += 5; e.poisonTimer = 5.0;
          this.dealDamage(e, st.atk, 'poison', true, tw);
        }
      }
      sfx.boom();
      return;
    }

    if (def.kind === 'solaris') {
      // SSR 烈日裁决塔：全图 3 道追踪太阳光矛 + 100% 禁疗！
      const targets = [...this.enemies].filter(e => e.hp > 0).sort((a, b) => b.hp - a.hp).slice(0, 3);
      for (const t of targets) {
        this.beams.push({ kind: 'solaris', x1: pos.x, y1: pos.y, x2: t.x, y2: t.y, life: 0.2, maxLife: 0.2 });
        this.dealDamage(t, st.atk, 'fire', true, tw);
        t.burnTimer = 4.0; t.burnDps = Math.max(t.burnDps, st.atk * 0.45);
      }
      sfx.zap();
      return;
    }

    if (def.kind === 'chrono') {
      this.projectiles.push({
        tw, def, st, target, x: pos.x, y: pos.y, tx: target.x, ty: target.y,
        totalDist: dist(pos.x, pos.y, target.x, target.y), traveled: 0, prog: 0, speed: 460, color: '#e08aff',
      });
      return;
    }

    if (def.kind === 'meteor') {
      this.groundZones.push({ kind: 'lava', x: tx, y: ty, r: def.splash * this.cell, life: 3.0, maxLife: 3.0, dps: st.atk * 0.28, seed: Math.random() * 10 });
      this.wavesFx.push({ x: tx, y: ty, r: 10, maxR: def.splash * this.cell, speed: 300, color: '#ffd466', width: 4 });
      this.spawnParticles(tx, ty, '#ff6b42', 24, 220);
      this.shake = Math.max(this.shake, 8);
      sfx.boom();
    } else if (def.kind === 'mortar') {
      this.groundZones.push({ kind: 'lava', x: tx, y: ty, r: def.splash * this.cell, life: 1.4, maxLife: 1.4, dps: st.atk * 0.22, seed: Math.random() * 10 });
      this.wavesFx.push({ x: tx, y: ty, r: 6, maxR: def.splash * this.cell, speed: 240, color: '#ff6b42', width: 2.8 });
      this.spawnParticles(tx, ty, '#ff9642', 12, 160);
      sfx.boom();
    } else if (def.kind === 'venom') {
      this.groundZones.push({ kind: 'poison', x: tx, y: ty, r: def.splash * this.cell, life: 3.5, maxLife: 3.5, dps: st.atk * 0.45, seed: Math.random() * 10 });
    } else if (def.kind === 'hive') {
      this.wavesFx.push({ x: tx, y: ty, r: 6, maxR: def.splash * this.cell, speed: 250, color: '#b4ff75', width: 2.5 });
      this.spawnParticles(tx, ty, '#b4ff75', 10, 150);
      sfx.boom();
    } else if (def.kind === 'chrono') {
      this.wavesFx.push({ x: tx, y: ty, r: 8, maxR: def.splash * this.cell, speed: 280, color: '#e08aff', width: 3.2 });
      this.addFloater(tx, ty - 18, '🌀 时空回溯!', '#e08aff');
      for (const e of hitList) {
        e.vulnTimer = 4.0; e.vulnAmt = 0.45;
        const back = e.isBoss ? 0.35 : 1.2;
        e.progress -= back;
        while (e.progress < 0 && e.pathIdx > 0) { e.pathIdx -= 1; e.progress += 1; }
        e.progress = Math.max(0, e.progress);
      }
      sfx.react();
    } else if (def.kind === 'icicle') {
      this.spawnParticles(tx, ty, '#8ef5ff', 6, 120);
    }

    for (const e of hitList) {
      this.dealDamage(e, st.atk, def.synergy, true, tw);
      if (def.synergy === 'fire') {
        e.burnTimer = 3.2; e.burnDps = Math.max(e.burnDps, st.atk * 0.3);
        if (st.syns.fire >= 4 && Math.random() < 0.30) {
          this.wavesFx.push({ x: e.x, y: e.y, r: 8, maxR: 62, speed: 260, color: '#ff6b42', width: 3 });
          for (const o of this.enemies) if (dist(o.x, o.y, e.x, e.y) < 62) o.hp -= st.atk * 0.55;
        }
      } else if (def.kind === 'chrono') {
      this.wavesFx.push({ x: tx, y: ty, r: 8, maxR: def.splash * this.cell, speed: 280, color: '#e08aff', width: 3.2 });
      this.addFloater(tx, ty - 18, '🌀 时空回溯!', '#e08aff');
      for (const e of hitList) {
        e.vulnTimer = 4.0; e.vulnAmt = 0.45;
        const back = e.isBoss ? 0.35 : 1.2;
        e.progress -= back;
        while (e.progress < 0 && e.pathIdx > 0) { e.pathIdx -= 1; e.progress += 1; }
        e.progress = Math.max(0, e.progress);
      }
      sfx.react();
    } else if (def.kind === 'icicle') {
        e.slowTimer = Math.max(e.slowTimer, 3.0);
      } else if (def.synergy === 'poison') {
        e.poisonStacks += (tw.star >= 2 ? 2 : 1); e.poisonTimer = 4.5;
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

    this.addFloater(this.w / 2, this.h * 0.4, `过关! +${waveGold}🪙 (利息 +${interest})`, '#ffd466');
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
    this.saveMeta(); sfx.merge();

    $('modal-layer').classList.remove('hidden');
    $('modal-card').innerHTML = `
      <div class="m-kicker">VICTORY · 关卡突破</div>
      <div class="m-title">🎉 通关 ${this.map.name}</div>
      <div class="m-sub">击溃 ${this.map.bossName}！获得 <strong style="color:#e08aff">+${rewardDust} 星尘 ✨</strong> 与 Boss 钻石！</div>
      <div class="cta-row">
        <button class="cta-gold" id="btn-double-win">🎬 双倍星尘+💎25</button>
        <button class="cta-primary" id="btn-next-map">${this.map.id + 1 < MAPS.length ? '挑战下一关' : '再战本关'}</button>
      </div>`;
    $('btn-double-win').addEventListener('click', () => {
      ttAdapter.showRewardedAd(() => {
        this.meta.stardust += rewardDust;
        this.meta.diamonds += 25;
        this.saveMeta(); sfx.merge();
        $('btn-double-win').disabled = true;
        $('btn-double-win').textContent = '✅ 已双倍领取';
        this.syncUI();
      });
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
    this.saveMeta(); sfx.hurt();

    $('modal-layer').classList.remove('hidden');
    $('modal-card').innerHTML = `
      <div class="m-kicker">DEFEAT · 防线失守</div>
      <div class="m-title">止步第 ${this.wave} 波</div>
      <div class="m-sub">获得 <strong style="color:#e08aff">+${dust} 星尘 ✨</strong>（提示：多搭配冰火融化/火雷超载击退更易过关！）</div>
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
          this.addFloater(this.w / 2, this.h / 2, '✨ 激励复活成功!', '#ffd466');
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
      <div class="m-kicker">CAMPAIGN · 关卡选择</div>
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
      <div class="cta-row"><button class="cta-ghost" style="flex:1" id="btn-m-close">返回战场</button></div>`;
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
              <div><strong>${t.name} <span style="color:#ffd466">Lv.${lv}/${t.maxLv}</span></strong><small>${t.desc}</small></div>
              <button data-tal="${t.id}" ${maxed || this.meta.stardust < cost ? 'disabled' : ''}>${maxed ? '已满级' : `✨ ${cost}`}</button>
            </div>`;
          }).join('')}
        </div>
        <div class="cta-row"><button class="cta-ghost" style="flex:1" id="btn-t-close">返回战场</button></div>`;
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

  render() { renderArena(ctx, this); }

  syncHUDFast() {
    $('hud-hp').textContent = String(this.hp);
    $('hud-gold').textContent = String(this.gold);
    $('hud-diamonds').textContent = String(this.meta.diamonds);
    $('hud-interest').textContent = `+${Math.min(12, Math.floor(this.gold * this.mods.interestRate))}`;
    if (this.boss) $('boss-fill').style.width = `${clamp((this.boss.hp / this.boss.maxHp) * 100, 0, 100)}%`;
  }

  syncUI() {
    const en = isEN();
    document.title = en ? tx('title') : '元素海克斯防线 · v1.3 正式版';
    $('btn-lang').textContent = en ? '中' : 'EN';
    $('hud-map').textContent = en ? EN_MAPS[this.map.id].short : this.map.short;
    $('hud-wave-lbl').textContent = en ? 'W' : '波';
    $('hud-wave').textContent = `${this.wave}/${this.maxWaves}`;
    $('hud-stardust').textContent = String(this.meta.stardust);
    $('btn-codex').textContent = en ? tx('codex') : '📖图鉴';
    $('btn-gacha').textContent = en ? tx('gacha') : '🎰抽卡';
    $('place-hint').textContent = en ? tx('placeHint') : '点击发光奥术石台部署防御塔（或点已建塔查看/出售）';
    $('btn-reroll').innerHTML = `${en ? tx('reroll') : '🔄 D牌'} <span id="reroll-cost">${this.mods.rerollCost}🪙</span>`;
    $('btn-wave').textContent = this.inWave ? (en ? tx('inWave', this.wave) : `⚔ 第${this.wave}波`) : (en ? tx('startWave', this.wave) : `⚔ 开第${this.wave}波`);
    $('btn-wave').disabled = this.inWave;
    $('btn-ad-gold').disabled = this.adGoldUses <= 0;
    $('btn-ad-gold').textContent = this.adGoldUses > 0 ? `🎬+15🪙(${this.adGoldUses})` : (en ? tx('adGoldDone') : '军费已领');
    $('btn-ad-ssr').disabled = this.adSsrUsed;
    $('btn-ad-ssr').textContent = this.adSsrUsed ? (en ? tx('adSsrDone') : '已召唤SSR') : (en ? tx('adSsr') : '🎬试用SSR');
    $('place-hint').classList.toggle('hidden', this.selectedShopIdx === null);

    const syns = this.getSynergyCounts();
    $('syn-row').innerHTML = Object.values(SYNERGIES).map(s => {
      const c = syns[s.id];
      const cls = c >= 4 ? 't2' : (c >= 2 ? 't1' : '');
      const tip = en ? `${EN_SYNERGIES[s.id].t2} | ${EN_SYNERGIES[s.id].t4}` : `${s.t2} | ${s.t4}`;
      return `<div class="syn-tag ${cls}" title="${tip}">${s.icon}${c}/4</div>`;
    }).join('');

    $('hex-row').innerHTML = this.hexes.map(h =>
      `<div class="hex-dot ${h.tier}" title="${en ? EN_HEX[h.id].name : h.name}：${en ? EN_HEX[h.id].desc : h.desc}">${h.icon}</div>`
    ).join('');

    $('shop-grid').innerHTML = this.shop.map((slot, i) => {
      const def = getTowerDef(slot.defId);
      const syn = SYNERGIES[def.synergy];
      const canMerge = !slot.sold && this.towers.some(t => t.defId === def.id && t.star === 1);
      const tName = en ? (EN_TOWERS[def.id]?.name || def.name) : def.name;
      const tTag = en ? (EN_TOWERS[def.id]?.tag || def.counterTag) : def.counterTag;
      return `<div class="shop-card ${def.rarity === 'SSR' ? 'ssr' : ''} ${slot.sold ? 'sold' : ''} ${this.selectedShopIdx === i ? 'selected' : ''} ${canMerge ? 'can-merge' : ''}" data-s="${i}">
        ${def.rarity === 'SSR' ? '<span class="ssr-pill">SSR</span>' : ''}
        ${canMerge ? `<span class="merge-pill">${en ? tx('mergePill') : '合 ★2'}</span>` : ''}
        <div class="sc-icon">${def.icon}</div>
        <div class="sc-name">${tName}</div>
        <div class="sc-tag" style="color:${syn.color}">${tTag}</div>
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
          <strong>${def.icon} ${def.name} ${'★'.repeat(selTw.star)} ${st.cardRank > 0 ? `<span style="color:#ffd466">阶+${st.cardRank}</span>` : ''}</strong>
          <span>${def.counterTag} · 攻 ${st.atk} · 速 ${st.rate.toFixed(2)}/s · 伤 ${Math.round(selTw.totalDmg)}</span>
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
    $('btn-ad-gold').addEventListener('click', () => {
      if (this.adGoldUses <= 0) return;
      ttAdapter.showRewardedAd(() => {
        this.adGoldUses -= 1;
        this.gold += 15;
        sfx.coin();
        this.addFloater(this.w / 2, this.h * 0.45, '🎬 紧急军费 +15🪙!', '#ffd466');
        this.syncUI();
      });
    });
    $('btn-ad-ssr').addEventListener('click', () => {
      if (this.adSsrUsed) return;
      // 找一个空高台格子免费召唤随机 ★★ SSR 传说塔！
      const empties = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (!this.pathSet.has(`${c},${r}`) && !this.towers.some(t => t.col === c && t.row === r)) empties.push({ c, r });
        }
      }
      if (empties.length === 0) { this.addFloater(this.w / 2, this.h / 2, '高台已满，先腾出 1 格！', '#ff4d6d'); return; }
      ttAdapter.showRewardedAd(() => {
        this.adSsrUsed = true;
        const ssrs = TOWERS.filter(t => t.rarity === 'SSR');
        const pick = ssrs[Math.floor(Math.random() * ssrs.length)];
        const spot = empties[Math.floor(empties.length / 2)];
        this.towers.push({
          uid: `tw_${uidSeq++}`, defId: pick.id, col: spot.c, row: spot.r, star: 2,
          cd: 0.1, frozen: 0, angle: 0, recoil: 0, rampTarget: null, rampStacks: 0, totalDmg: 0,
        });
        const pos = this.cellCenter(spot.c, spot.r);
        this.spawnParticles(pos.x, pos.y, '#ffd466', 36, 240);
        this.addFloater(pos.x, pos.y - 24, `✨ 召唤 ★★ ${pick.name}!`, '#ffd466');
        sfx.merge(); this.syncUI();
      });
    });
    $('btn-wave').addEventListener('click', () => this.startWave());
    $('btn-menu').addEventListener('click', () => this.openMapModal());
    $('btn-talents').addEventListener('click', () => this.openTalentModal());
    $('btn-codex').addEventListener('click', () => { sfx.click(); this.openCodexModal('weapons'); });
    $('btn-gacha').addEventListener('click', () => { sfx.click(); this.openGachaModal(); });
    $('btn-gacha-top').addEventListener('click', () => { sfx.click(); this.openGachaModal(); });

    $('btn-lang').addEventListener('click', () => {
      toggleLang();
      sfx.click();
      this.syncUI();
    });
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

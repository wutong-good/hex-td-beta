// 《海克斯防线》v2 完整数值库：3大关卡、8种克制专精塔、7类特性怪物、4大羁绊、16海克斯、局外天赋

export const COLS = 7;
export const ROWS = 9;

export const MAPS = [
  {
    id: 0,
    name: '第1关 · 灰烬峡谷',
    short: '第1关',
    difficulty: 1.0,
    bossName: '熔岩巨像',
    bossKind: 'boss_lava',
    bossSkill: 'shield',
    bossDesc: '周期开启厚重熔岩护盾（雷霆/轨道炮破盾专精克制）',
    path: [
      [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1],
      [5, 2], [5, 3],
      [4, 3], [3, 3], [2, 3], [1, 3],
      [1, 4], [1, 5],
      [2, 5], [3, 5], [4, 5], [5, 5],
      [5, 6], [5, 7],
      [4, 7], [3, 7], [2, 7], [1, 7], [0, 7]
    ],
  },
  {
    id: 1,
    name: '第2关 · 凛冬要塞',
    short: '第2关',
    difficulty: 1.48,
    bossName: '霜影领主',
    bossKind: 'boss_frost',
    bossSkill: 'freeze_tower',
    bossDesc: '周期冰封最高输出塔 3 秒并加速冲锋',
    path: [
      [3, 0], [3, 1], [2, 1], [1, 1], [1, 2], [1, 3],
      [2, 3], [3, 3], [4, 3], [5, 3],
      [5, 4], [5, 5], [4, 5], [3, 5], [2, 5], [1, 5],
      [1, 6], [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [5, 8]
    ],
  },
  {
    id: 2,
    name: '第3关 · 虚空回廊',
    short: '第3关',
    difficulty: 2.05,
    bossName: '虚空吞噬者',
    bossKind: 'boss_void',
    bossSkill: 'split_heal',
    bossDesc: '高速回血，半血裂变虚空子体群（需烈焰禁疗+范围清场）',
    path: [
      [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0],
      [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [6, 6], [6, 7],
      [5, 7], [4, 7], [3, 7], [2, 7], [1, 7], [0, 7],
      [0, 6], [0, 5], [0, 4], [0, 3], [0, 2],
      [1, 2], [2, 2], [3, 2], [4, 2],
      [4, 3], [4, 4], [4, 5], [3, 5], [2, 5], [2, 4]
    ],
  },
];

export const SYNERGIES = {
  fire: {
    id: 'fire', name: '烈焰', icon: '🔥', color: '#ff6b4a',
    t2: '2烈焰：火伤 +25%，附带灼烧与 75% 禁疗',
    t4: '4烈焰：攻击 30% 引发全范围熔岩震爆',
  },
  ice: {
    id: 'ice', name: '寒冰', icon: '❄️', color: '#4cd8ff',
    t2: '2寒冰：减速提升至 48%，揭露隐身怪',
    t4: '4寒冰：命中冻结目标追加 6% 最大生命真伤',
  },
  bolt: {
    id: 'bolt', name: '雷霆', icon: '⚡', color: '#ffd84d',
    t2: '2雷霆：攻速 +28%，破盾伤害 ×3',
    t4: '4雷霆：每次暴击劈下 185% 伤害天雷',
  },
  poison: {
    id: 'poison', name: '剧毒', icon: '☠️', color: '#4be895',
    t2: '2剧毒：毒层无限叠加，专破重甲 -40%',
    t4: '4剧毒：敌人阵亡把全部毒层传染周围',
  },
};

// 8 种防御塔（每座均有专属克制标签 + 专属武器攻击特效！）
export const TOWERS = [
  {
    id: 'mortar', name: '熔岩迫击炮', icon: '☄️', cost: 3, synergy: 'fire',
    counterTag: 'AOE清裂变',
    atk: 32, rate: 0.72, range: 2.35, splash: 1.1, kind: 'mortar',
    desc: '抛物线火球大范围爆裂，克制裂变史莱姆与禁疗',
  },
  {
    id: 'laser', name: '炎阳激光塔', icon: '🔥', cost: 4, synergy: 'fire',
    counterTag: '禁疗融Boss',
    atk: 26, rate: 1.65, range: 2.45, kind: 'laser',
    desc: '持续升温白炽光束，克制再生回血怪与大 Boss',
  },
  {
    id: 'icicle', name: '极寒冰棱塔', icon: '❄️', cost: 3, synergy: 'ice',
    counterTag: '克极速怪',
    atk: 22, rate: 1.25, range: 2.35, kind: 'icicle',
    desc: '尖锐冰晶箭矢强力减速，专克高速掠影飞虫',
  },
  {
    id: 'blizzard', name: '暴风雪核心', icon: '🌨️', cost: 4, synergy: 'ice',
    counterTag: '反隐+冻结',
    atk: 21, rate: 0.68, range: 2.2, splash: 1.35, kind: 'blizzard',
    desc: '旋转冰晶风暴反隐破潜行并周期性冰冻全场',
  },
  {
    id: 'tesla', name: '特斯拉电弧', icon: '⚡', cost: 3, synergy: 'bolt',
    counterTag: '群破盾/电链',
    atk: 24, rate: 1.15, range: 2.3, chains: 3, kind: 'tesla',
    desc: '高压锯齿闪电链，对护盾 2.5 倍伤害',
  },
  {
    id: 'railgun', name: '磁暴轨道炮', icon: '🎯', cost: 5, synergy: 'bolt',
    counterTag: '专破重盾',
    atk: 80, rate: 0.56, range: 3.65, crit: 0.35, kind: 'railgun',
    desc: '贯穿磁环狙击炮，3.5 倍破盾并震晕破盾目标',
  },
  {
    id: 'venom', name: '蚀骨毒液塔', icon: '☠️', cost: 3, synergy: 'poison',
    counterTag: '专破重甲',
    atk: 19, rate: 1.25, range: 2.3, kind: 'venom',
    desc: '酸液毒雾无视护甲，专克黑曜石高甲肉盾',
  },
  {
    id: 'hive', name: '剧毒蜂巢厂', icon: '🛸', cost: 5, synergy: 'poison',
    counterTag: '追踪补漏',
    atk: 48, rate: 0.68, range: 3.2, splash: 0.9, kind: 'hive',
    desc: '发射追踪自爆无人机，专抓漏网残血与高速怪',
  },
];

export function getTowerDef(id) {
  return TOWERS.find(t => t.id === id);
}

// 7 类极具辨识度的特性怪物模板
export const MONSTER_ARCHETYPES = {
  grunt: {
    kind: 'grunt', name: '虚空爬虫', hp: 72, shield: 0, armor: 0.05, speed: 1.0, reward: 2, r: 11, color: '#ff5577',
  },
  sprinter: {
    kind: 'sprinter', name: '疾风掠影虫', hp: 44, shield: 0, armor: 0, speed: 1.72, reward: 2, r: 9.5, color: '#5be9ff',
  },
  shielder: {
    kind: 'shielder', name: '重装盾卫', hp: 96, shield: 115, armor: 0.15, speed: 0.78, reward: 3, r: 13.5, color: '#4c9aff',
  },
  golem: {
    kind: 'golem', name: '黑曜石巨像', hp: 185, shield: 0, armor: 0.52, speed: 0.62, reward: 4, r: 15, color: '#9c786c',
  },
  splitter: {
    kind: 'splitter', name: '裂变母体', hp: 112, shield: 0, armor: 0.05, speed: 0.86, reward: 3, r: 14, color: '#a8ff4d', splitCount: 3,
  },
  mini_slime: {
    kind: 'mini_slime', name: '裂变子体', hp: 30, shield: 0, armor: 0, speed: 1.48, reward: 1, r: 7.5, color: '#c4ff70',
  },
  stealth: {
    kind: 'stealth', name: '虚空隐刃', hp: 78, shield: 0, armor: 0.08, speed: 1.32, reward: 3, r: 11, color: '#b47aff', stealthed: true,
  },
  healer: {
    kind: 'healer', name: '再生魔偶', hp: 135, shield: 0, armor: 0.12, speed: 0.85, reward: 3, r: 13, color: '#39e892', regenRate: 0.055,
  },
};

// 16 个云顶式海克斯强化（银 / 金 / 棱彩）
export const HEX_AUGMENTS = [
  {
    id: 'silver_interest', tier: 'silver', icon: '💰', name: '利滚利',
    desc: '每波结束额外获得当前金币 20% 的利息（上限 +12 币），立刻送 6 币。',
    apply(g) { g.mods.interestRate += 0.20; g.gold += 6; }
  },
  {
    id: 'silver_clear_mind', tier: 'silver', icon: '🧠', name: '精准投资',
    desc: '商店 D 牌费用永久降为 1 金币，并立刻获得 8 金币。',
    apply(g) { g.mods.rerollCost = 1; g.gold += 8; }
  },
  {
    id: 'silver_melt', tier: 'silver', icon: '💥', name: '霜火共鸣',
    desc: '【元素反应增强】冰+火触发的融化爆裂伤害提升至 240%！',
    apply(g) { g.mods.meltMult = 2.4; }
  },
  {
    id: 'silver_superconduct', tier: 'silver', icon: '🧲', name: '高压超导',
    desc: '【元素反应增强】冰+雷触发的超导使目标受到 +55% 全伤害并碎盾！',
    apply(g) { g.mods.superconductVuln = 0.55; }
  },
  {
    id: 'silver_fortress', tier: 'silver', icon: '🏰', name: '钢铁堡垒',
    desc: '基地立刻回复 10 点生命，且全场防御塔攻速 +18%。',
    apply(g) { g.hp += 10; g.mods.globalRate += 0.18; }
  },
  {
    id: 'silver_scavenger', tier: 'silver', icon: '🧲', name: '战地拾荒',
    desc: '每击杀 8 个敌人额外获得 +2 金币，滚雪球发育。',
    apply(g) { g.mods.killGoldStep = 8; }
  },
  {
    id: 'gold_ticket', tier: 'gold', icon: '🎫', name: '黄金门票',
    desc: '每次刷新商店有 50% 概率免费！追 3 星主 C 神技。',
    apply(g) { g.mods.freeRerollChance += 0.50; }
  },
  {
    id: 'gold_bolt_king', tier: 'gold', icon: '⚡', name: '雷电法王',
    desc: '所有雷霆塔连锁次数 +3，且闪电有 25% 概率麻痹敌人 0.8 秒。',
    apply(g) { g.mods.extraChains += 3; g.mods.boltStun = true; }
  },
  {
    id: 'gold_reaper', tier: 'gold', icon: '💀', name: '死神收割',
    desc: '剧毒伤害可以暴击！且所有攻击直接斩杀生命低于 16% 的非 Boss 敌人。',
    apply(g) { g.mods.executePct = Math.max(g.mods.executePct, 0.16); g.mods.poisonCrit = true; }
  },
  {
    id: 'gold_built_diff', tier: 'gold', icon: '🌟', name: '孤胆英雄',
    desc: '场上某种防御塔如果恰好只有 1 座，它获得 +65% 攻击与 +35% 攻速！',
    apply(g) { g.mods.soloCarry = true; }
  },
  {
    id: 'gold_pyro_detonate', tier: 'gold', icon: '🌋', name: '烈焰焚毒',
    desc: '火+毒反应引爆所有毒层时造成 2.2 倍真实爆炸伤害，并立刻送 12 币。',
    apply(g) { g.mods.toxBlastMult = 2.2; g.gold += 12; }
  },
  {
    id: 'gold_blood_pact', tier: 'gold', icon: '🩸', name: '血之契约',
    desc: '扣除 6 点基地生命，立刻获得 26 金币且全塔攻击力 +30%！',
    apply(g) { g.hp = Math.max(1, g.hp - 6); g.gold += 26; g.mods.globalAtk += 0.30; }
  },
  {
    id: 'pris_double_cast', tier: 'prismatic', icon: '🌈', name: '双重施法·终极',
    desc: '【棱彩】全场所有防御塔每次攻击有 55% 概率立刻发射双倍弹幕！',
    apply(g) { g.mods.doubleCastChance += 0.55; }
  },
  {
    id: 'pris_star_lord', tier: 'prismatic', icon: '👑', name: '三星之王',
    desc: '【棱彩】所有 ★2 塔伤害 +40%，所有 ★3 塔伤害 +110% 且暴击率 +40%！',
    apply(g) { g.mods.starLord = true; }
  },
  {
    id: 'pris_tri_force', tier: 'prismatic', icon: '💎', name: '元素大一统',
    desc: '【棱彩】所有 4 大羁绊计数永久 +1！立刻送 18 金币，轻松开出多 4 羁绊！',
    apply(g) { g.mods.allSynPlus += 1; g.gold += 18; }
  },
  {
    id: 'pris_overclock', tier: 'prismatic', icon: '🚀', name: '邻格超频矩阵',
    desc: '【棱彩】每座塔上下左右每相邻 1 座其他塔，攻速 +22%、攻击 +18%！',
    apply(g) { g.mods.adjOverclock = true; }
  },
];

export const META_TALENTS = [
  { id: 'start_gold', name: '初始军费', maxLv: 5, baseCost: 15, desc: '每级开局额外 +4 金币' },
  { id: 'global_atk', name: '武器精研', maxLv: 5, baseCost: 20, desc: '每级全防御塔攻击力 +8%' },
  { id: 'base_hp',    name: '城墙加固', maxLv: 5, baseCost: 15, desc: '每级基地初始生命 +4' },
  { id: 'hex_reroll', name: '命运骰子', maxLv: 3, baseCost: 25, desc: '每级每轮海克斯多 +1 次免费重随' },
];

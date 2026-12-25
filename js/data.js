// 《元素海克斯防线 v1.2 正式上线版》：6大关卡、14把个性武器(含6把SSR限定)、16类特性怪物、6大原神元素反应、16海克斯

export const COLS = 7;
export const ROWS = 9;

// 6 大主题关卡（各自独立路径、地貌主题色、专属机制大 Boss）
export const MAPS = [
  {
    id: 0, name: '第1关 · 星辉峡谷', short: '第1关', difficulty: 1.18, theme: 'arcane',
    bossName: '熔岩巨像', bossKind: 'boss_lava', bossSkill: 'shield', diamondDrop: 55,
    bossDesc: '周期开启厚重熔岩护盾（克星：磁暴轨道炮 / 冰雷超导）',
    path: [
      [0,1],[1,1],[2,1],[3,1],[4,1],[5,1],[5,2],[5,3],[4,3],[3,3],[2,3],[1,3],
      [1,4],[1,5],[2,5],[3,5],[4,5],[5,5],[5,6],[5,7],[4,7],[3,7],[2,7],[1,7],[0,7]
    ],
  },
  {
    id: 1, name: '第2关 · 永冻圣殿', short: '第2关', difficulty: 1.65, theme: 'frost',
    bossName: '霜影领主', bossKind: 'boss_frost', bossSkill: 'freeze_tower', diamondDrop: 70,
    bossDesc: '周期冰封最高输出塔 3 秒并短程加速（克星：超载击退 / 多核）',
    path: [
      [3,0],[3,1],[2,1],[1,1],[1,2],[1,3],[2,3],[3,3],[4,3],[5,3],
      [5,4],[5,5],[4,5],[3,5],[2,5],[1,5],[1,6],[1,7],[2,7],[3,7],[4,7],[5,7],[5,8]
    ],
  },
  {
    id: 2, name: '第3关 · 虚空回廊', short: '第3关', difficulty: 2.25, theme: 'void',
    bossName: '虚空吞噬者', bossKind: 'boss_void', bossSkill: 'split_heal', diamondDrop: 85,
    bossDesc: '高速回血，半血裂变分身潮（克星：烈焰禁疗 + 燃烧剧爆）',
    path: [
      [0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[6,1],[6,2],[6,3],[6,4],[6,5],[6,6],[6,7],
      [5,7],[4,7],[3,7],[2,7],[1,7],[0,7],[0,6],[0,5],[0,4],[0,3],[0,2],
      [1,2],[2,2],[3,2],[4,2],[4,3],[4,4],[4,5],[3,5],[2,5],[2,4]
    ],
  },
  {
    id: 3, name: '第4关 · 雷鸣裂谷', short: '第4关', difficulty: 2.95, theme: 'storm',
    bossName: '雷霆泰坦', bossKind: 'boss_storm', bossSkill: 'emp_dash', diamondDrop: 105,
    bossDesc: '周期麻痹 2 座防御塔并高速雷闪冲锋（克星：量子时空回溯 / 冰冻）',
    path: [
      [6,0],[5,0],[4,0],[3,0],[2,0],[1,0],[1,1],[1,2],[2,2],[3,2],[4,2],[5,2],
      [5,3],[5,4],[4,4],[3,4],[2,4],[1,4],[1,5],[1,6],[2,6],[3,6],[4,6],[5,6],[5,7],[5,8],[4,8],[3,8]
    ],
  },
  {
    id: 4, name: '第5关 · 瘟疫沼泽', short: '第5关', difficulty: 3.75, theme: 'swamp',
    bossName: '瘟疫母皇', bossKind: 'boss_swamp', bossSkill: 'brood_regen', diamondDrop: 125,
    bossDesc: '每 5 秒孵化裂变史莱姆 + 强力回血（克星：烈日裁决禁疗 + 星陨清场）',
    path: [
      [0,0],[0,1],[0,2],[1,2],[2,2],[2,1],[2,0],[3,0],[4,0],[4,1],[4,2],[4,3],[4,4],
      [3,4],[2,4],[1,4],[1,5],[1,6],[2,6],[3,6],[4,6],[5,6],[5,7],[5,8],[4,8],[3,8],[2,8],[1,8]
    ],
  },
  {
    id: 5, name: '第6关 · 终焉王座', short: '第6关', difficulty: 4.8, theme: 'throne',
    bossName: '混沌创世神', bossKind: 'boss_chaos', bossSkill: 'omni_boss', diamondDrop: 180,
    bossDesc: '终极全能 Boss：轮流释放护盾、冰封、回血与裂变潮！检验 SSR 满配上限',
    path: [
      [3,0],[3,1],[2,1],[1,1],[0,1],[0,2],[0,3],[1,3],[2,3],[3,3],[4,3],[5,3],[6,3],
      [6,4],[6,5],[5,5],[4,5],[3,5],[2,5],[1,5],[0,5],[0,6],[0,7],[1,7],[2,7],[3,7],[4,7],[5,7],[5,8]
    ],
  },
];

export const SYNERGIES = {
  fire:   { id: 'fire',   name: '烈焰', icon: '🔥', color: '#ff6b42', t2: '2烈焰：火伤 +25%，附带灼烧与 75% 禁疗', t4: '4烈焰：攻击 30% 引发全范围熔岩震爆' },
  ice:    { id: 'ice',    name: '寒冰', icon: '❄️', color: '#5ce6ff', t2: '2寒冰：减速提升至 48%，攻击破隐现形', t4: '4寒冰：命中冻结目标追加 6% 最大生命真伤' },
  bolt:   { id: 'bolt',   name: '雷霆', icon: '⚡', color: '#ffe055', t2: '2雷霆：攻速 +28%，破盾伤害 ×3', t4: '4雷霆：每次暴击劈下 185% 伤害天雷' },
  poison: { id: 'poison', name: '剧毒', icon: '☠️', color: '#52f09a', t2: '2剧毒：毒层无限叠加，无视重甲 -45%', t4: '4剧毒：敌人阵亡把全部毒层传染周围' },
};

export const REACTIONS = [
  { id: 'melt',         pair: '❄️冰 + 🔥火', name: '融化爆裂', color: '#ff9642', desc: '触发 2.2 倍超高爆发火伤，专秒大 Boss 与肉盾！' },
  { id: 'superconduct', pair: '❄️冰 + ⚡雷', name: '超导破甲', color: '#5ce6ff', desc: '直接震碎护盾 + 护甲归零 5 秒 + 全伤害易伤 +40%！' },
  { id: 'overload',     pair: '🔥火 + ⚡雷', name: '超载击退', color: '#ff52a8', desc: '剧烈紫红大爆炸！把范围内敌人沿路径倒推击退并眩晕！' },
  { id: 'bloom_burn',   pair: '🔥火 + ☠️毒', name: '烈焰焚毒', color: '#52f09a', desc: '瞬间引爆全部毒层造成真实核爆，并留下持续燃烧火海！' },
  { id: 'frost_venom',  pair: '❄️冰 + ☠️毒', name: '霜毒结晶', color: '#8ef5ff', desc: '绝对冰封 1.8 秒，并使目标身上的剧毒层数直接翻倍！' },
  { id: 'aggravate',    pair: '⚡雷 + ☠️毒', name: '激化蔓生', color: '#d5ff55', desc: '炸出 3 道自动追踪的毒电弹，连锁弹射周围敌人！' },
];

// 14 把高个性武器（8 常规 + 6 把全元素抽卡限定 SSR！）
export const TOWERS = [
  { id: 'mortar', name: '熔岩迫击炮', icon: '☄️', rarity: 'R', cost: 3, synergy: 'fire', counterTag: '高抛大AOE', atk: 34, rate: 0.68, range: 2.4, splash: 1.15, kind: 'mortar', desc: '高抛物线重火球落地炸裂并留焦灼火海，清裂变史莱姆神器。' },
  { id: 'laser', name: '炎阳激光塔', icon: '🔥', rarity: 'SR', cost: 4, synergy: 'fire', counterTag: '升温融Boss', atk: 26, rate: 1.7, range: 2.45, kind: 'laser', desc: '持续锁定目标不断升温变粗，附带 75% 禁疗，专融魔免灵与 Boss。' },
  { id: 'icicle', name: '三叉冰棱塔', icon: '❄️', rarity: 'R', cost: 3, synergy: 'ice', counterTag: '三连扇形减速', atk: 18, rate: 1.2, range: 2.35, kind: 'icicle', desc: '每次齐射 3 枚扇形尖锐冰棱，大面积挂冰减速，专克极速飞虫。' },
  { id: 'blizzard', name: '暴风雪圣坛', icon: '🌨️', rarity: 'SR', cost: 4, synergy: 'ice', counterTag: '360°环冻反隐', atk: 24, rate: 0.65, range: 2.15, splash: 2.15, kind: 'blizzard', desc: '无需弹道！以自身为中心释放 360° 极寒暴雪环，瞬间破隐+群冻。' },
  { id: 'tesla', name: '特斯拉电弧', icon: '⚡', rarity: 'R', cost: 3, synergy: 'bolt', counterTag: '高压连锁电', atk: 24, rate: 1.15, range: 2.3, chains: 4, kind: 'tesla', desc: '瞬间弹射 4 个目标的锯齿高压电弧，挂雷最快，触发超载/超导核心。' },
  { id: 'railgun', name: '磁暴轨道炮', icon: '🎯', rarity: 'SR', cost: 5, synergy: 'bolt', counterTag: '3.5×专破重盾', atk: 86, rate: 0.54, range: 3.8, crit: 0.35, kind: 'railgun', desc: '全图超远穿盾磁轨狙击，优先锁盾怪，3.5 倍破盾并震晕 1.3 秒。' },
  { id: 'venom', name: '蚀骨毒沼塔', icon: '☠️', rarity: 'R', cost: 3, synergy: 'poison', counterTag: '持久毒沼破甲', atk: 17, rate: 1.05, range: 2.3, splash: 0.85, kind: 'venom', desc: '在路径铺设持续 3.5 秒的冒泡强酸毒沼，踩上去持续叠毒无视重甲。' },
  { id: 'hive', name: '双翼蜂巢厂', icon: '🛸', rarity: 'SR', cost: 5, synergy: 'poison', counterTag: '双无人机追踪', atk: 34, rate: 0.72, range: 3.3, splash: 0.85, kind: 'hive', desc: '每次同时放飞 2 架追踪自爆毒蜂无人机，专抓漏网高速残血与宝藏哥布林。' },
  // ===== 6 把 Boss 掉钻抽卡限定 SSR 传说神卡 =====
  { id: 'meteor_ssr', name: '终焉星陨炮', icon: '🌌', rarity: 'SSR', gachaOnly: true, cost: 6, synergy: 'fire', counterTag: 'SSR·天降陨石', atk: 145, rate: 0.45, range: 3.7, splash: 1.6, kind: 'meteor', desc: '【SSR烈焰】从天外召唤巨型燃烧陨石砸裂路径，全屏震动+持续焦土火海！' },
  { id: 'raiden_ssr', name: '雷神审判塔', icon: '👑', rarity: 'SSR', gachaOnly: true, cost: 6, synergy: 'bolt', counterTag: 'SSR·五雷天罚', atk: 76, rate: 0.8, range: 3.4, crit: 0.45, kind: 'raiden', desc: '【SSR雷霆】同时召唤 5 道紫金天雷矩阵轰击目标，无视护盾暴击斩杀！' },
  { id: 'zero_ssr', name: '绝对零度核', icon: '🧊', rarity: 'SSR', gachaOnly: true, cost: 6, synergy: 'ice', counterTag: 'SSR·绝对冰封', atk: 58, rate: 0.52, range: 2.8, splash: 2.8, kind: 'zero', desc: '【SSR寒冰】释放超大范围绝对零度领域，冰封敌人 2.2 秒并附带 10% 碎冰真伤！' },
  { id: 'dragon_ssr', name: '灭世毒龙巢', icon: '🐉', rarity: 'SSR', gachaOnly: true, cost: 6, synergy: 'poison', counterTag: 'SSR·毒龙吐息', atk: 88, rate: 0.62, range: 3.4, splash: 1.35, kind: 'dragon', desc: '【SSR剧毒】喷射穿透翡翠毒龙吐息，范围瞬叠 5 层剧毒并直接清零重甲！' },
  { id: 'solaris_ssr', name: '烈日裁决塔', icon: '☀️', rarity: 'SSR', gachaOnly: true, cost: 6, synergy: 'fire', counterTag: 'SSR·全图三光矛', atk: 64, rate: 0.92, range: 8.5, crit: 0.3, kind: 'solaris', desc: '【SSR烈焰】全图无限射程！同时发射 3 道追踪太阳光矛炙烤高血目标并 100% 禁疗！' },
  { id: 'chrono_ssr', name: '量子时空炮', icon: '🌀', rarity: 'SSR', gachaOnly: true, cost: 6, synergy: 'bolt', counterTag: 'SSR·时空回溯', atk: 68, rate: 0.58, range: 3.3, splash: 1.45, kind: 'chrono', desc: '【SSR雷霆】发射时空塌缩奇点，将范围内怪物强行拉回路径后方 1.2 格并挂超导易伤！' },
];

export function getTowerDef(id) {
  return TOWERS.find(t => t.id === id);
}

// 16 种差异化特性怪物（翻倍扩充！）
export const MONSTER_ARCHETYPES = {
  grunt:      { kind: 'grunt',      icon: '👾', name: '虚空爬虫',   hp: 78,  shield: 0,   armor: 0.05, speed: 1.02, reward: 2, r: 11,   color: '#ff5c8a', trait: '成群推进的常规先锋怪', weak: '任意范围塔 / 连锁闪电' },
  sprinter:   { kind: 'sprinter',   icon: '🦋', name: '疾风掠影虫', hp: 48,  shield: 0,   armor: 0,    speed: 1.78, reward: 2, r: 9.5,  color: '#5be9ff', trait: '极速低血，极易冲破防线', weak: '三叉冰棱塔减速 / 超载击退' },
  shielder:   { kind: 'shielder',   icon: '🛡️', name: '重装盾卫',   hp: 105, shield: 155, armor: 0.15, speed: 0.78, reward: 3, r: 13.5, color: '#54a0ff', trait: '正面厚重能量护盾吸收伤害', weak: '磁暴轨道炮 3.5×破盾 / 冰雷超导' },
  golem:      { kind: 'golem',      icon: '🪨', name: '黑曜石巨像', hp: 215, shield: 0,   armor: 0.55, speed: 0.62, reward: 4, r: 15,   color: '#b8866b', trait: '55% 高额重甲超级肉盾', weak: '蚀骨毒沼塔无视重甲 / 灭世毒龙' },
  splitter:   { kind: 'splitter',   icon: '🦠', name: '裂变母体',   hp: 124, shield: 0,   armor: 0.05, speed: 0.88, reward: 3, r: 14,   color: '#a8ff4d', splitCount: 3, trait: '死亡瞬间裂变出 3 只高速小史莱姆', weak: '熔岩迫击炮 / 暴风雪圣坛 AOE' },
  mini_slime: { kind: 'mini_slime', icon: '🟢', name: '裂变子体',   hp: 34,  shield: 0,   armor: 0,    speed: 1.54, reward: 1, r: 7.5,  color: '#c4ff70', trait: '由裂变母体分裂出的高速小怪', weak: '范围溅射 / 双翼蜂巢追踪' },
  stealth:    { kind: 'stealth',    icon: '👻', name: '虚空隐刃',   hp: 88,  shield: 0,   armor: 0.08, speed: 1.36, reward: 3, r: 11.5, color: '#c97dff', stealthed: true, trait: '半透明潜行，常规攻击减伤 50%', weak: '暴风雪圣坛 / 冰或毒塔直接破隐' },
  healer:     { kind: 'healer',     icon: '💚', name: '再生魔偶',   hp: 155, shield: 0,   armor: 0.12, speed: 0.86, reward: 3, r: 13,   color: '#39e892', regenRate: 0.06, trait: '每秒回复 6% 最大生命值', weak: '烈焰塔灼烧 75% 禁疗 / 烈日裁决' },
  // ===== 新增 8 种高策略新怪物 =====
  arcane_orb: { kind: 'arcane_orb', icon: '🔮', name: '奥术魔免灵', hp: 140, shield: 90,  armor: 0.1,  speed: 0.94, reward: 4, r: 12.5, color: '#a57cff', dmgCapRatio: 0.24, trait: '单次受击最多损失 24% 生命（免疫一击秒杀！）', weak: '炎阳激光 / 三叉冰棱高频连射' },
  bomber:     { kind: 'bomber',     icon: '💣', name: '自爆炎魔',   hp: 82,  shield: 0,   armor: 0.05, speed: 1.32, reward: 3, r: 12,   color: '#ff4838', deathStunTower: true, trait: '死亡自爆！震晕最近 1 座防御塔 1.8 秒', weak: '磁暴轨道炮远程点杀 / 超载击退' },
  drummer:    { kind: 'drummer',    icon: '📯', name: '战鼓督军',   hp: 145, shield: 0,   armor: 0.15, speed: 0.92, reward: 4, r: 13.5, color: '#ffae42', auraHaste: true, trait: '光环使周围友军移速 +32% 并微量回血', weak: '优先高爆发狙击秒杀' },
  frost_beast:{ kind: 'frost_beast',icon: '🐻', name: '冰霜抗性兽', hp: 195, shield: 0,   armor: 0.2,  speed: 0.82, reward: 4, r: 14.5, color: '#7be8ff', iceImmune: true, fireWeak: 1.8, trait: '免疫冰冻且减速减半，但怕火（受火伤 ×1.8）', weak: '熔岩迫击炮 / 炎阳激光 / 终焉星陨' },
  rod_beetle: { kind: 'rod_beetle', icon: '🪲', name: '避雷针甲虫', hp: 165, shield: 80,  armor: 0.2,  speed: 0.88, reward: 4, r: 13,   color: '#d4b44a', boltResist: 0.45, trait: '金属尖甲减免 55% 雷霆伤害', weak: '蚀骨毒沼 / 烈焰爆发' },
  blink_bat:  { kind: 'blink_bat',  icon: '🦇', name: '深渊闪烁蝠', hp: 74,  shield: 0,   armor: 0,    speed: 1.42, reward: 3, r: 10.5, color: '#e65cff', blinkCd: 3.8, trait: '每 3.8 秒向前闪烁瞬移 1.1 格！', weak: '绝对零度冰封 / 量子时空拉回' },
  goblin:     { kind: 'goblin',     icon: '💰', name: '宝藏哥布林', hp: 160, shield: 0,   armor: 0,    speed: 1.55, reward: 15, diamondDrop: 8, noBaseDmg: true, r: 12, color: '#ffd466', trait: '不伤基地但跑得飞快！击杀狂爆 +15🪙 + 💎8 钻！', weak: '冰棱减速 + 全图追踪集火' },
  twin_titan: { kind: 'twin_titan', icon: '🧬', name: '双生泰坦',   hp: 310, shield: 120, armor: 0.35, speed: 0.56, reward: 6, r: 17,   color: '#ff6e9c', splitPair: ['shielder', 'golem'], trait: '重型双头泰坦，死亡分裂出 1 盾卫 + 1 黑曜石巨像！', weak: 'SSR 终焉星陨 / 烈焰焚毒核爆' },
};

export const HEX_AUGMENTS = [
  { id: 'silver_interest', tier: 'silver', icon: '💰', name: '利滚利', desc: '每波结束额外获得当前金币 20% 利息（上限 +12），立刻送 6 币。', apply(g) { g.mods.interestRate += 0.20; g.gold += 6; } },
  { id: 'silver_clear_mind', tier: 'silver', icon: '🧠', name: '精准投资', desc: '商店 D 牌费用永久降为 1 金币，并立刻获得 8 金币。', apply(g) { g.mods.rerollCost = 1; g.gold += 8; } },
  { id: 'silver_melt', tier: 'silver', icon: '💥', name: '元素精通·融化', desc: '【元素反应】冰+火触发的融化爆裂倍率飙升至 2.9 倍！', apply(g) { g.mods.meltMult = 2.9; } },
  { id: 'silver_overload', tier: 'silver', icon: '💣', name: '剧烈超载', desc: '【元素反应】火+雷超载爆炸范围翻倍，击退距离大幅提升！', apply(g) { g.mods.overloadBoost = 1.8; } },
  { id: 'silver_fortress', tier: 'silver', icon: '🏰', name: '圣殿加护', desc: '基地立刻回复 10 点生命，且全场防御塔攻速 +18%。', apply(g) { g.hp += 10; g.mods.globalRate += 0.18; } },
  { id: 'silver_scavenger', tier: 'silver', icon: '🧲', name: '战地拾荒', desc: '每击杀 7 个敌人额外获得 +2 金币，滚雪球发育。', apply(g) { g.mods.killGoldStep = 7; } },
  { id: 'gold_ticket', tier: 'gold', icon: '🎫', name: '黄金门票', desc: '每次刷新商店有 50% 概率免费！追 3 星主 C 神技。', apply(g) { g.mods.freeRerollChance += 0.50; } },
  { id: 'gold_bolt_king', tier: 'gold', icon: '⚡', name: '雷电法王', desc: '所有雷霆塔连锁次数 +3，且闪电有 25% 概率麻痹敌人 0.8 秒。', apply(g) { g.mods.extraChains += 3; g.mods.boltStun = true; } },
  { id: 'gold_reaper', tier: 'gold', icon: '💀', name: '死神收割', desc: '剧毒伤害可暴击！且所有攻击直接斩杀低于 16% 血量的非 Boss 怪。', apply(g) { g.mods.executePct = Math.max(g.mods.executePct, 0.16); g.mods.poisonCrit = true; } },
  { id: 'gold_built_diff', tier: 'gold', icon: '🌟', name: '孤胆英雄', desc: '场上某种防御塔恰好只有 1 座时，它获得 +70% 攻击与 +35% 攻速！', apply(g) { g.mods.soloCarry = true; } },
  { id: 'gold_pyro_detonate', tier: 'gold', icon: '🌋', name: '烈焰焚毒', desc: '火+毒引爆毒层造成 2.4 倍真伤核爆，并立刻送 12 币。', apply(g) { g.mods.toxBlastMult = 2.4; g.gold += 12; } },
  { id: 'gold_blood_pact', tier: 'gold', icon: '🩸', name: '血之契约', desc: '扣除 6 点基地生命，立刻获得 26 金币且全塔攻击力 +32%！', apply(g) { g.hp = Math.max(1, g.hp - 6); g.gold += 26; g.mods.globalAtk += 0.32; } },
  { id: 'pris_double_cast', tier: 'prismatic', icon: '🌈', name: '双重施法·终极', desc: '【棱彩】全场所有防御塔每次攻击有 55% 概率立刻发射双倍攻击！', apply(g) { g.mods.doubleCastChance += 0.55; } },
  { id: 'pris_star_lord', tier: 'prismatic', icon: '👑', name: '三星之王', desc: '【棱彩】所有 ★2 塔伤害 +40%，所有 ★3 塔伤害 +115% 且暴击 +40%！', apply(g) { g.mods.starLord = true; } },
  { id: 'pris_tri_force', tier: 'prismatic', icon: '💎', name: '元素大一统', desc: '【棱彩】所有 4 大羁绊计数永久 +1！立刻送 18 金币！', apply(g) { g.mods.allSynPlus += 1; g.gold += 18; } },
  { id: 'pris_overclock', tier: 'prismatic', icon: '🚀', name: '奥术超频矩阵', desc: '【棱彩】每座塔上下左右每相邻 1 座其他塔，攻速 +22%、攻击 +18%！', apply(g) { g.mods.adjOverclock = true; } },
];

export const META_TALENTS = [
  { id: 'start_gold', name: '初始军费', maxLv: 5, baseCost: 15, desc: '每级开局额外 +4 金币' },
  { id: 'global_atk', name: '武器精研', maxLv: 5, baseCost: 20, desc: '每级全防御塔攻击力 +8%' },
  { id: 'base_hp',    name: '城墙加固', maxLv: 5, baseCost: 15, desc: '每级基地初始生命 +4' },
  { id: 'hex_reroll', name: '命运骰子', maxLv: 3, baseCost: 25, desc: '每级每轮海克斯多 +1 次免费重随' },
];

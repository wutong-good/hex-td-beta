// 中/英文双语国际化模块（自动识别浏览器语言，支持一键切换 EN / 中文）
const LANG_KEY = 'hex_td_lang_v1';

let currentLang = (() => {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'zh') return saved;
  } catch { /* ignore */ }
  const nav = (typeof navigator !== 'undefined' && navigator.language) ? navigator.language.toLowerCase() : 'zh';
  return nav.startsWith('zh') ? 'zh' : 'en';
})();

export function getLang() { return currentLang; }
export function isEN() { return currentLang === 'en'; }
export function toggleLang() {
  currentLang = currentLang === 'en' ? 'zh' : 'en';
  try { localStorage.setItem(LANG_KEY, currentLang); } catch { /* ignore */ }
  return currentLang;
}

const UI_EN = {
  title: 'Hex Spire TD · Elemental Roguelike',
  wave: 'W',
  codex: '📖Dex',
  gacha: '🎰Wish',
  placeHint: 'Tap a glowing tile to deploy turret (or tap turret to inspect/sell)',
  reroll: '🔄Roll',
  adGold: '🎬+15🪙',
  adGoldDone: 'Claimed',
  adSsr: '🎬Trial SSR',
  adSsrDone: 'SSR Active',
  startWave: (w) => `⚔ Wave ${w}`,
  inWave: (w) => `⚔ W${w} Live`,
  mergePill: 'Merge ★2',
  sellBtn: (n) => `Sell +${n}🪙`,
  noGold: (n) => `Need ${n} Gold`,
  goldLow: 'Not enough Gold!',
  placeFirst: 'Deploy at least 1 turret first!',
  freeRoll: '🎫 Free Reroll!',
  gridFull: 'Board full! Sell 1 turret first.',
  back: 'Back to Battle',
  hexKicker: (s) => `HEXTECH AUGMENT · PICK ${s}/3`,
  hexTitle: 'Choose Your Build Augment',
  hexSub: 'Shape your elemental build & break limits · Reroll each card once',
  hexAdReroll: '🎬 Watch Ad: Reroll All 3 Augments',
  tierSilver: 'SILVER AUGMENT',
  tierGold: 'GOLD AUGMENT',
  tierPrismatic: '🌈 PRISMATIC AUGMENT',
  gachaKicker: (own, tot) => `STARLIGHT WISH · SSR ${own}/${tot}`,
  gachaTitle: (d) => `🎰 Starlight Wish · 💎 ${d}`,
  gachaSub: (p) => `Defeat Bosses & Goblins for Gems · Dupes grant <strong style="color:#ffd466">+15% DMG</strong><br/>16% SSR Rate · Guaranteed <strong style="color:#ffd466">SSR</strong> in <strong>${p}</strong> pulls`,
  pull1: '1× 💎30',
  pull5: '5× 💎140',
  pull10: '10× 💎260',
  adDia: '🎬 Free 💎25',
  unlocked: '✅Unlocked',
  lockedGacha: '🔒Wish Only',
  newPool: '✨ Unlocked!',
  rankUp: (r) => `Rank+${r} (+${r * 15}%)`,
  codexKicker: 'ARCANE CODEX · ELEMENTAL ENCYCLOPEDIA',
  codexTitle: '📖 Strategy Codex',
  tabWeapons: (n) => `⚔ Towers(${n})`,
  tabMonsters: (n) => `👾 Foes(${n})`,
  tabReactions: '✨ Reactions',
  owned: 'Owned',
  mapKicker: 'CAMPAIGN · SELECT STAGE',
  mapTitle: 'Select Battlefield',
  enter: 'Play',
  locked: 'Locked',
  talentKicker: 'PERMANENT TALENTS · META UPGRADES',
  talentTitle: (d) => `Stardust Talents · ✨ ${d}`,
  maxed: 'MAX',
  victoryKicker: 'VICTORY · STAGE CLEARED',
  victoryTitle: (n) => `🎉 Cleared ${n}`,
  victorySub: (b, d) => `Defeated ${b}! Earned <strong style="color:#e08aff">+${d} Stardust ✨</strong> & Boss Gems!`,
  doubleWin: '🎬 2× Stardust + 💎25',
  doubledDone: '✅ Doubled!',
  nextStage: 'Next Stage',
  replayStage: 'Replay Stage',
  defeatKicker: 'DEFEAT · CORE BREACHED',
  defeatTitle: (w) => `Fell on Wave ${w}`,
  defeatSub: (d) => `Earned <strong style="color:#e08aff">+${d} Stardust ✨</strong> (Tip: Combine Pyro+Electro Overload or Cryo+Pyro Melt!)`,
  reviveAd: '🎬 Ad Revive (+10 HP & Clear)',
  retry: 'Retry Stage',
  bossDrop: (d) => `Drops 💎${d}`,
};

export const EN_MAPS = [
  { name: 'Stage 1 · Starfall Canyon', short: 'S1', bossName: 'Magma Colossus', bossDesc: 'Periodic heavy magma shield (Counter: Railgun / Superconduct)' },
  { name: 'Stage 2 · Permafrost Sanctum', short: 'S2', bossName: 'Frostshade Lord', bossDesc: 'Freezes top DPS turret for 3s & dashes (Counter: Overload knockback)' },
  { name: 'Stage 3 · Void Corridor', short: 'S3', bossName: 'Void Devourer', bossDesc: 'High regen & spawns void swarm at 50% HP (Counter: Pyro anti-heal)' },
  { name: 'Stage 4 · Thunder Rift', short: 'S4', bossName: 'Storm Titan', bossDesc: 'Paralyzes 2 turrets & dashes (Counter: Chrono rewind / Freeze)' },
  { name: 'Stage 5 · Plague Mire', short: 'S5', bossName: 'Brood Empress', bossDesc: 'Spawns splitters every 5s + heavy regen (Counter: Solaris + Meteor)' },
  { name: 'Stage 6 · Chaos Throne', short: 'S6', bossName: 'Chaos Creator', bossDesc: 'Ultimate Omni-Boss rotating shield, freeze, regen & split swarms!' },
];

export const EN_SYNERGIES = {
  fire:   { name: 'Pyro',    t2: '2 Pyro: +25% Fire DMG, Burn & 75% Anti-Heal', t4: '4 Pyro: 30% chance to trigger AoE lava nova' },
  ice:    { name: 'Cryo',    t2: '2 Cryo: 48% Slow & reveals stealthed foes',   t4: '4 Cryo: +6% Max HP true DMG vs Frozen foes' },
  bolt:   { name: 'Electro', t2: '2 Electro: +28% Atk Spd & 3× Shield Break',   t4: '4 Electro: Crits call 185% DMG sky lightning' },
  poison: { name: 'Venom',   t2: '2 Venom: Infinite poison stacks, -45% Armor', t4: '4 Venom: On death spreads all poison stacks' },
};

export const EN_REACTIONS = {
  melt:         { pair: '❄️Cryo + 🔥Pyro',   name: 'Melt Burst',    desc: 'Triggers 2.2× massive burst Fire DMG—melts Bosses & tanks!' },
  superconduct: { pair: '❄️Cryo + ⚡Electro', name: 'Superconduct',  desc: 'Shatters shields, strips armor to 0 for 5s & +40% DMG taken!' },
  overload:     { pair: '🔥Pyro + ⚡Electro', name: 'Overload',      desc: 'Violent AoE blast that knocks enemies backward & stuns them!' },
  bloom_burn:   { pair: '🔥Pyro + ☠️Venom',   name: 'Pyro Detonate', desc: 'Detonates all poison stacks for true DMG & leaves burning ground!' },
  frost_venom:  { pair: '❄️Cryo + ☠️Venom',   name: 'Frost Venom',   desc: 'Solid freezes for 1.8s & doubles all active poison stacks!' },
  aggravate:    { pair: '⚡Electro + ☠️Venom',name: 'Aggravate',     desc: 'Releases 3 homing electro-venom sparks to nearby enemies!' },
};

export const EN_TOWERS = {
  mortar:      { name: 'Lava Mortar',   tag: 'AoE Anti-Split', desc: 'High-arc molten shells leave burning lava zones. Melts splitters.' },
  laser:       { name: 'Solar Beam',    tag: 'Ramp Boss Melt', desc: 'Continuous ramping laser with 75% anti-heal. Boss & healer killer.' },
  icicle:      { name: 'Tri-Icicle',    tag: '3-Way Slow',     desc: 'Fires 3 frost shards at once to slow fast sprinters & apply Cryo.' },
  blizzard:    { name: 'Blizzard Altar',tag: '360° Anti-Stealth', desc: 'Instant 360° frost pulse that reveals stealth & freezes crowds.' },
  tesla:       { name: 'Tesla Coil',    tag: '4-Chain Shock',  desc: 'Jagged high-voltage arcs chaining 4 foes. Fastest Electro primer.' },
  railgun:     { name: 'Mag Railgun',   tag: '3.5× ShieldBrk', desc: 'Long-range piercing railbeam. 3.5× shield damage + 1.3s stun.' },
  venom:       { name: 'Acid Spire',    tag: 'True ArmorBrk',  desc: 'Drops lasting acid pools that melt heavy armor & stack poison.' },
  hive:        { name: 'Venom Hive',    tag: '2× Homing Drone',desc: 'Launches 2 homing suicide drones to catch fast leaks & goblins.' },
  meteor_ssr:  { name: 'Starfall SSR',  tag: 'SSR·Sky Meteor', desc: '[SSR Pyro] Calls giant meteors from orbit with huge burning craters!' },
  raiden_ssr:  { name: 'Raiden SSR',    tag: 'SSR·5× Thunder', desc: '[SSR Electro] Strikes 5 foes with shield-ignoring crit thunderbolts!' },
  zero_ssr:    { name: 'Abs-Zero SSR',  tag: 'SSR·Deep Freeze',desc: '[SSR Cryo] Huge frost domain freezing foes 2.2s + 10% true DMG!' },
  dragon_ssr:  { name: 'Wyrm Nest SSR', tag: 'SSR·Venom Beam', desc: '[SSR Venom] Emerald dragon breath strips armor & adds 5 poison stacks!' },
  solaris_ssr: { name: 'Solaris SSR',   tag: 'SSR·Global 3×',  desc: '[SSR Pyro] Global range! Fires 3 sun spears at top-HP foes + anti-heal!' },
  chrono_ssr:  { name: 'Chrono SSR',    tag: 'SSR·Time Rewind',desc: '[SSR Electro] Warps enemies 1.2 tiles backward & applies +45% vuln!' },
};

export const EN_MONSTERS = {
  grunt:      { name: 'Void Crawler',   trait: 'Standard swarming minion', weak: 'Any AoE / Chain Lightning' },
  sprinter:   { name: 'Gale Wasp',      trait: 'Ultra-fast, low HP', weak: 'Tri-Icicle slow / Overload' },
  shielder:   { name: 'Aegis Guard',    trait: 'Heavy front energy shield', weak: 'Mag Railgun 3.5× / Superconduct' },
  golem:      { name: 'Obsidian Golem', trait: '55% heavy armor tank', weak: 'Acid Spire true DMG / Melt' },
  splitter:   { name: 'Mitosis Slime',  trait: 'Splits into 3 fast slimes on death', weak: 'Lava Mortar / Blizzard AoE' },
  mini_slime: { name: 'Slime Spawn',    trait: 'Fast mini-slime from splitter', weak: 'AoE splash / Homing Drones' },
  stealth:    { name: 'Void Shade',     trait: 'Stealthed (-50% DMG taken)', weak: 'Blizzard / Cryo or Venom reveals' },
  healer:     { name: 'Regen Golem',    trait: 'Heals 6% Max HP/sec', weak: 'Pyro Burn (-75% heal) / Solar Beam' },
  arcane_orb: { name: 'Arcane Ward',    trait: 'Max 24% HP lost per hit (anti-burst)', weak: 'Rapid-fire Laser / Tri-Icicle' },
  bomber:     { name: 'Pyro Bomber',    trait: 'Explodes on death, stuns nearest turret 1.8s', weak: 'Long-range Railgun / Overload' },
  drummer:    { name: 'War Drummer',    trait: 'Aura grants +32% speed to nearby allies', weak: 'Focus-fire sniper priority' },
  frost_beast:{ name: 'Frost Behemoth', trait: 'Freeze-immune, weak to Pyro (1.8×)', weak: 'Lava Mortar / Solar Beam / Meteor' },
  rod_beetle: { name: 'Copper Beetle',  trait: 'Resists 55% Electro DMG', weak: 'Venom / Pyro burst' },
  blink_bat:  { name: 'Phase Bat',      trait: 'Teleports 1.1 tiles forward every 3.8s', weak: 'Freeze / Chrono rewind' },
  goblin:     { name: 'Treasure Goblin',trait: 'Harmless but fast! Drops +15🪙 & 💎8!', weak: 'Cryo slow + Global homing' },
  twin_titan: { name: 'Twin Titan',     trait: 'Splits into 1 Aegis Guard + 1 Obsidian Golem', weak: 'SSR Meteor / Pyro Detonate' },
};

export const EN_HEX = {
  silver_interest:  { name: 'Compound Interest', desc: 'Gain +20% Gold interest each wave (cap +12) & +6 Gold now.' },
  silver_clear_mind:{ name: 'Smart Reroll',      desc: 'Shop Reroll permanently costs 1 Gold. Gain +8 Gold now.' },
  silver_melt:      { name: 'Melt Mastery',      desc: '[Reaction] Cryo+Pyro Melt multiplier boosted to 2.9×!' },
  silver_overload:  { name: 'Mega Overload',     desc: '[Reaction] Pyro+Electro Overload radius & knockback ×1.8!' },
  silver_fortress:  { name: 'Sanctum Shield',    desc: 'Heal Base +10 HP & all turrets gain +18% Attack Speed.' },
  silver_scavenger: { name: 'Battle Scavenger',  desc: 'Every 7 kills grants +2 bonus Gold to snowball economy.' },
  gold_ticket:      { name: 'Golden Ticket',     desc: '50% chance for Shop Rerolls to be FREE! Easy 3-star chase.' },
  gold_bolt_king:   { name: 'Thunder Lord',      desc: 'Electro chains +3 & 25% chance to stun enemies for 0.8s.' },
  gold_reaper:      { name: 'Grim Reaper',       desc: 'Poison can crit! Execute non-Boss enemies below 16% HP.' },
  gold_built_diff:  { name: 'Lone Carry',        desc: 'Unique turrets (only 1 of its type) gain +70% ATK & +35% SPD.' },
  gold_pyro_detonate:{ name: 'Toxic Inferno',    desc: 'Pyro+Venom detonation deals 2.4× true DMG & +12 Gold now.' },
  gold_blood_pact:  { name: 'Blood Pact',        desc: 'Pay 6 Base HP to gain +26 Gold & +32% Global ATK!' },
  pris_double_cast: { name: 'Double Cast·MAX',   desc: '[PRISMATIC] All turrets have 55% chance to double-attack!' },
  pris_star_lord:   { name: 'Three-Star King',   desc: '[PRISMATIC] ★2 turrets +40% DMG; ★3 turrets +115% DMG & +40% Crit!' },
  pris_tri_force:   { name: 'Elemental Unity',   desc: '[PRISMATIC] All 4 Synergies gain +1 permanent count & +18 Gold!' },
  pris_overclock:   { name: 'Arcane Overclock',  desc: '[PRISMATIC] Each adjacent turret grants +22% SPD & +18% ATK!' },
};

export const EN_TALENTS = {
  start_gold: { name: 'War Chest',    desc: '+4 Starting Gold per level' },
  global_atk: { name: 'Arcane Forge', desc: '+8% Global Turret ATK per level' },
  base_hp:    { name: 'Citadel Wall', desc: '+4 Max Base HP per level' },
  hex_reroll: { name: 'Fate Dice',    desc: '+1 Free Augment Reroll per level' },
};

export function tx(key, ...args) {
  if (!isEN()) return null;
  const v = UI_EN[key];
  return typeof v === 'function' ? v(...args) : v;
}

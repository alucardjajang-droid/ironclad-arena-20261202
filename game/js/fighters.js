// Ironclad Arena: World Fighter — the roster. Six original fighters and one
// unlockable boss, each with their own martial art, country, look and move set.
// Names, characters and styles are original: nothing here copies a commercial
// fighting game. Every fighter shares the same move skeleton (LP / RP / LK /
// RK plus launcher, sweep, overhead, throw and a Rage Art); archetypes tune
// the numbers, so each one plays differently.
//
// Move fields: startup/active/recovery in frames at 60 fps, dmg in HP,
// range in pixels from the attacker's chest, height high|mid|low, kb knockback
// in pixels, launch 1 lifts the foe into a juggle, sweep 1 drops a standing
// foe, overhead 1 beats a crouching guard.

const BASE_MOVES = {
  lp: { name: 'Jab', input: 'LP', startup: 5, active: 3, recovery: 7, dmg: 4, range: 58, height: 'mid', kb: 2 },
  rp: { name: 'Cross', input: 'RP', startup: 9, active: 3, recovery: 12, dmg: 8, range: 64, height: 'mid', kb: 4 },
  lk: { name: 'Front Kick', input: 'LK', startup: 7, active: 3, recovery: 10, dmg: 6, range: 74, height: 'mid', kb: 3 },
  rk: { name: 'Roundhouse', input: 'RK', startup: 12, active: 4, recovery: 15, dmg: 11, range: 82, height: 'mid', kb: 6 },
  launcher: { name: 'Launcher', input: 'F + RP', startup: 14, active: 3, recovery: 18, dmg: 10, range: 66, height: 'mid', kb: 5, launch: 1 },
  sweep: { name: 'Low Sweep', input: 'D + LK', startup: 11, active: 3, recovery: 16, dmg: 7, range: 78, height: 'low', kb: 4, sweep: 1 },
  overhead: { name: 'Overhead Smash', input: 'F + RK', startup: 16, active: 3, recovery: 18, dmg: 12, range: 80, height: 'high', kb: 6, overhead: 1 },
  throw: { name: 'Throw', input: 'L', startup: 6, active: 2, recovery: 14, dmg: 12, range: 52, height: 'throw', kb: 8 },
};

/** Archetype multipliers applied to the base move table. */
const ARCHETYPES = {
  allrounder: { power: 1.0, speed: 1.0, range: 1.0, walk: 1.0, throwDmg: 1.0 },
  striker: { power: 1.15, speed: 0.92, range: 0.95, walk: 0.95, throwDmg: 1.0 },
  speed: { power: 0.85, speed: 1.18, range: 0.95, walk: 1.15, throwDmg: 0.9 },
  kick: { power: 1.0, speed: 1.0, range: 1.18, walk: 1.0, throwDmg: 1.0 },
  acrobat: { power: 0.95, speed: 1.1, range: 1.0, walk: 1.08, throwDmg: 1.0 },
  grappler: { power: 1.25, speed: 0.85, range: 0.9, walk: 0.88, throwDmg: 1.8 },
  boss: { power: 1.3, speed: 0.95, range: 1.05, walk: 0.95, throwDmg: 1.4 },
};

function buildMoves(archetype) {
  const mult = ARCHETYPES[archetype];
  const moves = {};
  const keys = Object.keys(BASE_MOVES);
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    const base = BASE_MOVES[key];
    const move = { ...base };
    move.dmg = Math.max(1, Math.round(base.dmg * mult.power));
    move.range = Math.round(base.range * mult.range);
    move.startup = Math.max(3, Math.round(base.startup / mult.speed));
    move.recovery = Math.max(4, Math.round(base.recovery / mult.speed));
    if (key === 'throw') move.dmg = Math.max(1, Math.round(base.dmg * mult.throwDmg));
    moves[key] = move;
  }
  return moves;
}

export const FIGHTERS = [
  {
    id: 'raka', name: 'Raka', title: 'Silat Master of Java', country: 'Indonesia', style: 'Pencak Silat',
    archetype: 'allrounder', scale: 1.0, walk: 3.4,
    colors: { gi: '#c0392b', trim: '#f2c94c', pants: '#2b2b33', skin: '#c98d5f', hair: '#1a1a1a', accent: '#f2c94c', aura: '#ff5a3c' },
    rageArt: { name: 'Keris Halintar Strike', desc: 'Lightning kris slash, three hits' },
    quote: 'The storm of Java answers!',
    intro: 'Silat flows like water, strikes like thunder.',
  },
  {
    id: 'kenji', name: 'Kenji', title: 'Karate Dragon of Kyoto', country: 'Japan', style: 'Karate',
    archetype: 'striker', scale: 1.02, walk: 3.2,
    colors: { gi: '#e8e4da', trim: '#1f3a93', pants: '#e8e4da', skin: '#e8b98a', hair: '#141414', accent: '#d43d2a', aura: '#ff8c1a' },
    rageArt: { name: 'Raijin Dragon Upper', desc: 'Rising dragon uppercut, launches high' },
    quote: 'One strike. One soul.',
    intro: 'The dragon fist never misses twice.',
  },
  {
    id: 'meilin', name: 'Mei-Lin', title: 'Crimson Lotus of Shanghai', country: 'China', style: 'Wushu',
    archetype: 'speed', scale: 0.94, walk: 3.9,
    colors: { gi: '#b03060', trim: '#ffd23f', pants: '#3a1f2e', skin: '#f0c8a0', hair: '#241a12', accent: '#ff5a8a', aura: '#ff4d6d' },
    rageArt: { name: 'Crimson Lotus Tempest', desc: 'Whirling lotus kicks, five hits' },
    quote: 'Grace is the sharpest blade.',
    intro: 'Watch the lotus bloom — then fall.',
  },
  {
    id: 'taeho', name: 'Tae-Ho', title: 'Blue Phoenix of Seoul', country: 'South Korea', style: 'Taekwondo',
    archetype: 'kick', scale: 1.04, walk: 3.4,
    colors: { gi: '#f5f5f5', trim: '#1e6fd9', pants: '#1e6fd9', skin: '#e0aa7a', hair: '#101010', accent: '#35c4ff', aura: '#3fa9ff' },
    rageArt: { name: 'Blue Phoenix Cyclone', desc: 'Spinning cyclone kicks, carries the foe' },
    quote: 'My feet write the verdict.',
    intro: 'The phoenix kicks twice as fast.',
  },
  {
    id: 'tiago', name: 'Tiago', title: 'Sol de Rio', country: 'Brazil', style: 'Capoeira',
    archetype: 'acrobat', scale: 1.0, walk: 3.7,
    colors: { gi: '#f7b731', trim: '#1e9e6a', pants: '#f5f0e6', skin: '#8a5a33', hair: '#1c1c1c', accent: '#ff7a1a', aura: '#ffc21a' },
    rageArt: { name: 'Sol de Rio Vortex', desc: 'Cartwheel vortex, juggles the foe' },
    quote: 'The rhythm decides the fight!',
    intro: 'Capoeira never stands still.',
  },
  {
    id: 'eltoro', name: 'El Toro', title: 'Meteor of the Ring', country: 'Mexico', style: 'Lucha Libre',
    archetype: 'grappler', scale: 1.12, walk: 3.0,
    colors: { gi: '#7b2d8b', trim: '#ffd23f', pants: '#2e1a3a', skin: '#d99a63', hair: '#3a0a0a', accent: '#ff3b30', aura: '#c04dff' },
    rageArt: { name: 'Meteor Suplex Finale', desc: 'Sky-high suplex, slams the foe down' },
    quote: 'Feel the horns, amigo!',
    intro: 'The bull charges. The ring shakes.',
  },
  {
    id: 'asura', name: 'Grandmaster Asura', title: 'Ancient Overlord', country: 'The Sanctum', style: 'Iron Throne Arts',
    archetype: 'boss', scale: 1.22, walk: 3.2, boss: true,
    colors: { gi: '#1c1c26', trim: '#ff3b30', pants: '#12121a', skin: '#5a4a6a', hair: '#e8e8e8', accent: '#ff3b30', aura: '#ff1e1e' },
    rageArt: { name: 'Eclipse of the Iron Throne', desc: 'Dark eclipse slam, shatters the guard' },
    quote: 'Kneel before the Iron Throne.',
    intro: 'A thousand challengers. One throne.',
  },
];

for (let i = 0; i < FIGHTERS.length; i += 1) {
  FIGHTERS[i].moves = buildMoves(FIGHTERS[i].archetype);
  FIGHTERS[i].hp = FIGHTERS[i].boss ? 130 : 100;
}

export function getFighter(id) {
  for (let i = 0; i < FIGHTERS.length; i += 1) {
    if (FIGHTERS[i].id === id) return FIGHTERS[i];
  }
  return FIGHTERS[0];
}

/** The six playable fighters (the boss is locked until the ladder is cleared). */
export function playableFighters(bossUnlocked) {
  return FIGHTERS.filter((f) => !f.boss || bossUnlocked);
}

/** A short combo list shown on the move list screen (input strings, not code). */
export function moveList(fighter) {
  const m = fighter.moves;
  return [
    { input: 'LP', label: m.lp.name, dmg: m.lp.dmg },
    { input: 'RP', label: m.rp.name, dmg: m.rp.dmg },
    { input: 'LK', label: m.lk.name, dmg: m.lk.dmg },
    { input: 'RK', label: m.rk.name, dmg: m.rk.dmg },
    { input: 'F + RP', label: m.launcher.name + ' (launcher)', dmg: m.launcher.dmg },
    { input: 'D + LK', label: m.sweep.name + ' (low)', dmg: m.sweep.dmg },
    { input: 'F + RK', label: m.overhead.name + ' (overhead)', dmg: m.overhead.dmg },
    { input: 'L', label: m.throw.name + ' (close range)', dmg: m.throw.dmg },
    { input: 'F + L', label: 'Parry (just before impact)', dmg: 0 },
    { input: 'SPACE', label: fighter.rageArt.name + ' (Rage Art, HP < 25%)', dmg: 30 },
  ];
}

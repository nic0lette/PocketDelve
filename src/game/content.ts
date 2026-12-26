import type {
  ChestRewardBundle,
  LootDrop,
  Monster,
  MonsterKind,
  ScrollDef,
  ScrollItem,
  ScrollKind,
  SkillDef,
  SkillId,
  TrinketDef,
  TrinketId,
  Weapon,
} from './types';
import { pick, type Rng } from './rng';

export const SKILL_DEFS: Record<SkillId, SkillDef> = {
  blood_pact: {
    id: 'blood_pact',
    name: 'Reactor Bleed',
    shortDesc: '−1 Hull → +3 PWR',
    desc: 'In an encounter (at 2+ Hull), toggle −1 Hull for +3 Ship Power.',
    color: '#f87171',
  },
  twin_strike: {
    id: 'twin_strike',
    name: 'Twin-Linked Fire',
    shortDesc: 'Doubles +2 PWR',
    desc: 'Whenever both dice show the same number, add +2 Ship Power.',
    color: '#fb923c',
  },
  high_roller: {
    id: 'high_roller',
    name: 'Targeting Matrix',
    shortDesc: 'Each 6 adds +1 PWR',
    desc: 'Every die that lands on 6 adds +1 Ship Power to your roll.',
    color: '#a3e635',
  },
  loaded_die: {
    id: 'loaded_die',
    name: 'Edge Calibration',
    shortDesc: 'Ties win',
    desc: 'Matching a threat’s Strength counts as a Victory.',
    color: '#fbbf24',
  },
  reroll_ones: {
    id: 'reroll_ones',
    name: 'Stabilized Thrusters',
    shortDesc: 'Reroll any 1 once',
    desc: 'Any die rolling a 1 is automatically rerolled once.',
    color: '#2dd4bf',
  },
  shadowstep: {
    id: 'shadowstep',
    name: 'Cloaking Drive',
    shortDesc: 'Slip past threats',
    desc: 'Phase-scan past adjacent threats and slip through Xnyx patrols and hazards to safe stars beyond.',
    color: '#34d399',
  },
  spellweave: {
    id: 'spellweave',
    name: 'Auxiliary Tech Bay',
    shortDesc: '+1 slot + Overclock & Jammer',
    desc: 'Gain +1 Consumable slot (4 total) and receive Overclock (+2) & Subspace Jammer.',
    color: '#c084fc',
  },
  tough_hide: {
    id: 'tough_hide',
    name: 'Reinforced Bulkheads',
    shortDesc: '+1 Max Hull & repair 2',
    desc: 'Permanently gain +1 Max Hull and immediately repair +2 Hull.',
    color: '#f472b6',
  },
  second_wind: {
    id: 'second_wind',
    name: 'Emergency Reroute',
    shortDesc: 'Reroll 1× per encounter',
    desc: 'Once per encounter, reroll both dice after a Stalemate or Defeat.',
    color: '#60a5fa',
  },
  hazard_shielding: {
    id: 'hazard_shielding',
    name: 'Hazard Shielding',
    shortDesc: '0 Hull dmg vs Hazards',
    desc: 'Defeats against Cosmic Hazards (Ion Storm, Radiation Belt, Gravity Shear) deal 0 Hull damage.',
    color: '#38bdf8',
  },
};

export const COMBAT_SKILL_IDS: SkillId[] = [
  'blood_pact',
  'twin_strike',
  'high_roller',
  'loaded_die',
  'reroll_ones',
];

export const SUPPORT_SKILL_IDS: SkillId[] = [
  'shadowstep',
  'spellweave',
  'tough_hide',
  'second_wind',
  'hazard_shielding',
];

export const ALL_SKILL_IDS: SkillId[] = [...COMBAT_SKILL_IDS, ...SUPPORT_SKILL_IDS];

export const SCROLL_DEFS: Record<ScrollKind, ScrollDef> = {
  firebolt: {
    kind: 'firebolt',
    name: 'Overclock',
    shortLabel: '+2',
    bonus: 2,
    desc: 'Adds +2 Ship Power to this roll.',
    usableInCombat: true,
    usableOutOfCombat: false,
    color: '#fb923c',
  },
  frost: {
    kind: 'frost',
    name: 'Singularity Surge',
    shortLabel: '+3',
    bonus: 3,
    desc: 'Adds +3 Ship Power to this roll.',
    usableInCombat: true,
    usableOutOfCombat: false,
    color: '#38bdf8',
  },
  graviton: {
    kind: 'graviton',
    name: 'Graviton Surge',
    shortLabel: '+4',
    bonus: 4,
    desc: 'Adds +4 Ship Power to this roll.',
    usableInCombat: true,
    usableOutOfCombat: false,
    color: '#f472b6',
  },
  charm: {
    kind: 'charm',
    name: 'Probability Core',
    shortLabel: 'RR',
    desc: 'Reroll both dice if you tie or lose (kept if first roll wins).',
    usableInCombat: true,
    usableOutOfCombat: false,
    color: '#facc15',
  },
  mend: {
    kind: 'mend',
    name: 'Nanite Patch',
    shortLabel: '+2H',
    desc: 'Restore 2 Hull outside encounters.',
    usableInCombat: false,
    usableOutOfCombat: true,
    color: '#4ade80',
  },
  banish: {
    kind: 'banish',
    name: 'Subspace Jammer',
    shortLabel: 'JAM',
    desc: 'Disperse any revealed non-boss Xnyx patrol or Cosmic Hazard (no loot or chart).',
    usableInCombat: false,
    usableOutOfCombat: true,
    color: '#c084fc',
  },
};

export const TRINKET_DEFS: Record<TrinketId, TrinketDef> = {
  vampire_fang: {
    id: 'vampire_fang',
    name: 'Hull Siphon',
    shortDesc: 'Repair 1 on Str 9+ win',
    desc: 'Clearing a threat of Strength 9 or higher repairs 1 Hull.',
    color: '#ef4444',
  },
  iron_buckler: {
    id: 'iron_buckler',
    name: 'Deflector Shield',
    shortDesc: 'Block 1st loss (outpost recharge)',
    desc: 'Ignore damage from your next Defeat. Recharges when you dock at a Sympathizer Outpost.',
    color: '#94a3b8',
  },
  scouts_lantern: {
    id: 'scouts_lantern',
    name: 'Deep-Space Scanner',
    shortDesc: 'Scan 2 jumps deep',
    desc: 'Jumpgate scanning reveals star systems up to 2 hops away.',
    color: '#fde047',
  },
  dragonbane: {
    id: 'dragonbane',
    name: 'Breach Amplifier',
    shortDesc: '+2 PWR vs Str 10+',
    desc: 'Gain +2 Ship Power against Strength 10+ threats and the Schwarzschild Harvester.',
    color: '#f43f5e',
  },
  golden_compass: {
    id: 'golden_compass',
    name: 'Subspace Beacon',
    shortDesc: 'Reveal Harvester & Ruins +100◆',
    desc: 'Immediately reveals the Core Harvester and all First Ones’ Ruins beacons, plus 100 Salvage.',
    color: '#eab308',
  },
  merchant_charm: {
    id: 'merchant_charm',
    name: 'Salvage Rig',
    shortDesc: '+150◆ & Salvage pays 50◆',
    desc: 'Immediately gain 150 Salvage, and recycling unwanted gear pays 50◆ (up from 25◆).',
    color: '#fbbf24',
  },
};

export const ALL_TRINKET_IDS: TrinketId[] = Object.keys(TRINKET_DEFS) as TrinketId[];

const WEAPON_NAMES: Record<1 | 2 | 3, string[]> = {
  1: ['Pulse Turret', 'Ion Thruster'],
  2: ['Phase Cannon', 'Plasma Coil'],
  3: ['Nova Lance', 'Aegis Array'],
};

export function makeWeapon(rng: Rng, tier: 1 | 2 | 3, id: string, preferredName?: string): Weapon {
  const name = preferredName ?? pick(rng, WEAPON_NAMES[tier]);
  return { id, name, atk: tier, tier };
}

export function makeScroll(kind: ScrollKind, id: string): ScrollItem {
  return { id, kind };
}

export const MONSTER_TEMPLATES: Record<
  MonsterKind,
  { name: string; strength: number; damage: number; isBoss: boolean; isHazard: boolean }
> = {
  rat: { name: 'Xnyx Drone', strength: 5, damage: 1, isBoss: false, isHazard: false },
  spider: { name: 'Ion Storm', strength: 6, damage: 1, isBoss: false, isHazard: true },
  skeleton: { name: 'Xnyx Corvette', strength: 8, damage: 1, isBoss: false, isHazard: false },
  jailer: { name: 'Xnyx Pathkeeper', strength: 9, damage: 1, isBoss: false, isHazard: false },
  orc: { name: 'Xnyx Frigate', strength: 10, damage: 1, isBoss: false, isHazard: false },
  mummy: { name: 'Radiation Belt', strength: 10, damage: 1, isBoss: false, isHazard: true },
  golem: { name: 'Xnyx Cruiser', strength: 12, damage: 2, isBoss: false, isHazard: false },
  shadow_knight: { name: 'Xnyx Destroyer', strength: 12, damage: 2, isBoss: false, isHazard: false },
  gravity_shear: { name: 'Gravity Shear', strength: 12, damage: 2, isBoss: false, isHazard: true },
  boss: {
    name: 'Schwarzschild Harvester',
    strength: 16,
    damage: 2,
    isBoss: true,
    isHazard: false,
  },
};

export function createMonster(
  rng: Rng,
  kind: MonsterKind,
  nextId: () => string,
  overrides?: Partial<{ loot: LootDrop }>
): Monster {
  const tpl = MONSTER_TEMPLATES[kind];
  let loot: LootDrop;
  if (overrides?.loot) {
    loot = overrides.loot;
  } else {
    switch (kind) {
      case 'rat':
        loot = { type: 'weapon', weapon: makeWeapon(rng, 1, nextId(), 'Pulse Turret') };
        break;
      case 'spider':
        loot = {
          type: 'scroll',
          scroll: makeScroll(pick(rng, ['firebolt', 'mend'] as const), nextId()),
        };
        break;
      case 'skeleton':
        loot = {
          type: 'weapon',
          weapon: makeWeapon(rng, rng() < 0.45 ? 2 : 1, nextId(), undefined),
        };
        break;
      case 'jailer':
        loot = { type: 'key', treasure: 15 };
        break;
      case 'orc':
        loot = { type: 'weapon', weapon: makeWeapon(rng, 2, nextId(), 'Plasma Coil') };
        break;
      case 'mummy':
        loot = {
          type: 'scroll',
          scroll: makeScroll(pick(rng, ['frost', 'banish', 'charm'] as const), nextId()),
        };
        break;
      case 'golem':
        loot = { type: 'weapon', weapon: makeWeapon(rng, 3, nextId(), 'Nova Lance') };
        break;
      case 'shadow_knight':
        loot = {
          type: 'weapon',
          weapon: makeWeapon(rng, 3, nextId(), 'Aegis Array'),
          treasure: 50,
        };
        break;
      case 'gravity_shear':
        loot = {
          type: 'scroll',
          scroll: makeScroll(pick(rng, ['graviton', 'charm'] as const), nextId()),
        };
        break;
      case 'boss':
        loot = { type: 'treasure', amount: 500 };
        break;
    }
  }
  return {
    kind,
    name: tpl.name,
    strength: tpl.strength,
    damage: tpl.damage,
    isBoss: tpl.isBoss,
    isHazard: tpl.isHazard,
    loot,
    alive: true,
  };
}

export function createChestBundle(rng: Rng, nextId: () => string): ChestRewardBundle {
  if (rng() < 0.55) {
    const weapon = makeWeapon(rng, 3, nextId());
    return {
      label: `${weapon.name} (+3) + 75◆`,
      weapon,
      treasure: 75,
    };
  }
  const s1 = makeScroll(pick(rng, ['frost', 'charm'] as const), nextId());
  const s2 = makeScroll(pick(rng, ['firebolt', 'mend', 'banish'] as const), nextId());
  return {
    label: `${SCROLL_DEFS[s1.kind].name}, ${SCROLL_DEFS[s2.kind].name} + 100◆`,
    scrolls: [s1, s2],
    treasure: 100,
  };
}

export function describeLoot(loot: LootDrop): string {
  switch (loot.type) {
    case 'weapon':
      return loot.treasure
        ? `${loot.weapon.name} (+${loot.weapon.atk}) + ${loot.treasure}◆`
        : `${loot.weapon.name} (+${loot.weapon.atk})`;
    case 'scroll': {
      const def = SCROLL_DEFS[loot.scroll.kind];
      return loot.treasure
        ? `${def.name} (${def.shortLabel}) + ${loot.treasure}◆`
        : `${def.name} (${def.shortLabel})`;
    }
    case 'key':
      return loot.treasure ? `Encrypted Chart + ${loot.treasure}◆` : 'Encrypted Chart';
    case 'treasure':
      return `${loot.amount}◆ Salvage`;
  }
}

export type LootCategoryKind = 'module' | 'key' | 'consumable' | 'boss' | 'salvage';

export function describeLootCategory(
  loot: LootDrop,
  isBoss = false
): { label: string; kind: LootCategoryKind } {
  if (isBoss) return { label: 'Goal: Core Black Hole Escape', kind: 'boss' };
  switch (loot.type) {
    case 'weapon':
      return { label: 'Drops: Ship Power Module', kind: 'module' };
    case 'key':
      return { label: 'Drops: Encrypted Chart', kind: 'key' };
    case 'scroll':
      return { label: 'Drops: Consumable', kind: 'consumable' };
    case 'treasure':
      return { label: 'Drops: Salvage', kind: 'salvage' };
  }
}

export const SALVAGE_VALUE = 25;
export const MERCHANT_SALVAGE_VALUE = 50;
export const CHEST_SCORE_BONUS = 50;
export const UNUSED_FOUNTAIN_BONUS = 75;
export const REMAINING_HP_BONUS = 25;
export const BOSS_SCORE_BONUS = 500;
export const UNVISITED_ROOM_BONUS = 35;

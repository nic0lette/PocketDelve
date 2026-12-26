import type {
  ChestRewardBundle,
  DiceMode,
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
    shortDesc: 'Doubles +4 PWR & +1 Hull',
    desc: 'Doubles add +4 Ship Power and repair +1 Hull on Victory.',
    color: '#fb923c',
  },
  high_roller: {
    id: 'high_roller',
    name: 'Targeting Matrix',
    shortDesc: 'Each 5 or 6 adds +1 PWR',
    desc: 'Every die rolling 5 or 6 adds +1 Ship Power to your roll.',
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
    desc: 'Phase-scan past adjacent threats and slip past patrols & hazards (blocked by Pathkeepers).',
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
    shortDesc: '+2 Max Hull & repair 2',
    desc: 'Permanently gain +2 Max Hull (5 → 7) and immediately repair +2 Hull.',
    color: '#f472b6',
  },
  second_wind: {
    id: 'second_wind',
    name: 'Precision Reroute',
    shortDesc: 'Reroll 1 die (1×/star)',
    desc: 'Once per star, tap either die after a Stalemate or Defeat to reroll just that die.',
    color: '#60a5fa',
  },
  hazard_shielding: {
    id: 'hazard_shielding',
    name: 'Hazard Shielding',
    shortDesc: '0 Hull dmg vs Hazards',
    desc: 'Defeats against Cosmic Hazards (including Harvester Stage 2) deal 0 Hull damage.',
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
    shortDesc: '+2 PWR vs Str 12+',
    desc: 'Gain +2 Ship Power against Strength 12+ threats and Harvester Stages 2–3.',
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

export const COMBAT_TRINKET_IDS: TrinketId[] = ['vampire_fang', 'iron_buckler', 'dragonbane'];
export const UTILITY_TRINKET_IDS: TrinketId[] = ['scouts_lantern', 'golden_compass', 'merchant_charm'];

export interface DieSpec {
  sides: 4 | 6 | 8 | 10 | 12;
  flat: number;
  style: 'base' | 'steady' | 'volatile';
  label: string;
  rangeLabel: string;
  mean: number;
  color: string;
}

export const BASE_D6_SPEC: DieSpec = {
  sides: 6,
  flat: 0,
  style: 'base',
  label: 'd6',
  rangeLabel: '1–6',
  mean: 3.5,
  color: '#38bdf8',
};

/**
 * Variant B Dice Bays mapping (equal-mean Steady vs Volatile polyhedral bays):
 *   Tier 1 (mean 4.5): Ion Thruster = d4+2 (3–6) | Pulse Turret = d8 (1–8)
 *   Tier 2 (mean 5.5): Plasma Coil  = d6+2 (3–8) | Phase Cannon = d10 (1–10)
 *   Tier 3 (mean 6.5): Aegis Array  = d6+3 (4–9) | Nova Lance   = d12 (1–12)
 */
export function getWeaponDieSpec(weapon: Pick<Weapon, 'name' | 'tier'>): DieSpec {
  const isSteady =
    weapon.name === 'Ion Thruster' ||
    weapon.name === 'Plasma Coil' ||
    weapon.name === 'Aegis Array';
  if (!isSteady) {
    if (weapon.tier === 1) {
      return {
        sides: 8,
        flat: 0,
        style: 'volatile',
        label: 'd8',
        rangeLabel: '1–8',
        mean: 4.5,
        color: '#fb923c',
      };
    }
    if (weapon.tier === 2) {
      return {
        sides: 10,
        flat: 0,
        style: 'volatile',
        label: 'd10',
        rangeLabel: '1–10',
        mean: 5.5,
        color: '#f472b6',
      };
    }
    return {
      sides: 12,
      flat: 0,
      style: 'volatile',
      label: 'd12',
      rangeLabel: '1–12',
      mean: 6.5,
      color: '#fb7185',
    };
  }
  if (weapon.tier === 1) {
    return {
      sides: 4,
      flat: 2,
      style: 'steady',
      label: 'd4+2',
      rangeLabel: '3–6',
      mean: 4.5,
      color: '#2dd4bf',
    };
  }
  if (weapon.tier === 2) {
    return {
      sides: 6,
      flat: 2,
      style: 'steady',
      label: 'd6+2',
      rangeLabel: '3–8',
      mean: 5.5,
      color: '#34d399',
    };
  }
  return {
    sides: 6,
    flat: 3,
    style: 'steady',
    label: 'd6+3',
    rangeLabel: '4–9',
    mean: 6.5,
    color: '#38bdf8',
  };
}

export function getShipDiceSpecs(
  weapons: readonly Weapon[],
  diceMode: DiceMode = 'classic'
): [DieSpec, DieSpec] {
  if (diceMode !== 'dice_bays') return [BASE_D6_SPEC, BASE_D6_SPEC];
  return [
    weapons[0] ? getWeaponDieSpec(weapons[0]) : BASE_D6_SPEC,
    weapons[1] ? getWeaponDieSpec(weapons[1]) : BASE_D6_SPEC,
  ];
}

/**
 * Generalized Targeting Matrix high-face check (top ~1/3 of any die):
 * d4: 4 | d6: 5–6 | d8: 7–8 | d10: 8–10 | d12: 9–12.
 */
export function isTargetingMatrixHighFace(face: number, sides: number): boolean {
  return face > Math.floor((sides * 2) / 3);
}

export function formatWeaponStat(
  weapon: Pick<Weapon, 'name' | 'atk' | 'tier'>,
  diceMode: DiceMode = 'classic'
): string {
  if (diceMode === 'dice_bays') {
    const spec = getWeaponDieSpec(weapon);
    return `${spec.label} (${spec.style === 'steady' ? 'Steady' : 'Volatile'} ${spec.rangeLabel})`;
  }
  return `+${weapon.atk}`;
}

export function formatWeaponShort(
  weapon: Pick<Weapon, 'name' | 'atk' | 'tier'>,
  diceMode: DiceMode = 'classic'
): string {
  return diceMode === 'dice_bays' ? getWeaponDieSpec(weapon).label : `+${weapon.atk}`;
}

export interface HarvesterStageDef {
  stage: 0 | 1 | 2;
  name: string;
  shortName: string;
  baseStrength: number;
  damage: number;
  isHazard: boolean;
  subtitle: string;
}

export const HARVESTER_STAGES: readonly [HarvesterStageDef, HarvesterStageDef, HarvesterStageDef] = [
  {
    stage: 0,
    name: 'Outer Sensor Array',
    shortName: 'Sensor Array',
    baseStrength: 11,
    damage: 1,
    isHazard: false,
    subtitle: 'Stage 1/3 · Xnyx Perimeter',
  },
  {
    stage: 1,
    name: 'Accretion Shear',
    shortName: 'Accretion Shear',
    baseStrength: 13,
    damage: 2,
    isHazard: true,
    subtitle: 'Stage 2/3 · Cosmic Hazard (Brute-Forceable)',
  },
  {
    stage: 2,
    name: 'Singularity Aperture',
    shortName: 'Aperture',
    baseStrength: 15,
    damage: 2,
    isHazard: false,
    subtitle: 'Stage 3/3 · Event Horizon Breach',
  },
];

export interface MonsterTraitDef {
  id: 'heavy_hull' | 'ecm_dampener' | 'interdiction';
  name: string;
  shortLabel: string;
  desc: string;
  color: string;
}

export function getMonsterTrait(kind: MonsterKind): MonsterTraitDef | null {
  switch (kind) {
    case 'orc':
      return {
        id: 'heavy_hull',
        name: 'Heavy Hull',
        shortLabel: 'Heavy Hull',
        desc: 'Stalemates deal 1 Hull damage (unless Edge Calibration wins ties).',
        color: '#fb923c',
      };
    case 'shadow_knight':
      return {
        id: 'ecm_dampener',
        name: 'ECM Dampener',
        shortLabel: 'ECM',
        desc: 'Blocks +PWR combat consumables (Probability Core & Reactor Bleed still work).',
        color: '#c084fc',
      };
    case 'jailer':
      return {
        id: 'interdiction',
        name: 'Interdiction',
        shortLabel: 'Interdictor',
        desc: 'Blocks Cloaking Drive — cannot be slipped past while active.',
        color: '#facc15',
      };
    default:
      return null;
  }
}

export function getHarvesterStageStrength(stage: 0 | 1 | 2, severedTethers: number): number {
  const base = HARVESTER_STAGES[stage].baseStrength;
  if (stage === 2) {
    return Math.max(11, base - Math.min(2, Math.max(0, severedTethers)));
  }
  return base;
}

export function getEffectiveMonsterStrength(
  monster: Pick<Monster, 'strength' | 'targetLock'>
): number {
  const lock = Math.min(2, Math.max(0, monster.targetLock ?? 0));
  return Math.max(1, monster.strength - lock);
}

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
    strength: HARVESTER_STAGES[0].baseStrength,
    damage: HARVESTER_STAGES[0].damage,
    isBoss: true,
    isHazard: HARVESTER_STAGES[0].isHazard,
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

export function describeLoot(loot: LootDrop, diceMode: DiceMode = 'classic'): string {
  switch (loot.type) {
    case 'weapon': {
      const tag = formatWeaponShort(loot.weapon, diceMode);
      return loot.treasure
        ? `${loot.weapon.name} (${tag}) + ${loot.treasure}◆`
        : `${loot.weapon.name} (${tag})`;
    }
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

export function describeChestBundle(
  bundle: ChestRewardBundle,
  diceMode: DiceMode = 'classic'
): string {
  if (bundle.weapon) {
    return `${bundle.weapon.name} (${formatWeaponStat(bundle.weapon, diceMode)}) + ${bundle.treasure}◆`;
  }
  return bundle.label;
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
export const UNVISITED_ROOM_BONUS = 55;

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
  second_wind: {
    id: 'second_wind',
    name: 'Second Wind',
    shortDesc: 'Reroll 1× per fight',
    desc: 'Once per fight, reroll both dice after a Stalemate or Defeat.',
    color: '#60a5fa',
  },
  shadowstep: {
    id: 'shadowstep',
    name: 'Shadowstep',
    shortDesc: 'Slip past monsters',
    desc: 'Walk straight through living monster rooms to safe rooms beyond.',
    color: '#34d399',
  },
  blood_pact: {
    id: 'blood_pact',
    name: 'Blood Pact',
    shortDesc: '−1 HP → +3 ATK',
    desc: 'In combat (at 2+ HP), toggle −1 HP for +3 Attack.',
    color: '#f87171',
  },
  spellweave: {
    id: 'spellweave',
    name: 'Spellweave',
    shortDesc: '+1 slot + Firebolt & Banish',
    desc: 'Gain +1 Scroll slot (4 total) and receive Firebolt (+2) & Banish scrolls.',
    color: '#c084fc',
  },
  loaded_die: {
    id: 'loaded_die',
    name: 'Edge of Fortune',
    shortDesc: 'Stalemates win',
    desc: 'Matching a monster’s Strength counts as a Victory.',
    color: '#fbbf24',
  },
  twin_strike: {
    id: 'twin_strike',
    name: 'Twin Strike',
    shortDesc: 'Doubles +2 ATK',
    desc: 'Whenever both dice show the same number, add +2 Attack.',
    color: '#fb923c',
  },
  reroll_ones: {
    id: 'reroll_ones',
    name: 'Surefoot',
    shortDesc: 'Reroll any 1 once',
    desc: 'Any die rolling a 1 is automatically rerolled once.',
    color: '#2dd4bf',
  },
  high_roller: {
    id: 'high_roller',
    name: 'Keen Eye',
    shortDesc: 'Each 6 adds +1 ATK',
    desc: 'Every die that lands on 6 adds +1 Attack to your roll.',
    color: '#a3e635',
  },
  stalemate_strike: {
    id: 'stalemate_strike',
    name: 'Relentless',
    shortDesc: 'Reroll on Stalemate',
    desc: 'Once per fight, reroll both dice for free after a Stalemate.',
    color: '#38bdf8',
  },
  tough_hide: {
    id: 'tough_hide',
    name: 'Iron Resolve',
    shortDesc: '+1 Max HP & heal 2',
    desc: 'Permanently gain +1 Max HP and immediately heal +2 HP.',
    color: '#f472b6',
  },
};

export const ALL_SKILL_IDS: SkillId[] = Object.keys(SKILL_DEFS) as SkillId[];

export const SCROLL_DEFS: Record<ScrollKind, ScrollDef> = {
  firebolt: {
    kind: 'firebolt',
    name: 'Firebolt',
    shortLabel: '+2',
    bonus: 2,
    desc: 'Adds +2 to this combat roll.',
    usableInCombat: true,
    usableOutOfCombat: false,
    color: '#fb923c',
  },
  frost: {
    kind: 'frost',
    name: 'Frost Lance',
    shortLabel: '+3',
    bonus: 3,
    desc: 'Adds +3 to this combat roll.',
    usableInCombat: true,
    usableOutOfCombat: false,
    color: '#38bdf8',
  },
  charm: {
    kind: 'charm',
    name: 'Lucky Charm',
    shortLabel: 'RR',
    desc: 'Reroll both dice if you tie or lose (kept if first roll wins).',
    usableInCombat: true,
    usableOutOfCombat: false,
    color: '#facc15',
  },
  mend: {
    kind: 'mend',
    name: 'Mend',
    shortLabel: '+2HP',
    desc: 'Restore 2 HP outside combat.',
    usableInCombat: false,
    usableOutOfCombat: true,
    color: '#4ade80',
  },
  banish: {
    kind: 'banish',
    name: 'Banish',
    shortLabel: 'BAN',
    desc: 'Vanish any revealed non-boss monster from the dungeon (no loot dropped).',
    usableInCombat: false,
    usableOutOfCombat: true,
    color: '#c084fc',
  },
};

export const TRINKET_DEFS: Record<TrinketId, TrinketDef> = {
  vampire_fang: {
    id: 'vampire_fang',
    name: 'Vampire Fang',
    shortDesc: 'Heal 1 on Str 9+ kill',
    desc: 'Defeating a monster of Strength 9 or higher restores 1 HP.',
    color: '#ef4444',
  },
  iron_buckler: {
    id: 'iron_buckler',
    name: 'Iron Buckler',
    shortDesc: 'Block 1st loss (fountain recharge)',
    desc: 'Ignore damage from your next Defeat. Recharges when you drink a Fountain.',
    color: '#94a3b8',
  },
  scouts_lantern: {
    id: 'scouts_lantern',
    name: "Scout's Lantern",
    shortDesc: 'Reveal 2 tiles deep',
    desc: 'Doorway scouting reveals rooms up to 2 steps away.',
    color: '#fde047',
  },
  dragonbane: {
    id: 'dragonbane',
    name: 'Dragonbane Seal',
    shortDesc: '+2 ATK vs Str 10+',
    desc: 'Gain +2 Attack against Stone Golems, Shadow Knights, and the Vault Wyrm.',
    color: '#f43f5e',
  },
  golden_compass: {
    id: 'golden_compass',
    name: 'Golden Compass',
    shortDesc: 'Reveal Boss & Chests +100◆',
    desc: 'Immediately reveals the Boss Lair and every Locked Chest, plus 100 Treasure.',
    color: '#eab308',
  },
  merchant_charm: {
    id: 'merchant_charm',
    name: 'Merchant Charm',
    shortDesc: '+150◆ & Salvage pays +50◆',
    desc: 'Immediately gain 150 Treasure, and salvaging unwanted gear pays +50◆.',
    color: '#fbbf24',
  },
};

export const ALL_TRINKET_IDS: TrinketId[] = Object.keys(TRINKET_DEFS) as TrinketId[];

const WEAPON_NAMES: Record<1 | 2 | 3, string[]> = {
  1: ['Dagger', 'Shortsword'],
  2: ['Mace', 'Battleaxe'],
  3: ['Greatsword', 'Runeblade'],
};

export function makeWeapon(rng: Rng, tier: 1 | 2 | 3, id: string, preferredName?: string): Weapon {
  const name = preferredName ?? pick(rng, WEAPON_NAMES[tier]);
  return { id, name, atk: tier, tier };
}

export function makeScroll(kind: ScrollKind, id: string): ScrollItem {
  return { id, kind };
}

export const MONSTER_TEMPLATES: Record<MonsterKind, { name: string; strength: number; damage: number; isBoss: boolean }> = {
  rat: { name: 'Giant Rat', strength: 5, damage: 1, isBoss: false },
  spider: { name: 'Cave Spider', strength: 6, damage: 1, isBoss: false },
  skeleton: { name: 'Skeleton', strength: 8, damage: 1, isBoss: false },
  jailer: { name: 'Jailer', strength: 9, damage: 1, isBoss: false },
  orc: { name: 'Orc Raider', strength: 10, damage: 1, isBoss: false },
  mummy: { name: 'Mummy', strength: 10, damage: 1, isBoss: false },
  golem: { name: 'Stone Golem', strength: 12, damage: 2, isBoss: false },
  shadow_knight: { name: 'Shadow Knight', strength: 12, damage: 2, isBoss: false },
  boss: { name: 'Vault Wyrm', strength: 16, damage: 2, isBoss: true },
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
        loot = { type: 'weapon', weapon: makeWeapon(rng, 1, nextId(), 'Dagger') };
        break;
      case 'spider':
        loot = { type: 'scroll', scroll: makeScroll(pick(rng, ['firebolt', 'mend'] as const), nextId()) };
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
        loot = { type: 'weapon', weapon: makeWeapon(rng, 2, nextId(), 'Battleaxe') };
        break;
      case 'mummy':
        loot = {
          type: 'scroll',
          scroll: makeScroll(pick(rng, ['frost', 'banish', 'charm'] as const), nextId()),
        };
        break;
      case 'golem':
        loot = { type: 'weapon', weapon: makeWeapon(rng, 3, nextId(), 'Greatsword') };
        break;
      case 'shadow_knight':
        loot = { type: 'weapon', weapon: makeWeapon(rng, 3, nextId(), 'Runeblade'), treasure: 50 };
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
      return loot.treasure ? `${def.name} (${def.shortLabel}) + ${loot.treasure}◆` : `${def.name} (${def.shortLabel})`;
    }
    case 'key':
      return loot.treasure ? `Key + ${loot.treasure}◆` : 'Key';
    case 'treasure':
      return `${loot.amount}◆ Treasure`;
  }
}

export const SALVAGE_VALUE = 25;
export const MERCHANT_SALVAGE_VALUE = 50;
export const CHEST_SCORE_BONUS = 50;
export const UNUSED_FOUNTAIN_BONUS = 75;
export const REMAINING_HP_BONUS = 25;
export const BOSS_SCORE_BONUS = 500;
export const UNVISITED_ROOM_BONUS = 35;

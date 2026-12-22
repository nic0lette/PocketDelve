import type {
  ChestRewardBundle,
  HeroDef,
  HeroId,
  LootDrop,
  Monster,
  MonsterKind,
  ScrollDef,
  ScrollItem,
  ScrollKind,
  TrinketDef,
  TrinketId,
  Weapon,
} from './types';
import { pick, type Rng } from './rng';

export const HEROES: Record<HeroId, HeroDef> = {
  knight: {
    id: 'knight',
    name: 'Sir Rowan',
    title: 'Knight',
    powerName: 'Second Wind',
    powerDesc: 'Once per fight, reroll both dice if you tie or lose.',
    color: '#60a5fa',
    accent: '#bfdbfe',
    maxHp: 5,
    scrollSlots: 3,
    startingScrolls: [],
  },
  rogue: {
    id: 'rogue',
    name: 'Vex',
    title: 'Rogue',
    powerName: 'Shadowstep',
    powerDesc: 'Slip straight through living monsters to safe rooms beyond.',
    color: '#34d399',
    accent: '#a7f3d0',
    maxHp: 5,
    scrollSlots: 3,
    startingScrolls: [],
  },
  bloodmage: {
    id: 'bloodmage',
    name: 'Maren',
    title: 'Blood Mage',
    powerName: 'Blood Pact',
    powerDesc: 'In combat (at 2+ HP), spend 1 HP for +3 Attack.',
    color: '#f87171',
    accent: '#fecaca',
    maxHp: 5,
    scrollSlots: 3,
    startingScrolls: [],
  },
  arcanist: {
    id: 'arcanist',
    name: 'Lyra',
    title: 'Arcanist',
    powerName: 'Spellweave',
    powerDesc: '4 Scroll slots; starts with Firebolt (+2) & Blink.',
    color: '#c084fc',
    accent: '#e9d5ff',
    maxHp: 5,
    scrollSlots: 4,
    startingScrolls: ['firebolt', 'blink'],
  },
};

export const HERO_LIST: HeroDef[] = [
  HEROES.knight,
  HEROES.rogue,
  HEROES.bloodmage,
  HEROES.arcanist,
];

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
  blink: {
    kind: 'blink',
    name: 'Blink',
    shortLabel: 'TP',
    desc: 'Teleport to any revealed safe tile on the floor.',
    usableInCombat: false,
    usableOutOfCombat: true,
    color: '#a78bfa',
  },
};

export const TRINKET_DEFS: Record<TrinketId, TrinketDef> = {
  loaded_die: {
    id: 'loaded_die',
    name: 'Loaded Die',
    shortDesc: 'Ties count as wins',
    desc: 'Matching a monster’s Strength now defeats it instead of a standoff.',
    color: '#fbbf24',
  },
  twin_strike: {
    id: 'twin_strike',
    name: 'Twin Strike',
    shortDesc: 'Doubles add +2 ATK',
    desc: 'Whenever both dice show the same number, add +2 to your roll.',
    color: '#f97316',
  },
  vampire_fang: {
    id: 'vampire_fang',
    name: 'Vampire Fang',
    shortDesc: 'Heal 1 on Str 9+ kill',
    desc: 'Slaying a monster of Strength 9 or higher restores 1 HP.',
    color: '#ef4444',
  },
  iron_buckler: {
    id: 'iron_buckler',
    name: 'Iron Buckler',
    shortDesc: 'Block 1st loss (fountain recharge)',
    desc: 'Ignore damage from your next lost fight. Recharges when you drink a Fountain.',
    color: '#94a3b8',
  },
  scouts_lantern: {
    id: 'scouts_lantern',
    name: "Scout's Lantern",
    shortDesc: 'Reveal 2 tiles deep',
    desc: 'Doorway scouting now reveals rooms up to 2 steps away.',
    color: '#fde047',
  },
  dragonbane: {
    id: 'dragonbane',
    name: 'Dragonbane Seal',
    shortDesc: '+2 ATK vs Str 10+',
    desc: 'Gain +2 Attack against Stone Golems, Shadow Knights, and the Vault Wyrm.',
    color: '#f43f5e',
  },
  scroll_satchel: {
    id: 'scroll_satchel',
    name: 'Scroll Satchel',
    shortDesc: '+1 Scroll slot + Firebolt',
    desc: 'Permanently gain +1 Scroll slot and immediately receive a Firebolt scroll.',
    color: '#c084fc',
  },
  golden_compass: {
    id: 'golden_compass',
    name: 'Golden Compass',
    shortDesc: 'Reveal Boss & Chests +100◆',
    desc: 'Immediately reveals the Boss Lair and every Locked Chest, plus 100 Treasure.',
    color: '#eab308',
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
  skeleton: { name: 'Skeleton', strength: 7, damage: 1, isBoss: false },
  jailer: { name: 'Jailer', strength: 8, damage: 1, isBoss: false },
  orc: { name: 'Orc Raider', strength: 9, damage: 1, isBoss: false },
  mummy: { name: 'Mummy', strength: 9, damage: 1, isBoss: false },
  golem: { name: 'Stone Golem', strength: 11, damage: 1, isBoss: false },
  shadow_knight: { name: 'Shadow Knight', strength: 11, damage: 1, isBoss: false },
  boss: { name: 'Vault Wyrm', strength: 14, damage: 2, isBoss: true },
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
          scroll: makeScroll(pick(rng, ['frost', 'blink', 'charm'] as const), nextId()),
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
  const s2 = makeScroll(pick(rng, ['firebolt', 'mend', 'blink'] as const), nextId());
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
export const CHEST_SCORE_BONUS = 50;
export const UNUSED_FOUNTAIN_BONUS = 75;
export const REMAINING_HP_BONUS = 25;
export const BOSS_SCORE_BONUS = 500;

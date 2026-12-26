import type {
  CombatOdds,
  DiceMode,
  Monster,
  ScrollItem,
  SkillId,
  TrinketId,
  Weapon,
} from './types';
import {
  SCROLL_DEFS,
  getEffectiveMonsterStrength,
  getShipDiceSpecs,
  isTargetingMatrixHighFace,
  type DieSpec,
} from './content';

export type ThreatTier = 'safe' | 'favored' | 'even' | 'risky' | 'deadly';

export interface ThreatInfo {
  tier: ThreatTier;
  label: string;
  color: string;
}

export function getThreatTier(winPct: number): ThreatInfo {
  if (winPct >= 85) return { tier: 'safe', label: 'Safe', color: '#38bdf8' };
  if (winPct >= 65) return { tier: 'favored', label: 'Favored', color: '#34d399' };
  if (winPct >= 45) return { tier: 'even', label: 'Even', color: '#facc15' };
  if (winPct >= 20) return { tier: 'risky', label: 'Risky', color: '#fb923c' };
  return { tier: 'deadly', label: 'Deadly', color: '#f87171' };
}

export interface CombatOddsParams {
  monster: Pick<Monster, 'strength' | 'targetLock'> & Partial<Pick<Monster, 'kind' | 'isHazard'>>;
  weapons: readonly Weapon[];
  selectedScrolls: readonly ScrollItem[];
  skills: readonly SkillId[];
  trinkets: readonly TrinketId[];
  bloodPact: boolean;
  secondWindUsed?: boolean;
  diceMode?: DiceMode;
}

export function getWeaponsAtk(weapons: readonly Weapon[]): number {
  return weapons.reduce((sum, w) => sum + w.atk, 0);
}

export function isEcmBlockedMonster(
  monster: Partial<Pick<Monster, 'kind'>>
): boolean {
  return monster.kind === 'shadow_knight';
}

export function calculateBaseBonus(
  params: Pick<
    CombatOddsParams,
    'monster' | 'weapons' | 'selectedScrolls' | 'trinkets' | 'bloodPact' | 'diceMode'
  >
): number {
  const mode = params.diceMode ?? 'classic';
  let bonus = 0;
  if (mode === 'dice_bays') {
    const [d0, d1] = getShipDiceSpecs(params.weapons, mode);
    bonus += d0.flat + d1.flat;
  } else {
    bonus += getWeaponsAtk(params.weapons);
  }
  const ecmBlocked = isEcmBlockedMonster(params.monster);
  if (!ecmBlocked) {
    // At most 1 +PWR combat consumable applies per roll (use highest selected if somehow multiple)
    let bestScrollBonus = 0;
    for (const s of params.selectedScrolls) {
      const def = SCROLL_DEFS[s.kind];
      if (def.bonus && def.bonus > bestScrollBonus) {
        bestScrollBonus = def.bonus;
      }
    }
    bonus += bestScrollBonus;
  }
  if (params.bloodPact) bonus += 3;
  // Breach Amplifier applies against base/stage Str 12+ (Target Lock never cancels it)
  if (params.trinkets.includes('dragonbane') && params.monster.strength >= 12) {
    bonus += 2;
  }
  return bonus;
}

function normalizePercentages(winProb: number, tieProb: number, loseProb: number): [number, number, number] {
  const raw = [winProb * 100, tieProb * 100, loseProb * 100];
  const floored = raw.map((v) => Math.floor(v));
  const remainder = 100 - (floored[0] + floored[1] + floored[2]);
  const order = [0, 1, 2].sort((a, b) => raw[b] - floored[b] - (raw[a] - floored[a]));
  for (let i = 0; i < remainder; i++) {
    floored[order[i % 3]] += 1;
  }
  return [floored[0], floored[1], floored[2]];
}

type RollOutcome = 'win' | 'tie' | 'lose';

function dieFaceProb(face: number, sides: number, hasSurefoot: boolean): number {
  if (!hasSurefoot) return 1 / sides;
  return face === 1 ? 1 / (sides * sides) : (sides + 1) / (sides * sides);
}

function evalSinglePair(
  r0: number,
  r1: number,
  d0: DieSpec,
  d1: DieSpec,
  totalBonus: number,
  effectiveStrength: number,
  hasLoadedDie: boolean,
  hasTwinStrike: boolean,
  hasKeenEye: boolean
): {
  outcome: RollOutcome;
  total: number;
  doublesBonus: number;
  sixesBonus: number;
  isNaturalCrit: boolean;
} {
  const isNaturalCrit = r0 === d0.sides && r1 === d1.sides;
  const doublesBonus = hasTwinStrike && r0 === r1 ? 4 : 0;
  const sixesBonus = hasKeenEye
    ? (isTargetingMatrixHighFace(r0, d0.sides) ? 1 : 0) +
      (isTargetingMatrixHighFace(r1, d1.sides) ? 1 : 0)
    : 0;
  const total = r0 + r1 + totalBonus + doublesBonus + sixesBonus;
  const isWin =
    isNaturalCrit || (hasLoadedDie ? total >= effectiveStrength : total > effectiveStrength);
  const isTie = !isWin && !hasLoadedDie && total === effectiveStrength;
  return {
    outcome: isWin ? 'win' : isTie ? 'tie' : 'lose',
    total,
    doublesBonus,
    sixesBonus,
    isNaturalCrit,
  };
}

/**
 * Given a rolled non-winning pair (r0, r1), returns which die index (0 or 1)
 * maximizes Win probability (breaking ties by minimizing Loss probability)
 * when rerolled with 1-die Precision Reroute.
 */
export function chooseBestPrecisionDieIndex(
  dice: readonly [number, number],
  params: {
    effectiveStrength: number;
    appliedBonus: number;
    skills: readonly SkillId[];
    diceSpecs?: readonly [DieSpec, DieSpec];
  }
): 0 | 1 {
  const hasLoadedDie = params.skills.includes('loaded_die');
  const hasTwinStrike = params.skills.includes('twin_strike');
  const hasSurefoot = params.skills.includes('reroll_ones');
  const hasKeenEye = params.skills.includes('high_roller');
  const [d0, d1] = params.diceSpecs ?? getShipDiceSpecs([], 'classic');

  const scoreRerollIndex = (idx: 0 | 1): { win: number; lose: number } => {
    let win = 0;
    let lose = 0;
    const sides = idx === 0 ? d0.sides : d1.sides;
    for (let f = 1; f <= sides; f++) {
      const p = dieFaceProb(f, sides, hasSurefoot);
      const nr0 = idx === 0 ? f : dice[0];
      const nr1 = idx === 1 ? f : dice[1];
      const res = evalSinglePair(
        nr0,
        nr1,
        d0,
        d1,
        params.appliedBonus,
        params.effectiveStrength,
        hasLoadedDie,
        hasTwinStrike,
        hasKeenEye
      );
      if (res.outcome === 'win') win += p;
      else if (res.outcome === 'lose') lose += p;
    }
    return { win, lose };
  };

  const s0 = scoreRerollIndex(0);
  const s1 = scoreRerollIndex(1);
  if (Math.abs(s0.win - s1.win) > 1e-9) {
    return s0.win >= s1.win ? 0 : 1;
  }
  if (Math.abs(s0.lose - s1.lose) > 1e-9) {
    return s0.lose <= s1.lose ? 0 : 1;
  }
  return dice[0] <= dice[1] ? 0 : 1;
}

/**
 * Exact evaluation for both Classic 2d6 and Dice Bays (variable polyhedral dice),
 * including 1-die Precision Reroute and full 2-die Probability Core rerolls.
 */
export function calculateCombatOdds(params: CombatOddsParams): CombatOdds {
  const mode = params.diceMode ?? 'classic';
  const [d0, d1] = getShipDiceSpecs(params.weapons, mode);
  const hasLoadedDie = params.skills.includes('loaded_die');
  const hasTwinStrike = params.skills.includes('twin_strike');
  const hasSurefoot = params.skills.includes('reroll_ones');
  const hasKeenEye = params.skills.includes('high_roller');
  const totalBonus = calculateBaseBonus(params);
  const strength = getEffectiveMonsterStrength(params.monster);
  const totalCombos = d0.sides * d1.sides;
  const flatSum = d0.flat + d1.flat;

  const outcomes: RollOutcome[][] = [];
  let pWin1 = 0;
  let pTie1 = 0;
  let pLose1 = 0;
  let minRollNeeded: number | null = null;
  let possibleWinOutcomes = 0;
  let possibleTieOutcomes = 0;

  for (let r0 = 1; r0 <= d0.sides; r0++) {
    const row: RollOutcome[] = [];
    const p0 = dieFaceProb(r0, d0.sides, hasSurefoot);
    for (let r1 = 1; r1 <= d1.sides; r1++) {
      const prob = p0 * dieFaceProb(r1, d1.sides, hasSurefoot);
      const diceDisplaySum = r0 + r1 + flatSum;
      const res = evalSinglePair(
        r0,
        r1,
        d0,
        d1,
        totalBonus,
        strength,
        hasLoadedDie,
        hasTwinStrike,
        hasKeenEye
      );
      row.push(res.outcome);

      if (res.outcome === 'win') {
        pWin1 += prob;
        possibleWinOutcomes += 1;
        const wonWithoutSpecials =
          !res.isNaturalCrit && res.doublesBonus === 0 && res.sixesBonus === 0;
        if (wonWithoutSpecials && (minRollNeeded === null || diceDisplaySum < minRollNeeded)) {
          minRollNeeded = diceDisplaySum;
        }
      } else if (res.outcome === 'tie') {
        pTie1 += prob;
        possibleTieOutcomes += 1;
      } else {
        pLose1 += prob;
      }
    }
    outcomes.push(row);
  }

  // Fallback min roll needed if only bonus/crit rolls won
  if (minRollNeeded === null && possibleWinOutcomes > 0) {
    for (let r0 = 1; r0 <= d0.sides; r0++) {
      for (let r1 = 1; r1 <= d1.sides; r1++) {
        const diceDisplaySum = r0 + r1 + flatSum;
        if (
          outcomes[r0 - 1][r1 - 1] === 'win' &&
          (minRollNeeded === null || diceDisplaySum < minRollNeeded)
        ) {
          minRollNeeded = diceDisplaySum;
        }
      }
    }
  }

  const precisionAvailable = params.skills.includes('second_wind') && !params.secondWindUsed;
  const charmRerolls = params.selectedScrolls.filter((s) => s.kind === 'charm').length;

  const evalCharmsOnly = (charms: number): [number, number, number] => {
    if (charms <= 0) return [pWin1, pTie1, pLose1];
    const [rw, rt, rl] = evalCharmsOnly(charms - 1);
    const pNonWin = pTie1 + pLose1;
    return [pWin1 + pNonWin * rw, pNonWin * rt, pNonWin * rl];
  };

  let winProb: number;
  let tieProb: number;
  let loseProb: number;

  if (!precisionAvailable) {
    [winProb, tieProb, loseProb] = evalCharmsOnly(charmRerolls);
  } else {
    const [cw, ct, cl] = charmRerolls > 0 ? evalCharmsOnly(charmRerolls - 1) : [0, 0, 0];

    let w = 0;
    let t = 0;
    let l = 0;

    for (let r0 = 1; r0 <= d0.sides; r0++) {
      const p0 = dieFaceProb(r0, d0.sides, hasSurefoot);
      for (let r1 = 1; r1 <= d1.sides; r1++) {
        const pairProb = p0 * dieFaceProb(r1, d1.sides, hasSurefoot);
        if (outcomes[r0 - 1][r1 - 1] === 'win') {
          w += pairProb;
          continue;
        }

        const evalSingleDieReroll = (idx: 0 | 1): [number, number, number] => {
          let rw = 0;
          let rt = 0;
          let rl = 0;
          const sides = idx === 0 ? d0.sides : d1.sides;
          for (let f = 1; f <= sides; f++) {
            const p = dieFaceProb(f, sides, hasSurefoot);
            const out = idx === 0 ? outcomes[f - 1][r1 - 1] : outcomes[r0 - 1][f - 1];
            if (out === 'win') {
              rw += p;
            } else if (charmRerolls > 0) {
              rw += p * cw;
              rt += p * ct;
              rl += p * cl;
            } else if (out === 'tie') {
              rt += p;
            } else {
              rl += p;
            }
          }
          return [rw, rt, rl];
        };

        const r0Res = evalSingleDieReroll(0);
        const r1Res = evalSingleDieReroll(1);
        const best =
          r0Res[0] > r1Res[0] + 1e-9 ||
          (Math.abs(r0Res[0] - r1Res[0]) <= 1e-9 && r0Res[2] <= r1Res[2])
            ? r0Res
            : r1Res;

        w += pairProb * best[0];
        t += pairProb * best[1];
        l += pairProb * best[2];
      }
    }

    winProb = w;
    tieProb = t;
    loseProb = l;
  }

  const [winPct, tiePct, losePct] = normalizePercentages(winProb, tieProb, loseProb);

  return {
    winProb,
    tieProb,
    loseProb,
    winPct,
    tiePct,
    losePct,
    totalBonus,
    minRollNeeded,
    guaranteedWin: possibleWinOutcomes === totalCombos,
    guaranteedLoss: possibleWinOutcomes === 0 && possibleTieOutcomes === 0,
  };
}

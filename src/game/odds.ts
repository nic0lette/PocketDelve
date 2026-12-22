import type { CombatOdds, Monster, ScrollItem, SkillId, TrinketId, Weapon } from './types';
import { SCROLL_DEFS } from './content';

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
  monster: Pick<Monster, 'strength'>;
  weapons: readonly Weapon[];
  selectedScrolls: readonly ScrollItem[];
  skills: readonly SkillId[];
  trinkets: readonly TrinketId[];
  bloodPact: boolean;
  secondWindUsed?: boolean;
  relentlessUsed?: boolean;
}

export function getWeaponsAtk(weapons: readonly Weapon[]): number {
  return weapons.reduce((sum, w) => sum + w.atk, 0);
}

export function calculateBaseBonus(
  params: Pick<CombatOddsParams, 'monster' | 'weapons' | 'selectedScrolls' | 'trinkets' | 'bloodPact'>
): number {
  let bonus = getWeaponsAtk(params.weapons);
  for (const s of params.selectedScrolls) {
    const def = SCROLL_DEFS[s.kind];
    if (def.bonus) bonus += def.bonus;
  }
  if (params.bloodPact) bonus += 3;
  if (params.trinkets.includes('dragonbane') && params.monster.strength >= 10) {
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

/**
 * Exact recursive evaluation of reroll resources:
 * - generalRerolls: can reroll on any non-win (tie or lose)
 * - tieRerollAvailable: free reroll available only on a tie (Relentless)
 * Player uses free tie reroll on a tie first (saving general rerolls when possible),
 * and uses general rerolls on losses or remaining ties.
 */
function evalRerolls(
  pWin: number,
  pTie: number,
  pLose: number,
  generalRerolls: number,
  tieRerollAvailable: boolean
): [number, number, number] {
  if (generalRerolls <= 0 && !tieRerollAvailable) {
    return [pWin, pTie, pLose];
  }

  // On win: stop immediately
  let w = pWin;
  let t = 0;
  let l = 0;

  // On tie: spend tieReroll first if available; else spend a general reroll if available
  if (pTie > 0) {
    if (tieRerollAvailable) {
      const [rw, rt, rl] = evalRerolls(pWin, pTie, pLose, generalRerolls, false);
      w += pTie * rw;
      t += pTie * rt;
      l += pTie * rl;
    } else if (generalRerolls > 0) {
      const [rw, rt, rl] = evalRerolls(pWin, pTie, pLose, generalRerolls - 1, false);
      w += pTie * rw;
      t += pTie * rt;
      l += pTie * rl;
    } else {
      t += pTie;
    }
  }

  // On lose: spend a general reroll if available
  if (pLose > 0) {
    if (generalRerolls > 0) {
      const [rw, rt, rl] = evalRerolls(pWin, pTie, pLose, generalRerolls - 1, tieRerollAvailable);
      w += pLose * rw;
      t += pLose * rt;
      l += pLose * rl;
    } else {
      l += pLose;
    }
  }

  return [w, t, l];
}

export function calculateCombatOdds(params: CombatOddsParams): CombatOdds {
  const hasLoadedDie = params.skills.includes('loaded_die');
  const hasTwinStrike = params.skills.includes('twin_strike');
  const hasSurefoot = params.skills.includes('reroll_ones');
  const hasKeenEye = params.skills.includes('high_roller');
  const totalBonus = calculateBaseBonus(params);
  const strength = params.monster.strength;

  // Exact single-die probabilities (Surefoot rerolls a 1 once automatically)
  const dieProb = (face: number): number => {
    if (!hasSurefoot) return 1 / 6;
    return face === 1 ? 1 / 36 : 7 / 36;
  };

  let pWin1 = 0;
  let pTie1 = 0;
  let pLose1 = 0;
  let minRollNeeded: number | null = null;
  let possibleWinOutcomes = 0;
  let possibleTieOutcomes = 0;

  for (let d1 = 1; d1 <= 6; d1++) {
    for (let d2 = 1; d2 <= 6; d2++) {
      const prob = dieProb(d1) * dieProb(d2);
      const diceSum = d1 + d2;
      const doublesBonus = hasTwinStrike && d1 === d2 ? 2 : 0;
      const sixesBonus = hasKeenEye ? (d1 === 6 ? 1 : 0) + (d2 === 6 ? 1 : 0) : 0;
      const total = diceSum + totalBonus + doublesBonus + sixesBonus;
      const isWin = hasLoadedDie ? total >= strength : total > strength;
      const isTie = !hasLoadedDie && total === strength;

      if (isWin) {
        pWin1 += prob;
        possibleWinOutcomes += 1;
        if (doublesBonus === 0 && sixesBonus === 0 && (minRollNeeded === null || diceSum < minRollNeeded)) {
          minRollNeeded = diceSum;
        }
      } else if (isTie) {
        pTie1 += prob;
        possibleTieOutcomes += 1;
      } else {
        pLose1 += prob;
      }
    }
  }

  // Fallback min roll needed if only bonus-triggered rolls won
  if (minRollNeeded === null && possibleWinOutcomes > 0) {
    for (let d1 = 1; d1 <= 6; d1++) {
      for (let d2 = 1; d2 <= 6; d2++) {
        const doublesBonus = hasTwinStrike && d1 === d2 ? 2 : 0;
        const sixesBonus = hasKeenEye ? (d1 === 6 ? 1 : 0) + (d2 === 6 ? 1 : 0) : 0;
        const total = d1 + d2 + totalBonus + doublesBonus + sixesBonus;
        const isWin = hasLoadedDie ? total >= strength : total > strength;
        if (isWin && (minRollNeeded === null || d1 + d2 < minRollNeeded)) {
          minRollNeeded = d1 + d2;
        }
      }
    }
  }

  const secondWindAvailable = params.skills.includes('second_wind') && !params.secondWindUsed;
  const charmRerolls = params.selectedScrolls.filter((s) => s.kind === 'charm').length;
  const generalRerolls = (secondWindAvailable ? 1 : 0) + charmRerolls;
  const tieRerollAvailable =
    params.skills.includes('stalemate_strike') && !params.relentlessUsed && !hasLoadedDie;

  const [winProb, tieProb, loseProb] = evalRerolls(
    pWin1,
    pTie1,
    pLose1,
    generalRerolls,
    tieRerollAvailable
  );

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
    guaranteedWin: possibleWinOutcomes === 36,
    guaranteedLoss: possibleWinOutcomes === 0 && possibleTieOutcomes === 0,
  };
}

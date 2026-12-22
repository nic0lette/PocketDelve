import type { CombatOdds, Monster, ScrollItem, TrinketId, Weapon } from './types';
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
  trinkets: readonly TrinketId[];
  bloodPact: boolean;
  secondWindAvailable: boolean;
}

export function getWeaponsAtk(weapons: readonly Weapon[]): number {
  return weapons.reduce((sum, w) => sum + w.atk, 0);
}

export function calculateBaseBonus(params: Omit<CombatOddsParams, 'secondWindAvailable'>): number {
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
  let remainder = 100 - (floored[0] + floored[1] + floored[2]);
  const order = [0, 1, 2].sort((a, b) => raw[b] - floored[b] - (raw[a] - floored[a]));
  for (let i = 0; i < remainder; i++) {
    floored[order[i % 3]] += 1;
  }
  return [floored[0], floored[1], floored[2]];
}

export function calculateCombatOdds(params: CombatOddsParams): CombatOdds {
  const hasLoadedDie = params.trinkets.includes('loaded_die');
  const hasTwinStrike = params.trinkets.includes('twin_strike');
  const totalBonus = calculateBaseBonus(params);
  const strength = params.monster.strength;

  let wins = 0;
  let ties = 0;
  let losses = 0;
  let minRollNeeded: number | null = null;

  for (let d1 = 1; d1 <= 6; d1++) {
    for (let d2 = 1; d2 <= 6; d2++) {
      const diceSum = d1 + d2;
      const doublesBonus = hasTwinStrike && d1 === d2 ? 2 : 0;
      const total = diceSum + totalBonus + doublesBonus;
      const isWin = hasLoadedDie ? total >= strength : total > strength;
      const isTie = !hasLoadedDie && total === strength;

      if (isWin) {
        wins += 1;
        if (doublesBonus === 0 && (minRollNeeded === null || diceSum < minRollNeeded)) {
          minRollNeeded = diceSum;
        }
      } else if (isTie) {
        ties += 1;
      } else {
        losses += 1;
      }
    }
  }

  // Fallback min roll needed if only doubles won
  if (minRollNeeded === null && wins > 0) {
    for (let d1 = 1; d1 <= 6; d1++) {
      const total = d1 * 2 + totalBonus + (hasTwinStrike ? 2 : 0);
      const isWin = hasLoadedDie ? total >= strength : total > strength;
      if (isWin) {
        minRollNeeded = d1 * 2;
        break;
      }
    }
  }

  const pWin1 = wins / 36;
  const pTie1 = ties / 36;
  const pLose1 = losses / 36;
  const pNonWin1 = 1 - pWin1;

  const charmRerolls = params.selectedScrolls.filter((s) => s.kind === 'charm').length;
  const totalRerolls = (params.secondWindAvailable ? 1 : 0) + charmRerolls;

  // Player only rerolls if the previous roll was NOT a win.
  // So after (1 + totalRerolls) attempts:
  //   P(win)  = 1 - P(nonWin)^attempts
  //   P(tie)  = P(nonWin)^(attempts - 1) * P(tie1)
  //   P(lose) = P(nonWin)^(attempts - 1) * P(lose1)
  let winProb = pWin1;
  let tieProb = pTie1;
  let loseProb = pLose1;

  if (totalRerolls > 0) {
    const failBeforeLast = Math.pow(pNonWin1, totalRerolls);
    winProb = 1 - failBeforeLast * pNonWin1;
    tieProb = failBeforeLast * pTie1;
    loseProb = failBeforeLast * pLose1;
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
    guaranteedWin: wins === 36,
    guaranteedLoss: wins === 0 && ties === 0,
  };
}

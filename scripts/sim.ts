import { SKILL_DEFS } from '../src/game/content';
import { runSimulationBatch, type BotProfile } from '../src/game/simulator';

const RUN_COUNT = 300;
const seeds = Array.from({ length: RUN_COUNT }, (_, i) => 10000 + i);
const profiles: BotProfile[] = ['cautious', 'balanced', 'rush'];

console.log(
  `\nPocket Delve Balance Simulator (${RUN_COUNT} seeds × ${profiles.length} profiles = ${RUN_COUNT * profiles.length} runs)\n`
);
console.log(
  '| Profile  | Win % | Boss Fight % | Boss Win % | Avg Rooms (W) | Avg Score (W) | Unvisited (W) | Avg Fntn | Avg Chests | Deaths (E/M/El/B) |'
);
console.log(
  '| :---     | :---: | :---:        | :---:      | :---:         | :---:         | :---:         | :---:    | :---:      | :---:             |'
);

let balSummary = null;
for (const profile of profiles) {
  const s = runSimulationBatch(seeds, profile);
  if (profile === 'balanced') balSummary = s;
  const d = s.deathBreakdown;
  const deathStr = `${d.early}/${d.mid}/${d.elite}/${d.boss}`;
  console.log(
    `| ${profile.padEnd(8)} | ${(s.winRate * 100).toFixed(1).padStart(4)}% | ${(s.bossFoughtPct * 100).toFixed(1).padStart(11)}% | ${(s.bossKillRateWhenFought * 100).toFixed(1).padStart(9)}% | ${s.avgRoomsWin.toFixed(1).padStart(13)} | ${Math.round(s.avgScoreWin).toString().padStart(13)} | ${Math.round(s.avgUnvisitedBonusWin).toString().padStart(13)} | ${s.avgFountainsUsed.toFixed(2).padStart(8)} | ${s.avgChestsOpened.toFixed(2).padStart(10)} | ${deathStr.padStart(17)} |`
  );
}

if (balSummary) {
  console.log('\nBalanced Profile — Skill Win Rates:');
  for (const st of balSummary.skillStats) {
    console.log(
      `  ${SKILL_DEFS[st.skill].name.padEnd(18)} ${(st.winRate * 100).toFixed(1).padStart(5)}%  (${st.wins}/${st.picks} picks)`
    );
  }
}
console.log('');

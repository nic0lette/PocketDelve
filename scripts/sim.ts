import { SKILL_DEFS } from '../src/game/content';
import { runSimulationBatch, type BotProfile } from '../src/game/simulator';

const RUN_COUNT = 300;
const seeds = Array.from({ length: RUN_COUNT }, (_, i) => 10000 + i);
const profiles: BotProfile[] = ['cautious', 'balanced', 'rush'];

console.log(`\nPocket Delve Balance Simulator (${RUN_COUNT} seeds × ${profiles.length} profiles = ${RUN_COUNT * profiles.length} runs)\n`);
console.log(
  '| Profile  | Win % | Avg Rooms (W) | Avg Score (W) | Max Score | Book1 % | Avg Books | Avg Chests | Avg Fntn | Timeouts |'
);
console.log(
  '| :---     | :---: | :---:         | :---:         | :---:     | :---:   | :---:     | :---:      | :---:    | :---:    |'
);

for (const profile of profiles) {
  const s = runSimulationBatch(seeds, profile);
  console.log(
    `| ${profile.padEnd(8)} | ${(s.winRate * 100).toFixed(1).padStart(4)}% | ${s.avgRoomsWin.toFixed(1).padStart(13)} | ${Math.round(s.avgScoreWin).toString().padStart(13)} | ${s.maxScoreWin.toString().padStart(9)} | ${(s.book1FoundPct * 100).toFixed(0).padStart(6)}% | ${s.avgBooksRead.toFixed(2).padStart(9)} | ${s.avgChestsOpened.toFixed(2).padStart(10)} | ${s.avgFountainsUsed.toFixed(2).padStart(8)} | ${s.timeouts.toString().padStart(8)} |`
  );
}

console.log('\nBalanced Profile — Skill Win Rates:');
const bal = runSimulationBatch(seeds, 'balanced');
for (const st of bal.skillStats) {
  console.log(
    `  ${SKILL_DEFS[st.skill].name.padEnd(18)} ${(st.winRate * 100).toFixed(1).padStart(5)}%  (${st.wins}/${st.picks} picks)`
  );
}
console.log('');

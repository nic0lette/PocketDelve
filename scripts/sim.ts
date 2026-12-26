import { SKILL_DEFS } from '../src/game/content';
import { runSimulationBatch, type BotProfile } from '../src/game/simulator';

const RUN_COUNT = 300;
const seeds = Array.from({ length: RUN_COUNT }, (_, i) => 10000 + i);
const profiles: BotProfile[] = ['cautious', 'balanced', 'rush'];
const summaries = profiles.map((p) => runSimulationBatch(seeds, p));

console.log(
  `\nEvent Horizon Hex Galaxy Simulator — 46 stars (${RUN_COUNT} seeds × ${profiles.length} profiles = ${RUN_COUNT * profiles.length} runs)\n`
);

console.log('Wayfinding (Outer Rim -> Mid Rim -> Galactic Core, zero cheating):');
console.log(
  '| Profile  | Mid %  | Stars→Mid  | Core % | Stars→Core | Harv Spot %| Stars→Harv | Avg Stars (W)/46 | Timeouts |'
);
console.log(
  '| :---     | :---:  | :---:      | :---:  | :---:      | :---:      | :---:      | :---:            | :---:    |'
);
for (const s of summaries) {
  console.log(
    `| ${s.profile.padEnd(8)} | ${(s.reachedMountainsPct * 100).toFixed(0).padStart(5)}% | ${s.avgRoomsToMountains.toFixed(1).padStart(10)} | ${(s.reachedLavaPct * 100).toFixed(0).padStart(5)}% | ${s.avgRoomsToLava.toFixed(1).padStart(10)} | ${(s.bossSpottedPct * 100).toFixed(0).padStart(10)}% | ${s.avgRoomsToBossSpot.toFixed(1).padStart(10)} | ${s.avgRoomsWin.toFixed(1).padStart(16)} | ${s.timeouts.toString().padStart(8)} |`
  );
}

console.log('\nBalance & Scoring:');
console.log(
  '| Profile  | Win % | Harv Win % | Avg Score (W) | Unvisited (W) | Tethers | Avg Outp | Avg Vaults | Avg Mono  | Deaths (E/M/El/B) |'
);
console.log(
  '| :---     | :---: | :---:      | :---:         | :---:         | :---:   | :---:    | :---:      | :---:     | :---:             |'
);
for (const s of summaries) {
  const d = s.deathBreakdown;
  const deathStr = `${d.early}/${d.mid}/${d.elite}/${d.boss}`;
  console.log(
    `| ${s.profile.padEnd(8)} | ${(s.winRate * 100).toFixed(1).padStart(4)}% | ${(s.bossKillRateWhenFought * 100).toFixed(1).padStart(9)}% | ${Math.round(s.avgScoreWin).toString().padStart(13)} | ${Math.round(s.avgUnvisitedBonusWin).toString().padStart(13)} | ${s.avgTethersSevered.toFixed(2).padStart(7)} | ${s.avgFountainsUsed.toFixed(2).padStart(8)} | ${s.avgChestsOpened.toFixed(2).padStart(10)} | ${s.avgBooksRead.toFixed(2).padStart(9)} | ${deathStr.padStart(17)} |`
  );
}

const bal = summaries.find((s) => s.profile === 'balanced');
if (bal) {
  console.log('\nBalanced Profile — Subsystem Win Rates:');
  for (const st of bal.skillStats) {
    console.log(
      `  ${SKILL_DEFS[st.skill].name.padEnd(22)} ${(st.winRate * 100).toFixed(1).padStart(5)}%  (${st.wins}/${st.picks} picks)`
    );
  }
}
console.log('');

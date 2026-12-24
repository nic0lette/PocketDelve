import React, { useEffect, useRef, useState } from 'react';
import { ActionModals } from './components/ActionModals';
import { CombatSheet } from './components/CombatSheet';
import { DungeonBoard } from './components/DungeonBoard';
import { HeroSelect } from './components/HeroSelect';
import { LoadoutBar } from './components/LoadoutBar';
import { RoomStrip } from './components/RoomStrip';
import { TopBar } from './components/TopBar';
import {
  acceptCombatResult,
  cancelBanishMode,
  chooseBookSkill,
  closeCombat,
  createInitialState,
  dismissModal,
  dismissToast,
  drinkFountain,
  equipOrSwapLoot,
  executeBanish,
  leaveLootOnFloor,
  loadPersistedStats,
  moveToSafeTile,
  openBookModal,
  openChestChoice,
  openChestModal,
  openCombat,
  openRulesModal,
  pickUpFloorLoot,
  recordRunResult,
  rerollCombat,
  rollCombat,
  salvageFloorLoot,
  salvageLoot,
  setAutoUpgradeWeapons,
  startBanishMode,
  toggleBloodPact,
  toggleCombatScroll,
  useMendScroll,
  warpThroughPortal,
} from './game/engine';
import {
  DIR_OFFSET,
  toTileKey,
  type Direction,
  type GameState,
  type PersistedStats,
} from './game/types';

export const App: React.FC = () => {
  const [persisted, setPersisted] = useState<PersistedStats>(() => loadPersistedStats());
  const [state, setState] = useState<GameState | null>(null);
  const [shaking, setShaking] = useState(false);
  const recordedSeedRef = useRef<number | null>(null);
  const lastShakeLossRef = useRef<number>(0);
  const shakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
    };
  }, []);

  const combatPhase = state?.combat?.phase;
  const combatOutcome = state?.combat?.outcome;
  const fightsLost = state?.stats.fightsLost ?? 0;
  useEffect(() => {
    if (!state) {
      lastShakeLossRef.current = 0;
      setShaking(false);
      return;
    }
    if (
      combatPhase === 'resolved' &&
      combatOutcome === 'lose' &&
      fightsLost > lastShakeLossRef.current
    ) {
      lastShakeLossRef.current = fightsLost;
      setShaking(true);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = window.setTimeout(() => {
        setShaking(false);
        shakeTimerRef.current = null;
      }, 400);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [combatPhase, combatOutcome, fightsLost]);

  // Persist stats once per finished run
  useEffect(() => {
    if (!state) return;
    if ((state.phase === 'victory' || state.phase === 'defeat') && state.score) {
      if (recordedSeedRef.current !== state.seed) {
        recordedSeedRef.current = state.seed;
        const updated = recordRunResult(
          state.phase === 'victory',
          state.score.total,
          state.score.roomsVisited
        );
        setPersisted(updated);
      }
    }
  }, [state]);

  // Auto-dismiss toasts after 2.6s
  useEffect(() => {
    if (!state || state.toasts.length === 0) return;
    const latest = state.toasts[0];
    const timer = window.setTimeout(() => {
      setState((prev) => (prev ? dismissToast(prev, latest.id) : prev));
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [state?.toasts]);

  // Optional desktop keyboard arrows/WASD for moving 1 tile
  useEffect(() => {
    if (!state || state.phase !== 'playing' || state.combat || state.modal.type !== 'none') return;
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, Direction> = {
        ArrowUp: 'N',
        w: 'N',
        W: 'N',
        ArrowRight: 'E',
        d: 'E',
        D: 'E',
        ArrowDown: 'S',
        s: 'S',
        S: 'S',
        ArrowLeft: 'W',
        a: 'W',
        A: 'W',
      };
      const dir = map[e.key];
      if (!dir) return;
      const cur = state.tiles[state.heroKey];
      if (!cur || !cur.doors[dir]) return;
      const targetKey = toTileKey(cur.x + DIR_OFFSET[dir].x, cur.y + DIR_OFFSET[dir].y);
      const target = state.tiles[targetKey];
      if (!target || !target.revealed) return;
      if (target.monster?.alive) {
        setState((prev) => (prev ? openCombat(prev, targetKey) : prev));
      } else {
        setState((prev) => (prev ? moveToSafeTile(prev, targetKey) : prev));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state]);

  const startRun = (seed?: number) => {
    recordedSeedRef.current = null;
    lastShakeLossRef.current = 0;
    setShaking(false);
    setState(createInitialState(seed));
  };

  if (!state) {
    return (
      <div className="app-shell">
        <HeroSelect stats={persisted} onStart={startRun} />
      </div>
    );
  }

  return (
    <div className={`app-shell ${shaking ? 'screen-shake' : ''}`}>
      <TopBar
        state={state}
        onOpenRules={() => setState((prev) => (prev ? openRulesModal(prev) : prev))}
        onRestart={() => setState(null)}
      />

      <DungeonBoard
        state={state}
        onTapSafeTile={(k) => setState((prev) => (prev ? moveToSafeTile(prev, k) : prev))}
        onTapMonsterTile={(k) => setState((prev) => (prev ? openCombat(prev, k) : prev))}
        onBanishMonsterTile={(k) => setState((prev) => (prev ? executeBanish(prev, k) : prev))}
        onCancelBanish={() => setState((prev) => (prev ? cancelBanishMode(prev) : prev))}
      />

      {state.toasts.length > 0 && (
        <div
          className={`toast-stack ${state.banishMode ? 'below-banner' : ''}`}
          aria-live="polite"
        >
          {state.toasts.map((t) => (
            <div key={t.id} className={`toast ${t.tone}`}>
              {t.text}
            </div>
          ))}
        </div>
      )}

      <RoomStrip
        state={state}
        onDrinkFountain={() => setState((prev) => (prev ? drinkFountain(prev) : prev))}
        onOpenChest={() => setState((prev) => (prev ? openChestModal(prev) : prev))}
        onOpenBook={() => setState((prev) => (prev ? openBookModal(prev) : prev))}
        onWarpPortal={(destKey) => setState((prev) => (prev ? warpThroughPortal(prev, destKey) : prev))}
        onTakeFloorLoot={(tileKey, idx) =>
          setState((prev) => (prev ? pickUpFloorLoot(prev, tileKey, idx) : prev))
        }
        onSalvageFloorLoot={(tileKey, idx) =>
          setState((prev) => (prev ? salvageFloorLoot(prev, tileKey, idx) : prev))
        }
      />

      <LoadoutBar
        state={state}
        onUseMend={() => setState((prev) => (prev ? useMendScroll(prev) : prev))}
        onToggleBanish={() => setState((prev) => (prev ? startBanishMode(prev) : prev))}
      />

      <CombatSheet
        state={state}
        onToggleScroll={(id) => setState((prev) => (prev ? toggleCombatScroll(prev, id) : prev))}
        onToggleBloodPact={() => setState((prev) => (prev ? toggleBloodPact(prev) : prev))}
        onRoll={() => setState((prev) => (prev ? rollCombat(prev) : prev))}
        onReroll={(src) => setState((prev) => (prev ? rerollCombat(prev, src) : prev))}
        onAcceptResult={() => setState((prev) => (prev ? acceptCombatResult(prev) : prev))}
        onClose={() => setState((prev) => (prev ? closeCombat(prev) : prev))}
      />

      <ActionModals
        state={state}
        onChestChoice={(choice) => setState((prev) => (prev ? openChestChoice(prev, choice) : prev))}
        onChooseBookSkill={(skillId) =>
          setState((prev) => (prev ? chooseBookSkill(prev, skillId) : prev))
        }
        onSwapLoot={(idx) => setState((prev) => (prev ? equipOrSwapLoot(prev, idx) : prev))}
        onSalvageLoot={() => setState((prev) => (prev ? salvageLoot(prev) : prev))}
        onLeaveLoot={() => setState((prev) => (prev ? leaveLootOnFloor(prev) : prev))}
        onToggleAutoUpgrade={() =>
          setState((prev) => (prev ? setAutoUpgradeWeapons(prev, !prev.autoUpgradeWeapons) : prev))
        }
        onDismiss={() => setState((prev) => (prev ? dismissModal(prev) : prev))}
        onPlayAgain={() => startRun()}
        onMenu={() => setState(null)}
      />
    </div>
  );
};

export default App;

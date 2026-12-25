import React, { useEffect, useRef, useState } from 'react';
import { ActionModals } from './components/ActionModals';
import { CombatSheet } from './components/CombatSheet';
import { DungeonBoard } from './components/DungeonBoard';
import { HeroSelect, type SavedRunSummary } from './components/HeroSelect';
import { LoadoutBar } from './components/LoadoutBar';
import { RoomStrip } from './components/RoomStrip';
import { ShipShowcase } from './components/ShipShowcase';
import { TopBar } from './components/TopBar';
import {
  acceptCombatResult,
  cancelBanishMode,
  chooseBookSkill,
  clearActiveRun,
  closeCombat,
  createInitialState,
  dismissModal,
  dismissToast,
  drinkFountain,
  equipOrSwapLoot,
  executeBanish,
  hailUsedOutpost,
  leaveLootOnFloor,
  loadActiveRun,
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
  saveActiveRun,
  setAutoUpgradeWeapons,
  startBanishMode,
  toggleBloodPact,
  toggleCombatScroll,
  useMendScroll,
  warpThroughPortal,
} from './game/engine';
import type { GameState, PersistedStats } from './game/types';
import { registerServiceWorker } from './pwa';

function summarizeRun(run: GameState | null): SavedRunSummary | null {
  if (!run || run.phase !== 'playing') return null;
  const tiles = Object.values(run.tiles);
  return {
    seed: run.seed,
    macroName: run.macroName,
    visitedCount: tiles.filter((t) => t.visited).length,
    totalCount: tiles.length,
    hp: run.hp,
    maxHp: run.maxHp,
  };
}

function isShipShowcaseUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    new URLSearchParams(window.location.search).has('ships') ||
    window.location.hash === '#ships'
  );
}

export const App: React.FC = () => {
  const [persisted, setPersisted] = useState<PersistedStats>(() => loadPersistedStats());
  const [state, setState] = useState<GameState | null>(() => loadActiveRun());
  const [savedSummary, setSavedSummary] = useState<SavedRunSummary | null>(() =>
    summarizeRun(loadActiveRun())
  );
  const [showShipShowcase, setShowShipShowcase] = useState<boolean>(() => isShipShowcaseUrl());
  const [updateHandler, setUpdateHandler] = useState<(() => void) | null>(null);
  const [shaking, setShaking] = useState(false);

  const stateRef = useRef<GameState | null>(state);
  const recordedSeedRef = useRef<number | null>(null);
  const lastShakeLossRef = useRef<number>(0);
  const shakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onHash = () => setShowShipShowcase(isShipShowcaseUrl());
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
    };
  }, []);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
    };
  }, []);

  // Register offline-first Service Worker (production / HTTPS / localhost)
  useEffect(() => {
    return registerServiceWorker((applyUpdate) => {
      setUpdateHandler(() => applyUpdate);
    });
  }, []);

  // Auto-save active run to localStorage on every change
  useEffect(() => {
    if (!state) return;
    if (state.phase === 'playing') {
      saveActiveRun(state);
    } else {
      clearActiveRun();
      setSavedSummary(null);
    }
  }, [state]);

  // Flush active run synchronously right before mobile tab suspension
  useEffect(() => {
    const flush = () => {
      const cur = stateRef.current;
      if (cur && cur.phase === 'playing') {
        saveActiveRun(cur);
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', flush);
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

  // Escape cancels Jammer mode or dismisses open non-combat modal
  useEffect(() => {
    if (!state) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (state.banishMode) {
        setState((prev) => (prev ? cancelBanishMode(prev) : prev));
      } else if (state.modal.type !== 'none') {
        setState((prev) => (prev ? dismissModal(prev) : prev));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state]);

  const startRun = (seed?: number) => {
    recordedSeedRef.current = null;
    lastShakeLossRef.current = 0;
    setShaking(false);
    const fresh = createInitialState(seed);
    saveActiveRun(fresh);
    setSavedSummary(summarizeRun(fresh));
    setState(fresh);
  };

  const returnToMenu = () => {
    const cur = stateRef.current;
    if (cur && cur.phase === 'playing') {
      saveActiveRun(cur);
      setSavedSummary(summarizeRun(cur));
    } else {
      clearActiveRun();
      setSavedSummary(null);
    }
    setState(null);
  };

  const resumeSavedRun = () => {
    const loaded = loadActiveRun();
    if (loaded) {
      setState(loaded);
    } else {
      setSavedSummary(null);
    }
  };

  const updateBanner = updateHandler ? (
    <div className="update-banner" role="status" aria-live="polite">
      <span>Update available</span>
      <div className="update-banner-actions">
        <button className="update-banner-btn" onClick={updateHandler}>
          Reload
        </button>
        <button
          className="update-banner-close"
          onClick={() => setUpdateHandler(null)}
          aria-label="Dismiss update notification"
        >
          ×
        </button>
      </div>
    </div>
  ) : null;

  const openShipShowcase = () => {
    setShowShipShowcase(true);
    window.location.hash = 'ships';
  };

  const closeShipShowcase = () => {
    setShowShipShowcase(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('ships');
    url.hash = '';
    window.history.replaceState(null, '', url.pathname + url.search);
  };

  if (showShipShowcase) {
    return (
      <div className="app-shell">
        {updateBanner}
        <ShipShowcase onBack={closeShipShowcase} />
      </div>
    );
  }

  if (!state) {
    return (
      <div className="app-shell">
        {updateBanner}
        <HeroSelect
          stats={persisted}
          savedRun={savedSummary}
          onResume={resumeSavedRun}
          onStart={startRun}
          onOpenShipShowcase={openShipShowcase}
        />
      </div>
    );
  }

  return (
    <div className={`app-shell ${shaking ? 'screen-shake' : ''}`}>
      <TopBar
        state={state}
        onOpenRules={() => setState((prev) => (prev ? openRulesModal(prev) : prev))}
        onRestart={returnToMenu}
      />

      {updateBanner}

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
        onHailOutpost={() => setState((prev) => (prev ? hailUsedOutpost(prev) : prev))}
        onOpenChest={() => setState((prev) => (prev ? openChestModal(prev) : prev))}
        onOpenBook={() => setState((prev) => (prev ? openBookModal(prev) : prev))}
        onWarpPortal={(destKey) =>
          setState((prev) => (prev ? warpThroughPortal(prev, destKey) : prev))
        }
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
        onChestChoice={(choice) =>
          setState((prev) => (prev ? openChestChoice(prev, choice) : prev))
        }
        onChooseBookSkill={(skillId) =>
          setState((prev) => (prev ? chooseBookSkill(prev, skillId) : prev))
        }
        onSwapLoot={(idx) => setState((prev) => (prev ? equipOrSwapLoot(prev, idx) : prev))}
        onSalvageLoot={() => setState((prev) => (prev ? salvageLoot(prev) : prev))}
        onLeaveLoot={() => setState((prev) => (prev ? leaveLootOnFloor(prev) : prev))}
        onToggleAutoUpgrade={() =>
          setState((prev) =>
            prev ? setAutoUpgradeWeapons(prev, !prev.autoUpgradeWeapons) : prev
          )
        }
        onDismiss={() => setState((prev) => (prev ? dismissModal(prev) : prev))}
        onPlayAgain={() => startRun()}
        onMenu={returnToMenu}
      />
    </div>
  );
};

export default App;

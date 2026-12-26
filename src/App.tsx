import React, { useEffect, useRef, useState } from 'react';
import { ActionModals } from './components/ActionModals';
import { CombatSheet } from './components/CombatSheet';
import { DungeonBoard } from './components/DungeonBoard';
import { HeroSelect, type SavedRunSummary } from './components/HeroSelect';
import { LoadoutBar } from './components/LoadoutBar';
import { RoomStrip } from './components/RoomStrip';
import { ShipShowcase } from './components/ShipShowcase';
import { TopBar } from './components/TopBar';
import { setAudioEnabled, sfx } from './game/audio';
import {
  acceptCombatResult,
  advanceGauntletStage,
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
  loadSettings,
  moveToSafeTile,
  openBookModal,
  openChestChoice,
  openChestModal,
  openCombat,
  openRulesModal,
  pickUpFloorLoot,
  recordRunResult,
  rerollCombat,
  retryGauntletStage,
  rollCombat,
  salvageFloorLoot,
  salvageLoot,
  saveActiveRun,
  setAutoUpgradeWeapons,
  setShowExactOdds,
  setSoundSetting,
  startBanishMode,
  toggleBloodPact,
  toggleCombatScroll,
  useMendScroll,
  warpThroughPortal,
} from './game/engine';
import type { DiceMode, GameState, PersistedStats, TileKey } from './game/types';
import { registerServiceWorker } from './pwa';

function summarizeRun(run: GameState | null): SavedRunSummary | null {
  if (!run || run.phase !== 'playing') return null;
  const tiles = Object.values(run.tiles);
  return {
    seed: run.seed,
    macroName: run.macroName,
    diceMode: run.diceMode === 'dice_bays' ? 'dice_bays' : 'classic',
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

function getInitialUrlSeed(): number | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('seed');
  if (!raw) return null;
  const parsed = parseInt(raw.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function getInitialUrlMode(): DiceMode | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('mode');
  if (raw === 'dice' || raw === 'dice_bays') return 'dice_bays';
  if (raw === 'classic') return 'classic';
  return null;
}

export const App: React.FC = () => {
  const [initialSeed] = useState<number | null>(() => getInitialUrlSeed());
  const [selectedMode, setSelectedMode] = useState<DiceMode>(() => {
    const urlMode = getInitialUrlMode();
    if (urlMode) return urlMode;
    const saved = loadActiveRun();
    return saved?.diceMode === 'dice_bays' ? 'dice_bays' : 'classic';
  });
  const [persisted, setPersisted] = useState<PersistedStats>(() => loadPersistedStats());
  const [prevPersisted, setPrevPersisted] = useState<PersistedStats>(() => loadPersistedStats());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSettings().soundEnabled);
  // If user opened a shared ?seed= or ?mode= link, show title screen pre-filled with that seed/mode
  const [state, setState] = useState<GameState | null>(() =>
    getInitialUrlSeed() !== null || getInitialUrlMode() !== null ? null : loadActiveRun()
  );
  const [savedSummary, setSavedSummary] = useState<SavedRunSummary | null>(() =>
    summarizeRun(loadActiveRun())
  );
  const [showShipShowcase, setShowShipShowcase] = useState<boolean>(() => isShipShowcaseUrl());
  const [updateHandler, setUpdateHandler] = useState<(() => void) | null>(null);
  const [shaking, setShaking] = useState(false);
  const [inspectMode, setInspectMode] = useState(false);
  const [focusTarget, setFocusTarget] = useState<{ key: TileKey; nonce: number } | null>(null);

  const stateRef = useRef<GameState | null>(state);
  const recordedSeedRef = useRef<number | null>(null);
  const lastDamageTakenRef = useRef<number>(state?.stats.damageTaken ?? 0);
  const shakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setAudioEnabled(soundEnabled);
  }, [soundEnabled]);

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

  // Trigger screen shake whenever Hull takes damage (combat breach, hazard damage, or Reactor Bleed)
  const damageTaken = state?.stats.damageTaken ?? 0;
  useEffect(() => {
    if (!state) {
      lastDamageTakenRef.current = 0;
      setShaking(false);
      return;
    }
    if (damageTaken > lastDamageTakenRef.current) {
      lastDamageTakenRef.current = damageTaken;
      setShaking(true);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = window.setTimeout(() => {
        setShaking(false);
        shakeTimerRef.current = null;
      }, 400);
    } else if (damageTaken < lastDamageTakenRef.current) {
      lastDamageTakenRef.current = damageTaken;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [damageTaken, state === null]);

  // Persist stats once per finished run (snapshot pre-run bests first for debrief record badges)
  useEffect(() => {
    if (!state) return;
    if ((state.phase === 'victory' || state.phase === 'defeat') && state.score) {
      if (recordedSeedRef.current !== state.seed) {
        recordedSeedRef.current = state.seed;
        setPrevPersisted(persisted);
        const updated = recordRunResult(
          state.phase === 'victory',
          state.score.total,
          state.score.roomsVisited
        );
        setPersisted(updated);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Auto-dismiss toasts after 3.8s
  useEffect(() => {
    if (!state || state.toasts.length === 0) return;
    const latest = state.toasts[0];
    const timer = window.setTimeout(() => {
      setState((prev) => (prev ? dismissToast(prev, latest.id) : prev));
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [state?.toasts]);

  // Escape exits Inspect Galaxy, cancels Jammer mode, or dismisses open non-combat modal
  useEffect(() => {
    if (!state) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (inspectMode) {
        setInspectMode(false);
      } else if (state.banishMode) {
        setState((prev) => (prev ? cancelBanishMode(prev) : prev));
      } else if (state.modal.type !== 'none') {
        setState((prev) => (prev ? dismissModal(prev) : prev));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, inspectMode]);

  const startRun = (seed?: number, modeOverride?: DiceMode) => {
    const activeMode: DiceMode = modeOverride ?? stateRef.current?.diceMode ?? selectedMode;
    setSelectedMode(activeMode);
    recordedSeedRef.current = null;
    lastDamageTakenRef.current = 0;
    setShaking(false);
    setInspectMode(false);
    setFocusTarget(null);
    setPrevPersisted(persisted);
    sfx.toggle();
    const fresh = createInitialState(seed, undefined, activeMode);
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
    setInspectMode(false);
    setFocusTarget(null);
    setState(null);
  };

  const resumeSavedRun = () => {
    const loaded = loadActiveRun();
    if (loaded) {
      lastDamageTakenRef.current = loaded.stats.damageTaken;
      setInspectMode(false);
      setFocusTarget(null);
      setPrevPersisted(persisted);
      sfx.toggle();
      setState(loaded);
    } else {
      setSavedSummary(null);
    }
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setSoundSetting(next);
    setAudioEnabled(next);
    if (next) sfx.toggle();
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
          initialSeed={initialSeed}
          selectedMode={selectedMode}
          onSelectMode={(m) => {
            sfx.toggle();
            setSelectedMode(m);
          }}
          onResume={resumeSavedRun}
          onStart={startRun}
          onOpenShipShowcase={openShipShowcase}
        />
      </div>
    );
  }

  const isRunOver = state.phase === 'victory' || state.phase === 'defeat';

  return (
    <div className={`app-shell ${shaking ? 'screen-shake' : ''}`}>
      <TopBar
        state={state}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onFocusBoss={() => {
          sfx.toggle();
          setFocusTarget({ key: state.bossKey, nonce: Date.now() });
        }}
        onOpenRules={() => {
          sfx.toggle();
          setState((prev) => (prev ? openRulesModal(prev) : prev));
        }}
        onRestart={returnToMenu}
      />

      {updateBanner}

      <DungeonBoard
        state={state}
        focusTarget={focusTarget}
        inspectMode={inspectMode}
        onTapSafeTile={(k) => {
          const cur = stateRef.current;
          if (!cur) return;
          const next = moveToSafeTile(cur, k);
          if (next.heroKey !== cur.heroKey) {
            sfx.move(Math.max(1, (next.lastMovePath?.length ?? 2) - 1));
          }
          setState(next);
        }}
        onTapMonsterTile={(k) => {
          sfx.toggle();
          setState((prev) => (prev ? openCombat(prev, k) : prev));
        }}
        onBanishMonsterTile={(k) => {
          sfx.jammer();
          setState((prev) => (prev ? executeBanish(prev, k) : prev));
        }}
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

      {inspectMode && isRunOver ? (
        <div className="inspect-bar">
          <div className="inspect-bar-meta">
            <strong>{state.phase === 'victory' ? '✦ Horizon Breached' : '◌ Signal Lost'}</strong>
            <span>
              {state.score?.roomsVisited ?? 0}/{state.score?.totalRooms ?? 46} stars · Seed {state.seed}
            </span>
          </div>
          <div className="inspect-bar-actions">
            <button className="btn btn-secondary btn-sm" onClick={() => setInspectMode(false)}>
              Back to Debrief
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => startRun()}>
              Launch Again
            </button>
          </div>
        </div>
      ) : (
        <>
          <RoomStrip
            state={state}
            onDrinkFountain={() => {
              sfx.outpostDock();
              setState((prev) => (prev ? drinkFountain(prev) : prev));
            }}
            onHailOutpost={() => {
              sfx.outpostStatic();
              setState((prev) => (prev ? hailUsedOutpost(prev) : prev));
            }}
            onOpenChest={() => {
              sfx.toggle();
              setState((prev) => (prev ? openChestModal(prev) : prev));
            }}
            onOpenBook={() => {
              sfx.toggle();
              setState((prev) => (prev ? openBookModal(prev) : prev));
            }}
            onWarpPortal={(destKey) => {
              sfx.warp();
              setState((prev) => (prev ? warpThroughPortal(prev, destKey) : prev));
            }}
            onTakeFloorLoot={(tileKey, idx) => {
              sfx.loot();
              setState((prev) => (prev ? pickUpFloorLoot(prev, tileKey, idx) : prev));
            }}
            onSalvageFloorLoot={(tileKey, idx) => {
              sfx.salvage();
              setState((prev) => (prev ? salvageFloorLoot(prev, tileKey, idx) : prev));
            }}
          />

          <LoadoutBar
            state={state}
            onUseMend={() => {
              const cur = stateRef.current;
              if (cur && cur.hp < cur.maxHp && cur.scrolls.some((s) => s.kind === 'mend')) {
                sfx.outpostDock();
              }
              setState((prev) => (prev ? useMendScroll(prev) : prev));
            }}
            onToggleBanish={() => {
              sfx.toggle();
              setState((prev) => (prev ? startBanishMode(prev) : prev));
            }}
          />
        </>
      )}

      <CombatSheet
        state={state}
        onToggleScroll={(id) => {
          sfx.toggle();
          setState((prev) => (prev ? toggleCombatScroll(prev, id) : prev));
        }}
        onToggleBloodPact={() => {
          sfx.toggle();
          setState((prev) => (prev ? toggleBloodPact(prev) : prev));
        }}
        onRoll={() => setState((prev) => (prev ? rollCombat(prev) : prev))}
        onReroll={(src, dieIdx) =>
          setState((prev) => (prev ? rerollCombat(prev, src, undefined, dieIdx) : prev))
        }
        onAcceptResult={() => setState((prev) => (prev ? acceptCombatResult(prev) : prev))}
        onAdvanceGauntlet={() => {
          sfx.toggle();
          setState((prev) => (prev ? advanceGauntletStage(prev) : prev));
        }}
        onRetryGauntlet={() => {
          sfx.toggle();
          setState((prev) => (prev ? retryGauntletStage(prev) : prev));
        }}
        onClose={() => setState((prev) => (prev ? closeCombat(prev) : prev))}
      />

      <ActionModals
        state={state}
        prevPersisted={prevPersisted}
        inspectMode={inspectMode}
        onChestChoice={(choice) => {
          sfx.ruin();
          setState((prev) => (prev ? openChestChoice(prev, choice) : prev));
        }}
        onChooseBookSkill={(skillId) => {
          sfx.monolith();
          setState((prev) => (prev ? chooseBookSkill(prev, skillId) : prev));
        }}
        onSwapLoot={(idx) => {
          sfx.loot();
          setState((prev) => (prev ? equipOrSwapLoot(prev, idx) : prev));
        }}
        onSalvageLoot={() => {
          sfx.salvage();
          setState((prev) => (prev ? salvageLoot(prev) : prev));
        }}
        onLeaveLoot={() => setState((prev) => (prev ? leaveLootOnFloor(prev) : prev))}
        onToggleAutoUpgrade={() => {
          sfx.toggle();
          setState((prev) =>
            prev ? setAutoUpgradeWeapons(prev, !prev.autoUpgradeWeapons) : prev
          );
        }}
        onToggleExactOdds={() => {
          sfx.toggle();
          setState((prev) => (prev ? setShowExactOdds(prev, !prev.showExactOdds) : prev));
        }}
        onDismiss={() => setState((prev) => (prev ? dismissModal(prev) : prev))}
        onInspectGalaxy={() => {
          sfx.toggle();
          setInspectMode(true);
        }}
        onRetrySeed={() => startRun(state.seed, state.diceMode)}
        onPlayAgain={() => startRun(undefined, state.diceMode)}
        onMenu={returnToMenu}
      />
    </div>
  );
};

export default App;

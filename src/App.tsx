import React, { useEffect, useMemo, useRef, useState } from "react";
import { CollapseRadarPanel } from "./components/CollapseRadarPanel";
import { DraftStateMachine } from "./components/DraftStateMachine";
import { GamePresetBar } from "./components/GamePresetBar";
import { GridPipelineView } from "./components/GridPipelineView";
import { RiftTacticalMap } from "./components/RiftTacticalMap";
import { ScoutingDossierView } from "./components/ScoutingDossierView";
import { TopTelemetryBar } from "./components/TopTelemetryBar";
import { DEMO_SERIES_MATCHUPS, ROLES } from "./data/demoScrimData";
import {
  computeRoleCollapseMetrics,
  computeSeriesPressureIndex,
  computeTargetBans,
  detectFlexThreats,
  generateMacroCounterPlan,
  getLockedChampionsBeforeGame,
} from "./lib/fearlessEngine";
import { parseUploadedGridText, VERIFIED_LOCAL_BENCHMARK } from "./lib/gridParser";
import {
  banPlanningGame,
  decidingGameNumber,
  ensurePlanningGame,
  isGameComplete,
  isSeriesDecided,
  maxGamesForFormat,
  planningGameNumber,
} from "./lib/seriesPlanning";
import type {
  ActiveTab,
  DataMode,
  GridPipelineStats,
  MapOverlay,
  SeriesMatchup,
  Side,
} from "./types/warroom";

function cloneMatchups(src: SeriesMatchup[]): SeriesMatchup[] {
  return JSON.parse(JSON.stringify(src)) as SeriesMatchup[];
}

export const App: React.FC = () => {
  const [dataMode, setDataMode] = useState<DataMode>("demo");
  const [sourceLabel, setSourceLabel] = useState("Simulated Pro Scrim Dataset (Demo Mode)");
  const [matchups, setMatchups] = useState<SeriesMatchup[]>(() =>
    cloneMatchups(DEMO_SERIES_MATCHUPS)
  );
  const [activeMatchupId, setActiveMatchupId] = useState<string>(DEMO_SERIES_MATCHUPS[0].id);
  const [activeGameNumber, setActiveGameNumber] = useState<number>(5);
  const [activeTab, setActiveTab] = useState<ActiveTab>("warroom");
  const [mapOverlay, setMapOverlay] = useState<MapOverlay>("jungle");
  const [pipelineStats, setPipelineStats] = useState<GridPipelineStats>(VERIFIED_LOCAL_BENCHMARK);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [timerSeconds, setTimerSeconds] = useState<number>(18);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const activeMatchup = useMemo(
    () => matchups.find((m) => m.id === activeMatchupId) || matchups[0],
    [matchups, activeMatchupId]
  );

  const maxGames = maxGamesForFormat(activeMatchup.format);
  const seriesDecided = isSeriesDecided(activeMatchup);
  const decidedAt = decidingGameNumber(activeMatchup);
  const navigableMax = decidedAt ?? maxGames;
  const safeGameNum = Math.min(activeGameNumber, navigableMax);
  const activeGame =
    activeMatchup.games.find((g) => g.gameNumber === safeGameNum) || activeMatchup.games[0];
  const allySide = activeMatchup.allySideByGame[safeGameNum] || "blue";

  const lockedMap = useMemo(
    () => getLockedChampionsBeforeGame(activeMatchup, safeGameNum),
    [activeMatchup, safeGameNum]
  );

  const banGame = useMemo(
    () => banPlanningGame(activeMatchup, activeGame),
    [activeMatchup, activeGame]
  );
  const banLockedMap = useMemo(
    () => getLockedChampionsBeforeGame(activeMatchup, banGame.gameNumber),
    [activeMatchup, banGame.gameNumber]
  );
  const banAllySide = activeMatchup.allySideByGame[banGame.gameNumber] || allySide;

  const roleMetrics = useMemo(
    () =>
      computeRoleCollapseMetrics(
        activeMatchup.opponentTeam,
        lockedMap,
        activeGame,
        allySide,
        activeMatchup
      ),
    [activeMatchup, lockedMap, activeGame, allySide]
  );

  const banRoleMetrics = useMemo(
    () =>
      computeRoleCollapseMetrics(
        activeMatchup.opponentTeam,
        banLockedMap,
        banGame,
        banAllySide,
        activeMatchup
      ),
    [activeMatchup, banLockedMap, banGame, banAllySide]
  );

  const targetBans = useMemo(
    () =>
      computeTargetBans(
        activeMatchup.opponentTeam,
        banRoleMetrics,
        banLockedMap,
        banGame,
        banAllySide
      ),
    [activeMatchup.opponentTeam, banRoleMetrics, banLockedMap, banGame, banAllySide]
  );

  const flexThreats = useMemo(
    () => detectFlexThreats(activeGame, lockedMap, allySide),
    [activeGame, lockedMap, allySide]
  );

  const pressureIndex = useMemo(
    () => computeSeriesPressureIndex(roleMetrics, lockedMap.size),
    [roleMetrics, lockedMap.size]
  );

  const macroCounterPlan = useMemo(
    () => generateMacroCounterPlan(activeMatchup.opponentTeam, roleMetrics, safeGameNum),
    [activeMatchup.opponentTeam, roleMetrics, safeGameNum]
  );

  const collapsedRolesCount = roleMetrics.filter((r) => r.status === "COLLAPSE").length;
  const planningBansForNextGame = isGameComplete(activeGame) && banGame.gameNumber !== activeGame.gameNumber;

  const updateGame = (
    gameNumber: number,
    updater: (g: SeriesMatchup["games"][number]) => SeriesMatchup["games"][number]
  ) => {
    setMatchups((prev) =>
      prev.map((m) => {
        if (m.id !== activeMatchup.id) return m;
        const withGame = m.games.some((g) => g.gameNumber === gameNumber)
          ? m
          : ensurePlanningGame({
              ...m,
              games: m.games,
            });
        return {
          ...withGame,
          games: withGame.games.map((g) => (g.gameNumber === gameNumber ? updater(g) : g)),
        };
      })
    );
  };

  const handleUpdateSlot = (
    kind: "blueBan" | "redBan" | "bluePick" | "redPick",
    index: number,
    champion: string
  ) => {
    updateGame(safeGameNum, (g) => {
      if (kind === "blueBan") {
        const next = [...g.blueBans];
        next[index] = champion;
        return { ...g, blueBans: next };
      }
      if (kind === "redBan") {
        const next = [...g.redBans];
        next[index] = champion;
        return { ...g, redBans: next };
      }
      if (kind === "bluePick") {
        const next = g.bluePicks.map((p, idx) => (idx === index ? { ...p, champion } : p));
        return { ...g, bluePicks: next };
      }
      const next = g.redPicks.map((p, idx) => (idx === index ? { ...p, champion } : p));
      return { ...g, redPicks: next };
    });
  };

  const handleBanChampion = (champion: string) => {
    const targetNumber = planningBansForNextGame ? banGame.gameNumber : safeGameNum;
    const side = planningBansForNextGame ? banAllySide : allySide;
    if (planningBansForNextGame && targetNumber <= maxGames) {
      setActiveGameNumber(targetNumber);
    }
    updateGame(Math.min(targetNumber, maxGames), (g) => {
      const banArr = side === "blue" ? [...g.blueBans] : [...g.redBans];
      if (banArr.includes(champion)) return g;
      const emptyIdx = banArr.findIndex((c) => !c);
      if (emptyIdx === -1) return g;
      banArr[emptyIdx] = champion;
      return side === "blue" ? { ...g, blueBans: banArr } : { ...g, redBans: banArr };
    });
  };

  const handleApplyTopBan = () => {
    if (targetBans.length > 0) {
      handleBanChampion(targetBans[0].champion);
    }
  };

  const handleSimulateOpponentPick = () => {
    const oppPicks = allySide === "blue" ? activeGame.redPicks : activeGame.bluePicks;
    const openIdx = oppPicks.findIndex((p) => !p.champion);
    if (openIdx === -1) return;
    const targetRole = ROLES[openIdx];
    const metric = roleMetrics.find((r) => r.role === targetRole);
    const nextChamp = metric?.bestAvailable[0]?.champion;
    if (!nextChamp) return;
    handleUpdateSlot(allySide === "blue" ? "redPick" : "bluePick", openIdx, nextChamp);
  };

  const handleResetCurrentGame = () => {
    updateGame(safeGameNum, (g) => ({
      ...g,
      blueBans: ["", "", "", "", ""],
      redBans: ["", "", "", "", ""],
      bluePicks: ROLES.map((role) => ({ role, champion: "" })),
      redPicks: ROLES.map((role) => ({ role, champion: "" })),
    }));
  };

  const handleSelectGamePreset = (gameNumber: number, dramaticG5?: boolean) => {
    setActiveGameNumber(Math.min(gameNumber, navigableMax));
    if (dramaticG5) {
      setTimerSeconds(18);
      setTimerRunning(true);
    } else {
      setTimerSeconds(30);
      setTimerRunning(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    setUploadError(null);
    try {
      const text = await file.text();
      const parsed = parseUploadedGridText(text, file.name);
      const prepared = parsed.matchups.map((matchup) => ensurePlanningGame(matchup));
      setMatchups(prepared);
      setActiveMatchupId(prepared[0].id);
      setActiveGameNumber(planningGameNumber(prepared[0]));
      setPipelineStats(parsed.stats);
      setDataMode("grid");
      setSourceLabel(parsed.sourceLabel);
      setActiveTab("warroom");
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to parse GRID file.");
    }
  };

  const handleToggleDemoMode = () => {
    if (dataMode === "grid") {
      setMatchups(cloneMatchups(DEMO_SERIES_MATCHUPS));
      setActiveMatchupId(DEMO_SERIES_MATCHUPS[0].id);
      setActiveGameNumber(5);
      setPipelineStats(VERIFIED_LOCAL_BENCHMARK);
      setDataMode("demo");
      setSourceLabel("Simulated Pro Scrim Dataset (Demo Mode)");
      setUploadError(null);
    } else {
      setActiveTab("pipeline");
    }
  };

  const openMatchup = (id: string) => {
    const next = matchups.find((matchup) => matchup.id === id) || matchups[0];
    setActiveMatchupId(id);
    setActiveGameNumber(dataMode === "demo" ? Math.min(5, maxGamesForFormat(next.format)) : planningGameNumber(next));
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.jsonl"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFileUpload(f);
          e.target.value = "";
        }}
      />

      <TopTelemetryBar
        matchups={matchups}
        activeMatchupId={activeMatchup.id}
        onSelectMatchup={openMatchup}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        dataMode={dataMode}
        sourceLabel={sourceLabel}
        onToggleDemoMode={handleToggleDemoMode}
        onTriggerUpload={() => fileInputRef.current?.click()}
        pressureIndex={pressureIndex}
        timerSeconds={timerSeconds}
        timerRunning={timerRunning}
        onToggleTimer={() => setTimerRunning((r) => !r)}
        onResetTimer={() => {
          setTimerRunning(false);
          setTimerSeconds(activeGameNumber === 5 ? 18 : 30);
        }}
        activeGameNumber={safeGameNum}
      />

      <div
        className={`border-b px-4 py-2 text-center text-xs font-semibold tracking-wide ${
          dataMode === "grid"
            ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
            : "border-[#FFB020]/40 bg-[#FFB020]/15 text-[#FFB020]"
        }`}
        role="status"
      >
        {dataMode === "grid"
          ? `REAL GRID DATA · ${sourceLabel} · client-side only, not committed`
          : "DEMO MODE · simulated pro scrim data · metrics are synthetic estimates, not GRID measurements"}
      </div>

      {uploadError && (
        <div
          className="border-b border-[#FF4655]/40 bg-[#FF4655]/15 px-4 py-2 text-center text-xs text-[#FF8A94]"
          role="alert"
        >
          Upload failed: {uploadError}
        </div>
      )}

      <GamePresetBar
        activeGameNumber={safeGameNum}
        maxGames={navigableMax}
        lockedCount={lockedMap.size}
        collapsedRolesCount={collapsedRolesCount}
        onSelectGamePreset={handleSelectGamePreset}
      />

      <main className="flex-1 min-w-0">
        {activeTab === "warroom" && (
          <div className="mx-auto grid max-w-[1680px] grid-cols-1 gap-4 px-3 py-4 sm:px-4 xl:grid-cols-12">
            <div className="min-w-0 xl:col-span-4">
              <DraftStateMachine
                activeGame={activeGame}
                maxGames={navigableMax}
                allyTeam={activeMatchup.allyTeam}
                opponentTeam={activeMatchup.opponentTeam}
                allySide={allySide}
                lockedMap={lockedMap}
                seriesDecided={seriesDecided}
                onUpdateSlot={handleUpdateSlot}
                onSimulateOpponentPick={handleSimulateOpponentPick}
                onApplyTopBan={handleApplyTopBan}
                onAdvanceNextGame={() => {
                  if (seriesDecided) return;
                  setActiveGameNumber((g) => Math.min(navigableMax, g + 1));
                }}
                onResetCurrentGame={handleResetCurrentGame}
                onChangeSide={(side: Side) => {
                  setMatchups((prev) =>
                    prev.map((matchup) =>
                      matchup.id !== activeMatchup.id
                        ? matchup
                        : {
                            ...matchup,
                            allySideByGame: { ...matchup.allySideByGame, [safeGameNum]: side },
                            firstSelectionByGame: {
                              ...(matchup.firstSelectionByGame || {}),
                              [safeGameNum]: "blue",
                            },
                          }
                    )
                  );
                }}
              />
            </div>

            <div className="min-w-0 xl:col-span-4">
              <RiftTacticalMap
                opponent={activeMatchup.opponentTeam}
                ally={activeMatchup.allyTeam}
                overlay={mapOverlay}
                onSelectOverlay={setMapOverlay}
                macroCounterPlan={macroCounterPlan}
              />
            </div>

            <div className="min-w-0 xl:col-span-4">
              <CollapseRadarPanel
                opponent={activeMatchup.opponentTeam}
                roleMetrics={roleMetrics}
                targetBans={targetBans}
                flexThreats={flexThreats}
                banPlanLabel={
                  planningBansForNextGame
                    ? `BANS FOR GAME ${banGame.gameNumber}`
                    : isGameComplete(activeGame)
                    ? `BANS FOR GAME ${activeGame.gameNumber}`
                    : "LEVERAGE SCORE"
                }
                onBanChampion={handleBanChampion}
              />
            </div>
          </div>
        )}

        {activeTab === "dossier" && (
          <ScoutingDossierView
            opponent={activeMatchup.opponentTeam}
            ally={activeMatchup.allyTeam}
            lockedMap={lockedMap}
            roleMetrics={roleMetrics}
          />
        )}

        {activeTab === "pipeline" && (
          <GridPipelineView
            dataMode={dataMode}
            sourceLabel={sourceLabel}
            stats={pipelineStats}
            uploadError={uploadError}
            onFileSelected={handleFileUpload}
          />
        )}
      </main>

      <footer className="border-t border-slate-400/10 bg-[#090C12] px-4 py-2.5 text-[11px] text-[#8B9BB4]">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-2">
          <span>
            <strong className="font-display tracking-wider text-slate-200">
              C9 FEARLESS // WAR ROOM
            </strong>{" "}
            · Cloud9 x JetBrains Sky&apos;s The Limit Hackathon 2026 (Category 2: LoL Macro &amp; Fearless Draft)
          </span>
          <span className="font-mono-tech text-[10px]">
            {dataMode === "grid"
              ? "LOCAL GRID DATA MODE (CLIENT-SIDE ONLY · NOT COMMITTED)"
              : "SIMULATED PRO SCRIM DATASET (DEMO MODE · ZERO GRID DATA BUNDLED)"}
          </span>
        </div>
        <p className="mx-auto mt-1.5 max-w-[1680px] text-[11px] leading-snug text-[#C5CDD8]">
          Champion portraits via Riot Games Data Dragon. This project isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties.
        </p>
      </footer>
    </div>
  );
};

export default App;

import React from "react";
import {
  Activity,
  Database,
  FileUp,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Swords,
} from "lucide-react";
import type { ActiveTab, DataMode, SeriesMatchup } from "../types/warroom";

interface TopTelemetryBarProps {
  matchups: SeriesMatchup[];
  activeMatchupId: string;
  onSelectMatchup: (id: string) => void;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  dataMode: DataMode;
  sourceLabel: string;
  onToggleDemoMode: () => void;
  onTriggerUpload: () => void;
  pressureIndex: number;
  timerSeconds: number;
  timerRunning: boolean;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  activeGameNumber: number;
}

export const TopTelemetryBar: React.FC<TopTelemetryBarProps> = ({
  matchups,
  activeMatchupId,
  onSelectMatchup,
  activeTab,
  onSelectTab,
  dataMode,
  sourceLabel,
  onToggleDemoMode,
  onTriggerUpload,
  pressureIndex,
  timerSeconds,
  timerRunning,
  onToggleTimer,
  onResetTimer,
  activeGameNumber,
}) => {
  const activeMatchup = matchups.find((m) => m.id === activeMatchupId) || matchups[0];
  const allySide = activeMatchup.allySideByGame[activeGameNumber] || "blue";

  // Series score from games prior to activeGameNumber
  let allyWins = 0;
  let oppWins = 0;
  for (const g of activeMatchup.games) {
    if (g.gameNumber >= activeGameNumber || !g.winner) continue;
    const gAllySide = activeMatchup.allySideByGame[g.gameNumber] || "blue";
    if (g.winner === gAllySide) allyWins++;
    else oppWins++;
  }

  const mins = String(Math.floor(timerSeconds / 60)).padStart(2, "0");
  const secs = String(timerSeconds % 60).padStart(2, "0");
  const timerUrgent = timerSeconds <= 18;

  const pressureColor =
    pressureIndex >= 75
      ? "text-[#FF4655]"
      : pressureIndex >= 50
      ? "text-[#FFB020]"
      : "text-[#00AEEF]";

  const pressureBarColor =
    pressureIndex >= 75
      ? "bg-[#FF4655]"
      : pressureIndex >= 50
      ? "bg-[#FFB020]"
      : "bg-[#00AEEF]";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-400/15 bg-[#090C12]/92 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-3 px-3 py-2.5 sm:px-4">
        {/* Brand & Hook */}
        <div className="flex min-w-0 max-w-full items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md border border-[#00AEEF]/40 bg-[#00AEEF]/12 shadow-[0_0_16px_rgba(0,174,239,0.22)]">
            <Swords className="h-5 w-5 text-[#00AEEF]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-extrabold tracking-wider text-white">
                C9 FEARLESS <span className="text-[#00AEEF]">//</span> WAR ROOM
              </h1>
              <span className="rounded border border-[#00AEEF]/35 bg-[#00AEEF]/10 px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold tracking-wider text-[#00AEEF]">
                {activeMatchup.format} FEARLESS
              </span>
            </div>
            <p className="text-[11px] text-[#8B9BB4]">
              Other tools calculate Game 1. We calculate which lane collapses in Games 3–5.
            </p>
          </div>
        </div>

        {/* Center Broadcast Matchup + Live Clock */}
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">
          <div className="flex max-w-full flex-wrap items-center gap-2 rounded-md border border-slate-400/15 bg-[#111622] px-3 py-1.5">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#00AEEF]" />
              <span className="font-display text-sm font-bold tracking-wide text-white">
                {activeMatchup.allyTeam.tag}
              </span>
              <span className="text-[10px] uppercase text-[#8B9BB4]">
                ({allySide})
              </span>
            </div>

            <span className="font-display text-base font-extrabold text-white tabular-nums px-1.5">
              {allyWins} <span className="text-slate-500">:</span> {oppWins}
            </span>

            <div className="flex items-center gap-1.5">
              <span className="font-display text-sm font-bold tracking-wide text-[#FF4655]">
                {activeMatchup.opponentTeam.tag}
              </span>
              <span className="text-[10px] uppercase text-[#8B9BB4]">
                ({allySide === "blue" ? "red" : "blue"})
              </span>
              <span className="h-2 w-2 rounded-full bg-[#FF4655]" />
            </div>

            <select
              aria-label="Select Series Matchup"
              value={activeMatchupId}
              onChange={(e) => onSelectMatchup(e.target.value)}
              className="ml-2 max-w-full rounded border border-slate-500/25 bg-[#090C12] px-2 py-0.5 text-xs text-slate-200 outline-none focus:border-[#00AEEF]"
            >
              {matchups.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Live Draft Countdown Timer */}
          <div
            className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 ${
              timerUrgent
                ? "border-[#FF4655]/50 bg-[#FF4655]/10"
                : "border-slate-400/15 bg-[#111622]"
            }`}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8B9BB4]">
              CLOCK
            </span>
            <span
              className={`font-mono-tech text-sm font-bold tabular-nums ${
                timerUrgent ? "text-[#FF4655]" : "text-white"
              }`}
            >
              {mins}:{secs}
            </span>
            <button
              type="button"
              onClick={onToggleTimer}
              title={timerRunning ? "Pause Draft Clock" : "Start Draft Clock"}
              className="rounded p-1 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onResetTimer}
              title="Reset Draft Clock"
              className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Series Pressure Index */}
          <div className="hidden xl:flex items-center gap-2.5 rounded-md border border-slate-400/15 bg-[#111622] px-3 py-1.5">
            <ShieldAlert className={`h-4 w-4 ${pressureColor}`} />
            <div>
              <div className="flex items-center justify-between gap-3 text-[10px] uppercase tracking-wider text-[#8B9BB4]">
                <span>SERIES PRESSURE</span>
                <span className={`font-mono-tech font-bold tabular-nums ${pressureColor}`}>
                  {pressureIndex}/100
                </span>
              </div>
              <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all duration-500 ${pressureBarColor}`}
                  style={{ width: `${pressureIndex}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Controls: Data Mode + Upload GRID + Navigation Tabs */}
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleDemoMode}
            className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold tracking-wide transition ${
              dataMode === "grid"
                ? "border-emerald-400/45 bg-emerald-500/15 text-emerald-300"
                : "border-[#FFB020]/35 bg-[#FFB020]/10 text-[#FFB020] hover:bg-[#FFB020]/20"
            }`}
            title={sourceLabel}
          >
            <Database className="h-3.5 w-3.5" />
            <span>{dataMode === "grid" ? "LOCAL GRID LIVE" : "DEMO PRO SCRIM"}</span>
          </button>

          <button
            type="button"
            onClick={onTriggerUpload}
            className="flex items-center gap-1.5 rounded-md border border-[#00AEEF]/45 bg-[#00AEEF]/12 px-2.5 py-1.5 text-[11px] font-semibold tracking-wide text-[#00AEEF] transition hover:bg-[#00AEEF]/22"
          >
            <FileUp className="h-3.5 w-3.5" />
            <span>Load Local GRID JSON</span>
          </button>

          <nav className="ml-1 flex max-w-full flex-wrap items-center rounded-md border border-slate-400/15 bg-[#111622] p-0.5">
            {(
              [
                { id: "warroom", label: "WAR ROOM", icon: Activity },
                { id: "dossier", label: "SCOUTING DOSSIER", icon: Layers },
                { id: "pipeline", label: "GRID PIPELINE", icon: Database },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`flex min-w-0 items-center gap-1.5 rounded px-2 py-1 font-display text-xs font-bold tracking-wider transition sm:px-2.5 ${
                    active
                      ? "bg-[#00AEEF] text-[#090C12] shadow-sm"
                      : "text-[#8B9BB4] hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
};

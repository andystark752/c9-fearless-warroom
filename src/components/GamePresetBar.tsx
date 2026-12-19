import React from "react";
import { Flame, Lock, Zap } from "lucide-react";

interface GamePresetBarProps {
  activeGameNumber: number;
  maxGames: number;
  lockedCount: number;
  collapsedRolesCount: number;
  onSelectGamePreset: (gameNumber: number, dramaticG5?: boolean) => void;
}

const PRESETS = [
  { game: 1, label: "G1 · FRESH POOL", sub: "0 LOCKED", dramatic: false },
  { game: 2, label: "G2 · ADAPTATION", sub: "10 LOCKED", dramatic: false },
  { game: 3, label: "G3 · POOL SQUEEZE", sub: "20 LOCKED", dramatic: false },
  { game: 4, label: "G4 · PINCH POINT", sub: "30 LOCKED", dramatic: false },
  { game: 5, label: "G5 · 40 LOCKED · 00:18 COLLAPSE", sub: "DECIDER PRESET", dramatic: true },
];

export const GamePresetBar: React.FC<GamePresetBarProps> = ({
  activeGameNumber,
  maxGames,
  lockedCount,
  collapsedRolesCount,
  onSelectGamePreset,
}) => {
  const visiblePresets = PRESETS.filter((p) => p.game <= maxGames);

  return (
    <div className="border-b border-slate-400/10 bg-[#0D111A]/90">
      <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1.5 flex items-center gap-1 font-display text-xs font-bold uppercase tracking-widest text-[#8B9BB4]">
            <Zap className="h-3.5 w-3.5 text-[#00AEEF]" />
            SERIES STATE PRESETS
          </span>

          {visiblePresets.map((p) => {
            const active = activeGameNumber === p.game;
            return (
              <button
                key={p.game}
                type="button"
                onClick={() => onSelectGamePreset(p.game, p.dramatic)}
                className={`group flex items-center gap-2 rounded border px-2.5 py-1 text-left transition ${
                  active && p.dramatic
                    ? "border-[#FF4655] bg-[#FF4655]/18 text-white shadow-[0_0_16px_rgba(255,70,85,0.28)]"
                    : active
                    ? "border-[#00AEEF] bg-[#00AEEF]/16 text-white shadow-[0_0_12px_rgba(0,174,239,0.2)]"
                    : p.dramatic
                    ? "border-[#FF4655]/35 bg-[#FF4655]/8 text-[#FF8A94] hover:border-[#FF4655] hover:bg-[#FF4655]/16"
                    : "border-slate-400/15 bg-[#111622] text-slate-300 hover:border-[#00AEEF]/45 hover:text-white"
                }`}
              >
                {p.dramatic && <Flame className="h-3.5 w-3.5 text-[#FF4655]" />}
                <span className="font-display text-xs font-bold tracking-wider">
                  {p.label}
                </span>
                <span className="hidden sm:inline font-mono-tech text-[10px] tabular-nums opacity-75">
                  {p.sub}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live Fearless Lockout Telemetry */}
        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 rounded border border-slate-400/15 bg-[#111622] px-2.5 py-1">
            <Lock className="h-3.5 w-3.5 text-[#FFB020]" />
            <span className="text-[11px] text-[#8B9BB4]">FEARLESS LOCKED:</span>
            <span className="font-mono-tech font-bold text-white tabular-nums">
              {lockedCount}
            </span>
          </div>

          {collapsedRolesCount > 0 ? (
            <div className="collapse-badge-pulse flex items-center gap-1.5 rounded border border-[#FF4655]/60 bg-[#FF4655]/15 px-2.5 py-1 font-display text-xs font-bold tracking-wider text-[#FF4655]">
              <span>POOL COLLAPSE DETECTED</span>
              <span className="font-mono-tech tabular-nums">({collapsedRolesCount} ROLES)</span>
            </div>
          ) : (
            <div className="rounded border border-[#00AEEF]/25 bg-[#00AEEF]/8 px-2.5 py-1 font-display text-xs font-semibold tracking-wider text-[#00AEEF]">
              POOL STATUS: STABLE
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

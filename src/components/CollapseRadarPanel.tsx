import React from "react";
import { AlertTriangle, Ban, Crosshair, ShieldCheck, Shuffle } from "lucide-react";
import type {
  FlexThreat,
  RoleCollapseMetric,
  TargetBanRecommendation,
  TeamProfile,
} from "../types/warroom";
import { ChampionPortrait } from "./ChampionPortrait";

interface CollapseRadarPanelProps {
  opponent: TeamProfile;
  roleMetrics: RoleCollapseMetric[];
  targetBans: TargetBanRecommendation[];
  flexThreats: FlexThreat[];
  banPlanLabel?: string;
  onBanChampion: (champion: string) => void;
}

export const CollapseRadarPanel: React.FC<CollapseRadarPanelProps> = ({
  opponent,
  roleMetrics,
  targetBans,
  flexThreats,
  banPlanLabel = "LEVERAGE SCORE",
  onBanChampion,
}) => {
  return (
    <section className="flex flex-col gap-3">
      {/* 1. 5-Role Opponent Pool Exhaustion / Collapse Meter */}
      <div className="tactical-panel rounded-lg p-3.5">
        <div className="flex items-center justify-between border-b border-slate-400/12 pb-2.5">
          <div>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#FF4655]" />
              <span className="font-display text-base font-extrabold uppercase tracking-wider text-white">
                OPPONENT COLLAPSE RADAR
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#8B9BB4]">
              {opponent.name} remaining S/A comfort picks across G1→G5 lockouts
            </p>
          </div>
          <span className="rounded border border-slate-500/25 bg-[#090C12] px-2 py-0.5 font-mono-tech text-[10px] text-[#8B9BB4]">
            5-ROLE DECAY
          </span>
        </div>

        <div className="mt-3 space-y-2">
          {roleMetrics.map((m) => {
            const isCollapse = m.status === "COLLAPSE";
            const isStrained = m.status === "STRAINED";
            const barColor = isCollapse
              ? "bg-[#FF4655]"
              : isStrained
              ? "bg-[#FFB020]"
              : "bg-[#00AEEF]";
            const pctRemaining = Math.max(8, 100 - m.collapseSeverity);

            return (
              <div
                key={m.role}
                className={`rounded border p-2.5 transition ${
                  isCollapse
                    ? "border-[#FF4655]/55 bg-[#FF4655]/10"
                    : isStrained
                    ? "border-[#FFB020]/35 bg-[#FFB020]/6"
                    : "border-slate-400/12 bg-[#090C12]/75"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-9 rounded py-0.5 text-center font-mono-tech text-[10px] font-bold ${
                        isCollapse
                          ? "bg-[#FF4655]/25 text-[#FF4655]"
                          : isStrained
                          ? "bg-[#FFB020]/20 text-[#FFB020]"
                          : "bg-[#00AEEF]/18 text-[#00AEEF]"
                      }`}
                    >
                      {m.role}
                    </span>
                    <span className="truncate font-display text-sm font-bold text-white">
                      {m.playerName}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isCollapse ? (
                      <span className="collapse-badge-pulse rounded bg-[#FF4655] px-1.5 py-0.5 font-display text-[10px] font-extrabold tracking-wider text-white">
                        POOL COLLAPSE
                      </span>
                    ) : isStrained ? (
                      <span className="rounded border border-[#FFB020]/50 bg-[#FFB020]/15 px-1.5 py-0.5 font-display text-[10px] font-bold tracking-wider text-[#FFB020]">
                        STRAINED
                      </span>
                    ) : (
                      <span className="rounded border border-[#00AEEF]/30 bg-[#00AEEF]/10 px-1.5 py-0.5 font-display text-[10px] font-bold tracking-wider text-[#00AEEF]">
                        STABLE
                      </span>
                    )}
                    <span className="font-mono-tech text-xs font-bold text-white tabular-nums">
                      {m.remainingComfort} S/A
                    </span>
                  </div>
                </div>

                {/* Remaining Pool Depth Bar + Decay Sparkline */}
                <div className="mt-2 flex items-center gap-2.5">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${pctRemaining}%` }}
                    />
                  </div>
                  <div className="flex items-end gap-0.5 h-3.5" title="Measured remaining S/A comfort by game in this series">
                    {m.decayCurve.map((val, idx) => (
                      <span
                        key={idx}
                        className={`w-1.5 rounded-t-xs ${
                          val <= 1 ? "bg-[#FF4655]" : val === 2 ? "bg-[#FFB020]" : "bg-[#00AEEF]/75"
                        }`}
                        style={{ height: `${Math.max(20, Math.min(100, val * 20))}%` }}
                      />
                    ))}
                  </div>
                </div>

                {/* Best Remaining Picks */}
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px] text-[#8B9BB4]">
                  <span className="truncate">
                    Open:{" "}
                    {m.bestAvailable.length > 0
                      ? m.bestAvailable.map((b) => `${b.champion} (${b.winRate}%)`).join(", ")
                      : "Exhausted — forced off-meta"}
                  </span>
                  <span className="font-mono-tech text-[10px] tabular-nums">
                    GRADE {m.survivalGrade}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Highest-Leverage Target Ban Optimizer */}
      <div className="tactical-panel rounded-lg p-3.5">
        <div className="flex items-center justify-between border-b border-slate-400/12 pb-2">
          <div className="flex items-center gap-2">
            <Crosshair className="h-4 w-4 text-[#FFB020]" />
            <span className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
              TARGET BAN OPTIMIZER
            </span>
          </div>
          <span className="font-mono-tech text-[10px] text-[#8B9BB4]">{banPlanLabel}</span>
        </div>

        <div className="mt-2.5 space-y-2">
          {targetBans.length === 0 ? (
            <div className="rounded border border-slate-500/20 bg-[#090C12] p-3 text-center text-xs text-[#8B9BB4]">
              No legal target ban remains for the game being planned.
            </div>
          ) : (
            targetBans.map((rec, idx) => (
              <div
                key={rec.champion}
                className={`rounded border p-2.5 transition ${
                  idx === 0
                    ? "border-[#FFB020]/50 bg-[#FFB020]/8"
                    : "border-slate-400/12 bg-[#090C12]/75"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-tech text-[10px] font-bold text-[#8B9BB4] tabular-nums">
                      #{idx + 1}
                    </span>
                    <ChampionPortrait
                      champion={rec.champion}
                      variant="plain"
                      goldBorder={idx === 0}
                      sizeClass="h-8 w-8"
                    />
                    <span className="truncate font-display text-sm font-extrabold text-white">
                      {rec.champion}
                    </span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-tech text-[9px] text-slate-300">
                      {rec.targetRole}
                    </span>
                    {rec.triggersCollapse && (
                      <span className="rounded bg-[#FF4655]/20 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-[#FF4655]">
                        COLLAPSE BAN
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-tech text-xs font-bold text-[#FFB020] tabular-nums">
                      {rec.leverageScore}
                    </span>
                    <button
                      type="button"
                      onClick={() => onBanChampion(rec.champion)}
                      className="flex items-center gap-1 rounded border border-[#00AEEF]/45 bg-[#00AEEF]/12 px-2 py-0.5 font-display text-[10px] font-bold tracking-wider text-[#00AEEF] hover:bg-[#00AEEF] hover:text-[#090C12]"
                    >
                      <Ban className="h-2.5 w-2.5" />
                      <span>BAN</span>
                    </button>
                  </div>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[#8B9BB4]">{rec.rationale}</p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 3. Flex-Pick & Counter-Draft Simulator */}
      <div className="tactical-panel rounded-lg p-3.5">
        <div className="flex items-center justify-between border-b border-slate-400/12 pb-2">
          <div className="flex items-center gap-2">
            <Shuffle className="h-4 w-4 text-[#00AEEF]" />
            <span className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
              FLEX &amp; COUNTER-DRAFT SIMULATOR
            </span>
          </div>
          <span className="font-mono-tech text-[10px] text-[#00AEEF]">LIVE BOARD</span>
        </div>

        <div className="mt-2.5 space-y-2">
          {flexThreats.length === 0 ? (
            <div className="flex items-center gap-2 rounded border border-slate-500/20 bg-[#090C12] p-3 text-xs text-[#8B9BB4]">
              <ShieldCheck className="h-4 w-4 text-[#00AEEF]" />
              <span>Pick or simulate an opponent champion to reveal flex angles &amp; Fearless-legal counters.</span>
            </div>
          ) : (
            flexThreats.map((threat) => (
              <div
                key={threat.champion}
                className="rounded border border-slate-400/15 bg-[#090C12]/80 p-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-bold text-white">
                      vs {threat.champion}
                    </span>
                    <span className="rounded border border-[#FFB020]/35 bg-[#FFB020]/10 px-1.5 py-0.5 font-mono-tech text-[9px] text-[#FFB020]">
                      {threat.possibleRoles.join(" / ")}
                    </span>
                  </div>
                    <span className="font-mono-tech text-[10px] text-[#8B9BB4] tabular-nums">
                      {threat.possibleRoles.length > 1 ? "FLEX · CATALOG" : "ROLE · CATALOG"}
                    </span>
                </div>

                <div className="mt-2 space-y-1">
                  {threat.counters.length === 0 ? (
                    <div className="text-[11px] text-[#FF8A94]">
                      Primary counters are Fearless-locked — pivot to scaling disengage.
                    </div>
                  ) : (
                    threat.counters.map((c) => (
                      <div
                        key={c.champion}
                        className="flex items-center justify-between rounded bg-[#111622] px-2 py-1 text-[11px]"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-display font-bold text-[#00AEEF]">{c.champion}</span>
                          <span className="text-[10px] text-[#8B9BB4]">· {c.note}</span>
                        </div>
                        <span className="font-mono-tech text-[10px] font-bold text-emerald-400 tabular-nums">
                          {c.winRateDelta == null ? "CATALOG" : `+${c.winRateDelta.toFixed(1)}% WR`}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
};

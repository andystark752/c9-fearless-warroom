import React from "react";
import { Award, Flame, Shield, TrendingUp } from "lucide-react";
import { ROLES, ROLE_LABELS } from "../data/demoScrimData";
import type {
  LockedChampionInfo,
  RoleCollapseMetric,
  TeamProfile,
} from "../types/warroom";
import { ChampionPortrait } from "./ChampionPortrait";

interface ScoutingDossierViewProps {
  opponent: TeamProfile;
  ally: TeamProfile;
  lockedMap: Map<string, LockedChampionInfo>;
  roleMetrics: RoleCollapseMetric[];
}

export const ScoutingDossierView: React.FC<ScoutingDossierViewProps> = ({
  opponent,
  ally,
  lockedMap,
  roleMetrics,
}) => {
  const m = opponent.macro;

  return (
    <div className="mx-auto max-w-[1680px] space-y-4 px-4 py-4">
      {/* Top Dossier Banner */}
      <div className="tactical-panel rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="rounded bg-[#FF4655]/20 px-2 py-0.5 font-mono-tech text-xs font-bold text-[#FF4655]">
                OPPONENT DOSSIER
              </span>
              <span className="font-mono-tech text-xs text-[#8B9BB4]">
                {opponent.region} · {opponent.gamesPlayed} GAMES ANALYZED
                {m.provenance === "simulated"
                  ? " · SIMULATED ESTIMATES, NOT GRID MEASUREMENTS"
                  : m.provenance === "measured"
                  ? " · GRID MEASURED TOTALS; PACE FIGURES ARE ESTIMATES"
                  : " · ESTIMATED METRICS"}
              </span>
            </div>
            <h1 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-wider text-white">
              {opponent.name} ({opponent.tag}) — MACRO &amp; FEARLESS DEPTH REPORT
            </h1>
          </div>

          <div className="flex flex-wrap gap-3">
            {[
              { label: "OVERALL WR", val: `${opponent.winRate}%`, accent: "text-white" },
              { label: "BLUE SIDE WR", val: `${m.blueWinRate}%`, accent: "text-[#00AEEF]" },
              { label: "RED SIDE WR", val: `${m.redWinRate}%`, accent: "text-[#FF4655]" },
              { label: "AVG GAME TIME", val: `${m.avgDurationMin}m`, accent: "text-[#FFB020]" },
            ].map((s) => (
              <div
                key={s.label}
                className="min-w-[110px] rounded border border-slate-400/15 bg-[#090C12] px-3 py-2 text-center"
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8B9BB4]">
                  {s.label}
                </div>
                <div className={`mt-0.5 font-display text-2xl font-extrabold tabular-nums ${s.accent}`}>
                  {s.val}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Macro Tendencies Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="tactical-panel rounded-lg p-4">
          <div className="flex items-center gap-2 border-b border-slate-400/12 pb-2">
            <Flame className="h-4 w-4 text-[#FFB020]" />
            <h2 className="font-display text-base font-extrabold uppercase tracking-wider text-white">
              OBJECTIVE CONTROL PROFILE
            </h2>
          </div>
          <div className="mt-3 space-y-2.5">
            {[
              { label: "First Blood Rate", value: m.firstBloodRate, unit: "%", max: 100 },
              { label: "First Tower Rate", value: m.firstTowerRate, unit: "%", max: 100 },
              { label: "First Dragon Rate", value: m.firstDragonRate, unit: "%", max: 100 },
              { label: "Void Grubs / Game", value: m.avgGrubs, unit: "/6", max: 6 },
              { label: "Barons / Game", value: m.avgBarons, unit: "", max: 2 },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#8B9BB4]">{row.label}</span>
                  <span className="font-mono-tech font-bold text-white tabular-nums">
                    {row.value}
                    {row.unit}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-[#00AEEF]"
                    style={{ width: `${Math.min(100, (row.value / row.max) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="tactical-panel rounded-lg p-4">
          <div className="flex items-center gap-2 border-b border-slate-400/12 pb-2">
            <TrendingUp className="h-4 w-4 text-[#00AEEF]" />
            <h2 className="font-display text-base font-extrabold uppercase tracking-wider text-white">
              GAME PACE VS {ally.tag}
            </h2>
          </div>
          <div className="mt-3 space-y-3">
            {[
              { phase: "Early Game estimate (0–15m)", opp: m.earlyPace, our: ally.macro.earlyPace },
              { phase: "Mid Game estimate (15–25m)", opp: m.midPace, our: ally.macro.midPace },
              { phase: "Late Game estimate (25m+)", opp: m.latePace, our: ally.macro.latePace },
            ].map((p) => (
              <div key={p.phase} className="rounded border border-slate-400/12 bg-[#090C12] p-2.5">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-slate-200">{p.phase}</span>
                  <span className="font-mono-tech tabular-nums">
                    <span className="text-[#00AEEF]">{ally.tag} {p.our}</span>
                    <span className="mx-1.5 text-slate-600">|</span>
                    <span className="text-[#FF4655]">{opponent.tag} {p.opp}</span>
                  </span>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full bg-[#00AEEF]" style={{ width: `${p.our}%` }} />
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full bg-[#FF4655]" style={{ width: `${p.opp}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="tactical-panel rounded-lg p-4">
          <div className="flex items-center gap-2 border-b border-slate-400/12 pb-2">
            <Shield className="h-4 w-4 text-[#FF4655]" />
            <h2 className="font-display text-base font-extrabold uppercase tracking-wider text-white">
              MOST BANNED AGAINST {opponent.tag}
            </h2>
          </div>
          <div className="mt-3 space-y-2">
            {opponent.topBannedAgainst.map((b, i) => (
              <div
                key={b.champion}
                className="flex items-center justify-between rounded border border-slate-400/12 bg-[#090C12] px-3 py-2"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-tech text-xs text-[#8B9BB4] tabular-nums">#{i + 1}</span>
                  <span className="font-display text-sm font-bold text-white">{b.champion}</span>
                </div>
                <span className="rounded bg-[#FF4655]/15 px-2 py-0.5 font-mono-tech text-xs font-bold text-[#FF8A94] tabular-nums">
                  {b.count} BANS
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 5-Player Champion Pool Depth Matrix */}
      <div className="tactical-panel rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-400/12 pb-3">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-[#00AEEF]" />
            <h2 className="font-display text-lg font-extrabold uppercase tracking-wider text-white">
              5-PLAYER CHAMPION POOL DEPTH MATRIX &amp; FEARLESS SURVIVAL RATING
            </h2>
          </div>
          <span className="font-mono-tech text-xs text-[#8B9BB4]">
            SYNCED LIVE WITH ACTIVE SERIES LOCKOUTS ({lockedMap.size} LOCKED)
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          {ROLES.map((role) => {
            const player = opponent.roster[role];
            const metric = roleMetrics.find((r) => r.role === role);
            return (
              <div
                key={role}
                className="flex flex-col rounded-md border border-slate-400/15 bg-[#090C12]/85 p-3"
              >
                <div className="flex items-center justify-between border-b border-slate-400/12 pb-2">
                  <div>
                    <div className="font-mono-tech text-[10px] font-bold text-[#00AEEF]">
                      {ROLE_LABELS[role]}
                    </div>
                    <div className="font-display text-base font-extrabold text-white">
                      {player.playerName}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[9px] uppercase text-[#8B9BB4]">SURVIVAL</div>
                    <div
                      className={`font-display text-xl font-extrabold tabular-nums ${
                        metric?.status === "COLLAPSE"
                          ? "text-[#FF4655]"
                          : metric?.status === "STRAINED"
                          ? "text-[#FFB020]"
                          : "text-[#00AEEF]"
                      }`}
                    >
                      {metric?.survivalGrade || "A"}
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {player.pool.map((entry) => {
                    const lockInfo = lockedMap.get(entry.champion);
                    return (
                      <div
                        key={entry.champion}
                        title={`${entry.champion} · ${entry.games}G · ${entry.winRate}% WR · ${entry.kda} KDA${
                          lockInfo ? ` · locked G${lockInfo.lockedInGame}` : " · open"
                        }`}
                        className={`flex min-w-0 items-center gap-1 rounded border px-1 py-0.5 ${
                          lockInfo ? "fearless-locked" : "border-slate-500/20 bg-[#111622]"
                        }`}
                      >
                        <ChampionPortrait
                          champion={entry.champion}
                          variant={lockInfo ? "locked" : "plain"}
                          lockedInGame={lockInfo?.lockedInGame}
                          sizeClass="h-6 w-6"
                        />
                        <span className="max-w-[72px] truncate font-display text-[10px] font-bold text-white">
                          {entry.champion}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

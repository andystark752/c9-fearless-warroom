import React from "react";
import { Compass, Eye, Flame, Scale, Target } from "lucide-react";
import type { MapOverlay, TeamProfile } from "../types/warroom";

interface RiftTacticalMapProps {
  opponent: TeamProfile;
  ally: TeamProfile;
  overlay: MapOverlay;
  onSelectOverlay: (overlay: MapOverlay) => void;
  macroCounterPlan: {
    headline: string;
    detail: string;
    priorityObjective: string;
  };
}

export const RiftTacticalMap: React.FC<RiftTacticalMapProps> = ({
  opponent,
  ally,
  overlay,
  onSelectOverlay,
  macroCounterPlan,
}) => {
  const m = opponent.macro;

  return (
    <section className="flex flex-col gap-3">
      <div className="tactical-panel rounded-lg p-3.5">
        {/* Header & Overlay Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-400/12 pb-2.5">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-extrabold uppercase tracking-wider text-white">
                SUMMONER&apos;S RIFT MACRO TELEMETRY
              </span>
              <span className="rounded border border-[#FF4655]/35 bg-[#FF4655]/10 px-1.5 py-0.5 font-mono-tech text-[10px] text-[#FF8A94]">
                SCOUTING: {opponent.tag}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#8B9BB4]">
              Vector macro schematic · 0–15 min jungle pathing, objectives &amp; vision control
              {m.provenance !== "measured" ? " · demo metrics are simulated estimates" : " · pace, path, and vision overlays marked estimate are derived, not raw GRID fields"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded border border-slate-400/15 bg-[#090C12] p-0.5">
            {(
              [
                { id: "jungle", label: "Jungle Paths", icon: Compass },
                { id: "objectives", label: "Objectives", icon: Flame },
                { id: "vision", label: "Vision", icon: Eye },
                { id: "sidedelta", label: "Side Delta", icon: Scale },
              ] as const
            ).map((btn) => {
              const Icon = btn.icon;
              const active = overlay === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => onSelectOverlay(btn.id)}
                  className={`flex items-center gap-1 rounded px-2 py-1 font-display text-[11px] font-bold tracking-wider transition ${
                    active
                      ? "bg-[#00AEEF] text-[#090C12]"
                      : "text-[#8B9BB4] hover:text-white"
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tactical SVG Summoner's Rift Map OR Side Delta Comparison */}
        {overlay === "sidedelta" ? (
          <div className="mt-3 space-y-3 rounded-md border border-slate-400/12 bg-[#090C12] p-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold uppercase tracking-wider text-white">
                BLUE VS RED SIDE PERFORMANCE DELTA
              </span>
              <span className="font-mono-tech text-[11px] text-[#8B9BB4] tabular-nums">
                SAMPLE: {opponent.gamesPlayed} GAMES
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded border border-[#00AEEF]/30 bg-[#00AEEF]/8 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#00AEEF]">
                  {opponent.tag} ON BLUE SIDE
                </div>
                <div className="mt-1 font-display text-3xl font-extrabold text-white tabular-nums">
                  {m.blueWinRate}%
                </div>
                <div className="mt-1 text-[11px] text-[#8B9BB4]">
                  {m.estimatedFields.includes("goldDiff15")
                    ? `Avg gold diff ${m.goldDiff15 >= 0 ? "+" : ""}${m.goldDiff15}g (estimate)`
                    : `Avg gold diff ${m.goldDiff15 >= 0 ? "+" : ""}${m.goldDiff15}g`}
                </div>
              </div>

              <div className="rounded border border-[#FF4655]/35 bg-[#FF4655]/8 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#FF4655]">
                  {opponent.tag} ON RED SIDE
                </div>
                <div className="mt-1 font-display text-3xl font-extrabold text-white tabular-nums">
                  {m.redWinRate}%
                </div>
                <div className="mt-1 text-[11px] text-[#8B9BB4]">
                  {m.blueWinRate - m.redWinRate >= 10
                    ? `Vulnerable (-${m.blueWinRate - m.redWinRate}% WR drop on Red)`
                    : "Balanced counter-pick adaptation"}
                </div>
              </div>
            </div>

            {/* Pace & Early Gold Comparison */}
            <div className="space-y-2 pt-1">
              {[
                { label: "EARLY PACE EST.", opp: m.earlyPace, our: ally.macro.earlyPace },
                { label: "MID PACE EST.", opp: m.midPace, our: ally.macro.midPace },
                { label: "LATE PACE EST.", opp: m.latePace, our: ally.macro.latePace },
              ].map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between font-mono-tech text-[10px] text-[#8B9BB4] tabular-nums">
                    <span>{row.label}</span>
                    <span>
                      <strong className="text-[#00AEEF]">{ally.tag} {row.our}</strong> vs{" "}
                      <strong className="text-[#FF4655]">{opponent.tag} {row.opp}</strong>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full bg-[#00AEEF]" style={{ width: `${row.our}%` }} />
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full bg-[#FF4655]" style={{ width: `${row.opp}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="relative mt-3 overflow-hidden rounded-md border border-slate-400/15 bg-[#070A10]">
            <svg
              viewBox="0 0 100 100"
              className="mx-auto aspect-square w-full max-h-[385px]"
              role="img"
              aria-label="Summoner's Rift Tactical Macro Schematic"
            >
              <defs>
                <radialGradient id="riftGlowBlue" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#00AEEF" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#00AEEF" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="riftGlowRed" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FF4655" stopOpacity="0.48" />
                  <stop offset="100%" stopColor="#FF4655" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="riftGlowAmber" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FFB020" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#FFB020" stopOpacity="0" />
                </radialGradient>
                <marker
                  id="arrowAmber"
                  viewBox="0 0 10 10"
                  refX="7"
                  refY="5"
                  markerWidth="4.5"
                  markerHeight="4.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#FFB020" />
                </marker>
                <marker
                  id="arrowRed"
                  viewBox="0 0 10 10"
                  refX="7"
                  refY="5"
                  markerWidth="4.5"
                  markerHeight="4.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#FF4655" />
                </marker>
              </defs>

              {/* Tactical Grid */}
              <g stroke="rgba(148,163,184,0.08)" strokeWidth="0.25">
                {[20, 40, 60, 80].map((v) => (
                  <React.Fragment key={v}>
                    <line x1={v} y1="6" x2={v} y2="94" />
                    <line x1="6" y1={v} x2="94" y2={v} />
                  </React.Fragment>
                ))}
              </g>

              {/* Outer Rift Frame */}
              <rect
                x="6"
                y="6"
                width="88"
                height="88"
                rx="4"
                fill="#0A0F1A"
                stroke="rgba(0,174,239,0.28)"
                strokeWidth="0.6"
              />

              {/* River Band (NW to SE diagonal) */}
              <path
                d="M 18 18 Q 36 36, 50 50 Q 64 64, 82 82"
                fill="none"
                stroke="rgba(0,174,239,0.14)"
                strokeWidth="7.5"
                strokeLinecap="round"
              />

              {/* Three Lanes Wireframe */}
              <g stroke="rgba(148,163,184,0.24)" strokeWidth="1.2" fill="none">
                {/* Top Lane */}
                <polyline points="15,82 14,16 82,14" />
                {/* Bot Lane */}
                <polyline points="18,86 86,85 86,18" />
                {/* Mid Lane */}
                <line x1="17" y1="83" x2="83" y2="17" />
              </g>

              {/* Jungle Quadrant Outlines */}
              <g stroke="rgba(148,163,184,0.12)" strokeWidth="0.45" fill="rgba(17,22,34,0.55)">
                <polygon points="21,21 44,21 21,44" />
                <polygon points="56,21 79,21 79,44" />
                <polygon points="21,56 21,79 44,79" />
                <polygon points="56,79 79,79 79,56" />
              </g>

              {/* Blue & Red Nexuses */}
              <circle cx="14" cy="86" r="4" fill="rgba(0,174,239,0.2)" stroke="#00AEEF" strokeWidth="0.8" />
              <text x="14" y="87.2" textAnchor="middle" fill="#00AEEF" fontSize="2.7" fontWeight="700">
                BLUE
              </text>

              <circle cx="86" cy="14" r="4" fill="rgba(255,70,85,0.2)" stroke="#FF4655" strokeWidth="0.8" />
              <text x="86" y="15.2" textAnchor="middle" fill="#FF4655" fontSize="2.7" fontWeight="700">
                RED
              </text>

              {/* Baron / Grubs Pit & Dragon Pit */}
              <circle cx="34" cy="33" r="3.4" fill="#090C12" stroke="#FFB020" strokeWidth="0.6" strokeDasharray="1.5 1" />
              <text x="34" y="28.3" textAnchor="middle" fill="#FFB020" fontSize="2.4" fontWeight="700">
                GRUBS / BARON
              </text>

              <circle cx="66" cy="67" r="3.4" fill="#090C12" stroke="#00AEEF" strokeWidth="0.6" strokeDasharray="1.5 1" />
              <text x="66" y="73.5" textAnchor="middle" fill="#00AEEF" fontSize="2.4" fontWeight="700">
                DRAGON PIT
              </text>

              {/* OVERLAY 1: JUNGLE PATHS (0–14m) */}
              {overlay === "jungle" &&
                m.junglePaths.map((arc, idx) => {
                  const pts = arc.points.map(([x, y]) => `${x},${y}`).join(" ");
                  const last = arc.points[arc.points.length - 1];
                  const isPrimary = idx === 0;
                  return (
                    <g key={arc.id}>
                      <polyline
                        points={pts}
                        fill="none"
                        stroke={isPrimary ? "#FF4655" : "#FFB020"}
                        strokeWidth={isPrimary ? "1.3" : "0.95"}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="rift-path-flow"
                        markerEnd={isPrimary ? "url(#arrowRed)" : "url(#arrowAmber)"}
                      />
                      <circle
                        cx={last[0]}
                        cy={last[1]}
                        r={isPrimary ? 5.2 : 3.8}
                        fill={isPrimary ? "url(#riftGlowRed)" : "url(#riftGlowAmber)"}
                      />
                      <rect
                        x={Math.min(72, Math.max(8, last[0] - 11))}
                        y={Math.min(86, Math.max(8, last[1] - 6.5))}
                        width="22"
                        height="4.8"
                        rx="1"
                        fill="rgba(9,12,18,0.88)"
                        stroke={isPrimary ? "#FF4655" : "#FFB020"}
                        strokeWidth="0.35"
                      />
                      <text
                        x={Math.min(72, Math.max(8, last[0] - 11)) + 11}
                        y={Math.min(86, Math.max(8, last[1] - 6.5)) + 3.3}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="2.3"
                        fontWeight="700"
                      >
                        {arc.gankLane} {arc.frequencyPct}%{m.estimatedFields.includes("junglePaths") ? " EST" : ""} · {arc.timingWindow.slice(0, 5)}
                      </text>
                    </g>
                  );
                })}

              {/* OVERLAY 2: OBJECTIVES */}
              {overlay === "objectives" && (
                <g>
                  <circle cx="34" cy="33" r="10" fill="url(#riftGlowAmber)" />
                  <circle cx="66" cy="67" r="11" fill="url(#riftGlowBlue)" />

                  <rect x="11" y="37" width="32" height="11" rx="1.4" fill="rgba(9,12,18,0.9)" stroke="#FFB020" strokeWidth="0.45" />
                  <text x="13" y="41.2" fill="#FFB020" fontSize="2.4" fontWeight="700">
                    VOID GRUBS: {m.avgGrubs}/G
                  </text>
                  <text x="13" y="45.4" fill="#CBD5E1" fontSize="2.1">
                    FIRST MOVE{m.estimatedFields.includes("firstMoveLeadSec") ? " EST" : ""}: {m.firstMoveLeadSec.grubs >= 0 ? `+${m.firstMoveLeadSec.grubs}s` : `${m.firstMoveLeadSec.grubs}s`} · BARON {m.avgBarons}
                  </text>

                  <rect x="52" y="51" width="34" height="11" rx="1.4" fill="rgba(9,12,18,0.9)" stroke="#00AEEF" strokeWidth="0.45" />
                  <text x="54" y="55.2" fill="#00AEEF" fontSize="2.4" fontWeight="700">
                    FIRST DRAGON: {m.firstDragonRate}%
                  </text>
                  <text x="54" y="59.4" fill="#CBD5E1" fontSize="2.1">
                    AVG DRAKES: {m.avgDragons}/G · LEAD{m.estimatedFields.includes("firstMoveLeadSec") ? " EST" : ""} +{m.firstMoveLeadSec.dragon}s
                  </text>
                </g>
              )}

              {/* OVERLAY 3: VISION & WARDS */}
              {overlay === "vision" &&
                m.visionZones.map((z) => (
                  <g key={z.id}>
                    <circle
                      cx={z.x}
                      cy={z.y}
                      r={z.radius}
                      fill={z.controlPct >= 70 ? "url(#riftGlowRed)" : "url(#riftGlowBlue)"}
                      stroke={z.controlPct >= 70 ? "#FF4655" : "#00AEEF"}
                      strokeWidth="0.45"
                      strokeDasharray="1.6 1"
                    />
                    <circle cx={z.x} cy={z.y} r="1.1" fill="#FFFFFF" />
                    <text
                      x={z.x}
                      y={z.y - z.radius + 3.2}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="2.3"
                      fontWeight="700"
                    >
                      {z.label} ({z.controlPct}%{m.estimatedFields.includes("visionZones") ? " EST" : ""})
                    </text>
                  </g>
                ))}
            </svg>

            {/* Bottom Map Legend Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-400/12 bg-[#090C12]/90 px-3 py-1.5 text-[10px] text-[#8B9BB4]">
              <span>
                GANK SPLIT{m.estimatedFields.includes("gankSplit") ? " (UNMEASURED)" : ""}:{" "}
                <strong className="font-mono-tech text-white tabular-nums">
                  TOP {m.gankSplit.top}% / MID {m.gankSplit.mid}% / BOT {m.gankSplit.bot}%
                </strong>
              </span>
              <span>
                GOLD DIFF{m.estimatedFields.includes("goldDiff15") ? " (EST.)" : ""}:{" "}
                <strong
                  className={`font-mono-tech tabular-nums ${
                    m.goldDiff15 >= 0 ? "text-[#FFB020]" : "text-[#00AEEF]"
                  }`}
                >
                  {m.goldDiff15 >= 0 ? `+${m.goldDiff15}` : m.goldDiff15}g
                </strong>
              </span>
              <span>
                VISION/MIN:{" "}
                <strong className="font-mono-tech text-white tabular-nums">{m.visionPerMin}</strong>
              </span>
            </div>
          </div>
        )}

        {/* Compact Telemetry KPI Row */}
        <div className="mt-3 grid grid-cols-4 gap-2">
          {[
            { label: "FIRST BLOOD", value: `${m.firstBloodRate}%` },
            { label: "FIRST TOWER", value: `${m.firstTowerRate}%` },
            { label: "VOID GRUBS", value: `${m.avgGrubs}/G` },
            { label: "AVG DURATION", value: `${m.avgDurationMin}m` },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded border border-slate-400/12 bg-[#090C12]/80 px-2.5 py-2 text-center"
            >
              <div className="text-[9px] font-semibold uppercase tracking-wider text-[#8B9BB4]">
                {kpi.label}
              </div>
              <div className="mt-0.5 font-display text-lg font-extrabold text-white tabular-nums">
                {kpi.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Dynamic Macro Counter-Plan Callout */}
      <div className="tactical-panel tactical-panel-glow rounded-lg p-3.5">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 rounded border border-[#00AEEF]/40 bg-[#00AEEF]/12 p-1.5 text-[#00AEEF]">
            <Target className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-sm font-extrabold uppercase tracking-wider text-[#00AEEF]">
                {macroCounterPlan.headline}
              </span>
              <span className="rounded border border-[#FFB020]/40 bg-[#FFB020]/10 px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-[#FFB020]">
                {macroCounterPlan.priorityObjective}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              {macroCounterPlan.detail}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

import React, { useEffect, useMemo, useState } from "react";
import {
  Ban,
  ChevronRight,
  Cpu,
  Lock,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { ALL_CHAMPIONS, CHAMPION_CATALOG, ROLES } from "../data/demoScrimData";
import type {
  GameDraft,
  LockedChampionInfo,
  Role,
  Side,
  TeamProfile,
} from "../types/warroom";
import { ChampionPortrait } from "./ChampionPortrait";

interface DraftStateMachineProps {
  activeGame: GameDraft;
  maxGames: number;
  allyTeam: TeamProfile;
  opponentTeam: TeamProfile;
  allySide: Side;
  lockedMap: Map<string, LockedChampionInfo>;
  seriesDecided?: boolean;
  onUpdateSlot: (
    kind: "blueBan" | "redBan" | "bluePick" | "redPick",
    index: number,
    champion: string
  ) => void;
  onSimulateOpponentPick: () => void;
  onApplyTopBan: () => void;
  onAdvanceNextGame: () => void;
  onResetCurrentGame: () => void;
  onChangeSide: (side: Side) => void;
}

const DRAFT_ORDER: Array<{ sideKey: "first" | "second"; kind: "ban" | "pick"; slot: number }> = [
  { sideKey: "first", kind: "ban", slot: 1 },
  { sideKey: "second", kind: "ban", slot: 1 },
  { sideKey: "first", kind: "ban", slot: 2 },
  { sideKey: "second", kind: "ban", slot: 2 },
  { sideKey: "first", kind: "ban", slot: 3 },
  { sideKey: "second", kind: "ban", slot: 3 },
  { sideKey: "first", kind: "pick", slot: 1 },
  { sideKey: "second", kind: "pick", slot: 1 },
  { sideKey: "second", kind: "pick", slot: 2 },
  { sideKey: "first", kind: "pick", slot: 2 },
  { sideKey: "first", kind: "pick", slot: 3 },
  { sideKey: "second", kind: "pick", slot: 3 },
  { sideKey: "second", kind: "ban", slot: 4 },
  { sideKey: "first", kind: "ban", slot: 4 },
  { sideKey: "second", kind: "ban", slot: 5 },
  { sideKey: "first", kind: "ban", slot: 5 },
  { sideKey: "second", kind: "pick", slot: 4 },
  { sideKey: "first", kind: "pick", slot: 4 },
  { sideKey: "first", kind: "pick", slot: 5 },
  { sideKey: "second", kind: "pick", slot: 5 },
];

type EditingTarget = {
  kind: "blueBan" | "redBan" | "bluePick" | "redPick";
  index: number;
  role?: Role;
} | null;

export const DraftStateMachine: React.FC<DraftStateMachineProps> = ({
  activeGame,
  maxGames,
  allyTeam,
  opponentTeam,
  allySide,
  lockedMap,
  seriesDecided = false,
  onUpdateSlot,
  onSimulateOpponentPick,
  onApplyTopBan,
  onAdvanceNextGame,
  onResetCurrentGame,
  onChangeSide,
}) => {
  const [editing, setEditing] = useState<EditingTarget>(null);
  const [search, setSearch] = useState("");
  const [lockFilterGame, setLockFilterGame] = useState<number | "ALL">("ALL");

  useEffect(() => {
    if (!editing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEditing(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing]);

  const blueTeam = allySide === "blue" ? allyTeam : opponentTeam;
  const redTeam = allySide === "red" ? allyTeam : opponentTeam;
  const draftFirst: Side = "blue";

  const currentUsed = useMemo(() => {
    const s = new Set<string>();
    activeGame.blueBans.forEach((c) => c && s.add(c));
    activeGame.redBans.forEach((c) => c && s.add(c));
    activeGame.bluePicks.forEach((p) => p.champion && s.add(p.champion));
    activeGame.redPicks.forEach((p) => p.champion && s.add(p.champion));
    return s;
  }, [activeGame]);

  const lockedList = useMemo(() => {
    const arr = [...lockedMap.values()].sort((a, b) => a.lockedInGame - b.lockedInGame);
    if (lockFilterGame === "ALL") return arr;
    return arr.filter((item) => item.lockedInGame === lockFilterGame);
  }, [lockedMap, lockFilterGame]);

  const filteredChampions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_CHAMPIONS.filter((c) => {
      if (q && !c.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [search]);

  const renderBanSlots = (side: Side, bans: string[]) => {
    const kind = side === "blue" ? "blueBan" : "redBan";
    const sideLabel = side === "blue" ? "Blue" : "Red";
    return (
      <div className="grid min-w-0 grid-cols-5 gap-1.5">
        {bans.map((champ, idx) => (
          <button
            key={idx}
            type="button"
            title={champ || `${sideLabel} ban slot ${idx + 1}, empty`}
            aria-label={champ ? `${sideLabel} ban ${idx + 1}: ${champ}` : `${sideLabel} ban slot ${idx + 1}, empty`}
            onClick={() => {
              setEditing({ kind, index: idx });
              setSearch("");
            }}
            className={`flex w-full max-w-[44px] aspect-square items-center justify-center justify-self-center overflow-hidden rounded border transition ${
              champ
                ? "border-[#FF4655]/70 bg-[#090C12]"
                : "border-dashed border-slate-600/50 bg-[#090C12]/70 text-slate-500 hover:border-[#FF4655]/60"
            }`}
          >
            {champ ? (
              <ChampionPortrait champion={champ} variant="ban" sizeClass="h-full w-full" />
            ) : (
              <Ban className="h-3 w-3 opacity-60" />
            )}
          </button>
        ))}
      </div>
    );
  };

  const renderPickRows = (side: Side, picks: GameDraft["bluePicks"], team: TeamProfile) => {
    const kind = side === "blue" ? "bluePick" : "redPick";
    return ROLES.map((role, idx) => {
      const pick = picks[idx] || { role, champion: "" };
      const meta = pick.champion ? CHAMPION_CATALOG[pick.champion] : undefined;
      const isFlex = Boolean(meta && meta.flexRoles.length > 1);
      const playerName = team.roster[role]?.playerName;
      return (
        <button
          key={role}
          type="button"
          onClick={() => {
            setEditing({ kind, index: idx, role });
            setSearch("");
          }}
          className={`flex w-full min-w-0 items-center gap-2 rounded border px-2 py-1.5 text-left transition ${
            pick.champion
              ? side === "blue"
                ? "border-[#00AEEF]/35 bg-gradient-to-r from-[#00AEEF]/14 to-[#090C12] text-white"
                : "border-[#FF4655]/40 bg-gradient-to-r from-[#FF4655]/14 to-[#090C12] text-white"
              : "border-slate-500/20 bg-[#090C12]/75 text-slate-400 hover:border-[#00AEEF]/50"
          }`}
        >
          {pick.champion ? (
            <ChampionPortrait
              champion={pick.champion}
              variant="pick"
              side={side}
              sizeClass="h-8 w-8 sm:h-10 sm:w-10"
            />
          ) : (
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] border border-dashed sm:h-10 sm:w-10 ${
                side === "blue" ? "border-[#00AEEF]/35 text-[#00AEEF]" : "border-[#FF4655]/40 text-[#FF4655]"
              }`}
            >
              <span className="font-mono-tech text-[9px] font-bold">{role}</span>
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-sm font-bold tracking-wide">
              {pick.champion || "Select Champion..."}
            </div>
            <div className="truncate font-mono-tech text-[10px] text-[#8B9BB4]">
              {role}
              {playerName ? ` · ${playerName}` : ""}
            </div>
          </div>
          {isFlex && (
            <span className="ml-1 shrink-0 rounded border border-[#FFB020]/40 bg-[#FFB020]/15 px-1 py-0.5 font-mono-tech text-[9px] font-semibold text-[#FFB020]">
              FLEX
            </span>
          )}
        </button>
      );
    });
  };

  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="tactical-panel min-w-0 rounded-lg p-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-slate-400/12 pb-2.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-base font-extrabold uppercase tracking-wider text-white">
                GAME {activeGame.gameNumber} DRAFT BOARD
              </span>
              <span className="rounded border border-[#00AEEF]/30 bg-[#00AEEF]/10 px-1.5 py-0.5 font-mono-tech text-[10px] text-[#00AEEF]">
                FEARLESS STATE MACHINE
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#8B9BB4]">
              Click any ban or pick slot to edit. Fearless-locked champions are blocked automatically.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#8B9BB4]">
                Ally side
                <select
                  aria-label="Ally map side"
                  value={allySide}
                  onChange={(event) => onChangeSide(event.target.value as Side)}
                  className="rounded border border-slate-500/25 bg-[#090C12] px-2 py-0.5 text-xs text-slate-200"
                >
                  <option value="blue">Blue</option>
                  <option value="red">Red</option>
                </select>
              </label>
              <span
                className="rounded border border-[#00AEEF]/30 bg-[#00AEEF]/10 px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#00AEEF]"
                aria-label="First selection side"
              >
                Blue first
              </span>
            </div>
            <ol className="mt-2 flex flex-wrap gap-1" aria-label="Standard pick and ban turn order">
              {DRAFT_ORDER.map((step, index) => {
                const side = step.sideKey === "first" ? draftFirst : "red";
                return (
                  <li
                    key={`${step.kind}-${index}`}
                    className={`rounded px-1.5 py-0.5 font-mono-tech text-[9px] ${
                      side === "blue" ? "bg-[#00AEEF]/15 text-[#00AEEF]" : "bg-[#FF4655]/15 text-[#FF8A94]"
                    }`}
                  >
                    {index + 1}. {side === "blue" ? "B" : "R"} {step.kind} {step.slot}
                  </li>
                );
              })}
            </ol>
          </div>
          <button
            type="button"
            onClick={onResetCurrentGame}
            title="Clear Game Draft"
            className="rounded border border-slate-500/25 bg-[#090C12] p-1.5 text-slate-400 hover:border-slate-400/50 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-3 grid min-w-0 grid-cols-2 gap-3">
          <div className="min-w-0">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
              <span className="truncate text-[#00AEEF]">{blueTeam.tag} BLUE BANS</span>
              <span className="font-mono-tech text-[#8B9BB4] tabular-nums">
                {activeGame.blueBans.filter(Boolean).length}/5
              </span>
            </div>
            {renderBanSlots("blue", activeGame.blueBans)}
          </div>

          <div className="min-w-0">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
              <span className="truncate text-[#FF4655]">{redTeam.tag} RED BANS</span>
              <span className="font-mono-tech text-[#8B9BB4] tabular-nums">
                {activeGame.redBans.filter(Boolean).length}/5
              </span>
            </div>
            {renderBanSlots("red", activeGame.redBans)}
          </div>
        </div>

        <div className="mt-3.5 grid min-w-0 grid-cols-2 gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#00AEEF]">
              <span className="truncate">{blueTeam.name} (BLUE)</span>
              <span>{allySide === "blue" ? "ALLY" : "OPP"}</span>
            </div>
            {renderPickRows("blue", activeGame.bluePicks, blueTeam)}
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#FF4655]">
              <span className="truncate">{redTeam.name} (RED)</span>
              <span>{allySide === "red" ? "ALLY" : "OPP"}</span>
            </div>
            {renderPickRows("red", activeGame.redPicks, redTeam)}
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onApplyTopBan}
            className="flex items-center justify-center gap-1.5 rounded border border-[#FFB020]/45 bg-[#FFB020]/12 px-2 py-2 font-display text-xs font-bold tracking-wider text-[#FFB020] transition hover:bg-[#FFB020]/22"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>APPLY TOP BAN</span>
          </button>

          <button
            type="button"
            onClick={onSimulateOpponentPick}
            className="flex items-center justify-center gap-1.5 rounded border border-slate-400/25 bg-[#161D2D] px-2 py-2 font-display text-xs font-bold tracking-wider text-slate-200 transition hover:border-[#00AEEF]/50 hover:text-white"
          >
            <Cpu className="h-3.5 w-3.5 text-[#00AEEF]" />
            <span>SIM OPP PICK</span>
          </button>

          <button
            type="button"
            disabled={seriesDecided || activeGame.gameNumber >= maxGames}
            onClick={onAdvanceNextGame}
            className="flex items-center justify-center gap-1 rounded border border-[#00AEEF]/50 bg-[#00AEEF]/18 px-2 py-2 font-display text-xs font-bold tracking-wider text-white transition hover:bg-[#00AEEF]/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>NEXT GAME</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="tactical-panel min-w-0 rounded-lg p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-400/12 pb-2">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#FFB020]" />
            <span className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
              FEARLESS LOCKOUT POOL
            </span>
            <span className="rounded bg-[#FFB020]/15 px-1.5 py-0.5 font-mono-tech text-[11px] font-bold text-[#FFB020] tabular-nums">
              {lockedMap.size} LOCKED
            </span>
          </div>

          <div className="flex items-center gap-1">
            {(["ALL", 1, 2, 3, 4] as const)
              .filter((g) => g === "ALL" || g < activeGame.gameNumber)
              .map((g) => (
                <button
                  key={String(g)}
                  type="button"
                  onClick={() => setLockFilterGame(g)}
                  className={`rounded px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold transition ${
                    lockFilterGame === g
                      ? "bg-[#00AEEF] text-[#090C12]"
                      : "bg-[#090C12] text-[#8B9BB4] hover:text-white"
                  }`}
                >
                  {g === "ALL" ? "ALL" : `G${g}`}
                </button>
              ))}
          </div>
        </div>

        {lockedList.length === 0 ? (
          <div className="mt-3 rounded border border-dashed border-slate-600/40 bg-[#090C12]/60 p-4 text-center text-xs text-[#8B9BB4]">
            Game 1 starts with a fresh champion pool (0 locked). Click <strong className="text-white">G2–G5</strong> in the preset bar above to watch Fearless lockouts shatter the opponent&apos;s pool.
          </div>
        ) : (
          <div className="mt-2.5 grid max-h-[280px] grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1.5 overflow-x-hidden overflow-y-auto pr-1">
            {lockedList.map((item) => (
              <div
                key={item.champion}
                className="relative min-w-0 overflow-hidden rounded-[3px]"
                title={`${item.champion} locked in Game ${item.lockedInGame}`}
              >
                <ChampionPortrait
                  champion={item.champion}
                  variant="locked"
                  lockedInGame={item.lockedInGame}
                  sizeClass="aspect-square h-auto w-full"
                />
                <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-[#090C12]/78 px-0.5 py-px text-center font-display text-[8px] font-bold leading-tight text-slate-200">
                  {item.champion}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setEditing(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="champion-picker-title"
            className="tactical-panel w-[min(92vw,680px)] max-w-none rounded-lg p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-400/15 pb-2.5">
              <div className="min-w-0">
                <h3 id="champion-picker-title" className="font-display text-base font-extrabold uppercase tracking-wider text-white">
                  ASSIGN {editing.kind.replace(/([A-Z])/g, " $1").toUpperCase()}
                  {editing.role ? ` (${editing.role})` : ""}
                </h3>
                <p className="text-[11px] text-[#8B9BB4]">
                  Fearless-locked &amp; already-drafted champions are blocked.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close champion picker"
                onClick={() => setEditing(null)}
                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter champion name..."
                className="w-full rounded border border-slate-500/30 bg-[#090C12] py-1.5 pl-8 pr-3 text-xs text-white outline-none focus:border-[#00AEEF]"
              />
            </div>

            <div className="mt-3 grid max-h-[min(60vh,420px)] grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-6">
              <button
                type="button"
                onClick={() => {
                  onUpdateSlot(editing.kind, editing.index, "");
                  setEditing(null);
                }}
                className="col-span-4 rounded border border-dashed border-slate-500/40 bg-[#090C12] px-2 py-1.5 font-mono-tech text-[11px] text-slate-400 hover:border-slate-300 hover:text-white sm:col-span-6"
              >
                (Clear Slot)
              </button>
              {filteredChampions.map((champ) => {
                const lockInfo = lockedMap.get(champ);
                const inCurrent = currentUsed.has(champ);
                const disabled = Boolean(lockInfo || inCurrent);
                return (
                  <button
                    key={champ}
                    type="button"
                    disabled={disabled}
                    title={
                      lockInfo
                        ? `${champ} locked in Game ${lockInfo.lockedInGame}`
                        : inCurrent
                        ? `${champ} already in this draft`
                        : champ
                    }
                    aria-label={
                      lockInfo
                        ? `${champ}, Fearless locked in Game ${lockInfo.lockedInGame}`
                        : inCurrent
                        ? `${champ}, already drafted`
                        : champ
                    }
                    onClick={() => {
                      onUpdateSlot(editing.kind, editing.index, champ);
                      setEditing(null);
                    }}
                    className={`flex min-w-0 flex-col items-center gap-1 rounded border px-1 py-1.5 text-center transition ${
                      disabled
                        ? "cursor-not-allowed border-slate-700 bg-slate-900/60 opacity-55"
                        : "border-slate-500/20 bg-[#090C12] text-slate-200 hover:border-[#00AEEF] hover:bg-[#00AEEF]/12 hover:text-white"
                    }`}
                  >
                    <ChampionPortrait
                      champion={champ}
                      variant={lockInfo ? "locked" : "plain"}
                      lockedInGame={lockInfo?.lockedInGame}
                      sizeClass="h-12 w-12"
                    />
                    <div className="w-full truncate font-display text-[11px] font-bold">{champ}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

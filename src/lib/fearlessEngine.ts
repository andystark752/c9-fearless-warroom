import { CHAMPION_CATALOG, ROLES } from "../data/demoScrimData";
import type {
  FlexThreat,
  GameDraft,
  LockedChampionInfo,
  RoleCollapseMetric,
  SeriesMatchup,
  TargetBanRecommendation,
  TeamProfile,
} from "../types/warroom";

/**
 * Returns every champion locked out by Fearless Draft rules prior to `activeGameNumber`.
 * In Fearless Draft, any champion picked by EITHER team in Games 1..(N-1) cannot be picked again.
 */
export function getLockedChampionsBeforeGame(
  series: SeriesMatchup,
  activeGameNumber: number
): Map<string, LockedChampionInfo> {
  const locked = new Map<string, LockedChampionInfo>();

  for (const game of series.games) {
    if (game.gameNumber >= activeGameNumber) continue;
    const allySide = series.allySideByGame[game.gameNumber] || "blue";

    for (const p of game.bluePicks) {
      if (!p.champion) continue;
      if (!locked.has(p.champion)) {
        locked.set(p.champion, {
          champion: p.champion,
          lockedInGame: game.gameNumber,
          pickedBy: allySide === "blue" ? "ally" : "opponent",
          role: p.role,
        });
      }
    }
    for (const p of game.redPicks) {
      if (!p.champion) continue;
      if (!locked.has(p.champion)) {
        locked.set(p.champion, {
          champion: p.champion,
          lockedInGame: game.gameNumber,
          pickedBy: allySide === "red" ? "ally" : "opponent",
          role: p.role,
        });
      }
    }
  }

  return locked;
}

/**
 * Computes 5-role opponent champion pool exhaustion & Fearless Collapse status.
 */
export function computeRoleCollapseMetrics(
  opponent: TeamProfile,
  lockedMap: Map<string, LockedChampionInfo>,
  currentGame: GameDraft,
  allySide: "blue" | "red",
  series?: SeriesMatchup
): RoleCollapseMetric[] {
  const activeBans = new Set([...currentGame.blueBans, ...currentGame.redBans].filter(Boolean));
  const allyPicks = new Set(
    (allySide === "blue" ? currentGame.bluePicks : currentGame.redPicks)
      .map((p) => p.champion)
      .filter(Boolean)
  );
  const oppPickedRoles = new Set(
    (allySide === "blue" ? currentGame.redPicks : currentGame.bluePicks)
      .filter((p) => Boolean(p.champion))
      .map((p) => p.role)
  );

  return ROLES.map((role) => {
    const player = opponent.roster[role];
    const pool = player?.pool || [];
    const totalPool = pool.length;

    const available = pool.filter(
      (entry) =>
        !lockedMap.has(entry.champion) &&
        !activeBans.has(entry.champion) &&
        !allyPicks.has(entry.champion)
    );

    const comfortAvailable = available.filter((e) => e.tier === "S" || e.tier === "A");
    const lockedCount = pool.filter(
      (e) => lockedMap.has(e.champion) || activeBans.has(e.champion) || allyPicks.has(e.champion)
    ).length;

    const totalComfort = Math.max(1, pool.filter((e) => e.tier === "S" || e.tier === "A").length);
    const remainingComfort = comfortAvailable.length;
    const roleAlreadyFilled = oppPickedRoles.has(role);

    let status: "HEALTHY" | "STRAINED" | "COLLAPSE" = "HEALTHY";
    if (!roleAlreadyFilled) {
      if (remainingComfort <= 1) status = "COLLAPSE";
      else if (remainingComfort === 2) status = "STRAINED";
    } else if (remainingComfort === 0) {
      status = "COLLAPSE";
    }

    const collapseSeverity = Math.min(
      100,
      Math.round(((totalComfort - remainingComfort) / totalComfort) * 100)
    );

    const survivalGrade: RoleCollapseMetric["survivalGrade"] =
      remainingComfort >= 4
        ? "S"
        : remainingComfort === 3
        ? "A"
        : remainingComfort === 2
        ? "B"
        : remainingComfort === 1
        ? "D"
        : "F";

    const decayCurve = series
      ? series.games
          .filter((game) => game.gameNumber <= (series.format === "BO5" ? 5 : 3))
          .map((game) => {
            const lockedBefore = getLockedChampionsBeforeGame(series, game.gameNumber);
            const bans = new Set([...game.blueBans, ...game.redBans].filter(Boolean));
            return pool.filter(
              (entry) =>
                (entry.tier === "S" || entry.tier === "A") &&
                !lockedBefore.has(entry.champion) &&
                !bans.has(entry.champion)
            ).length;
          })
      : [remainingComfort];

    const fallbackWinRate =
      available.length > 0
        ? Math.min(...available.map((a) => a.winRate))
        : 0;

    return {
      role,
      playerName: player?.playerName || role,
      totalPool,
      remainingComfort,
      remainingTotal: available.length,
      lockedCount,
      status,
      collapseSeverity,
      survivalGrade,
      decayCurve,
      bestAvailable: available.slice(0, 3),
      fallbackWinRate,
    };
  });
}

/**
 * Ranks Top 5 highest-leverage Target Bans for the current game in Fearless Draft.
 */
export function computeTargetBans(
  opponent: TeamProfile,
  roleMetrics: RoleCollapseMetric[],
  lockedMap: Map<string, LockedChampionInfo>,
  currentGame: GameDraft,
  allySide: "blue" | "red"
): TargetBanRecommendation[] {
  const unavailable = new Set([
    ...lockedMap.keys(),
    ...currentGame.blueBans.filter(Boolean),
    ...currentGame.redBans.filter(Boolean),
    ...currentGame.bluePicks.map((p) => p.champion).filter(Boolean),
    ...currentGame.redPicks.map((p) => p.champion).filter(Boolean),
  ]);

  const oppPickedRoles = new Set(
    (allySide === "blue" ? currentGame.redPicks : currentGame.bluePicks)
      .filter((p) => Boolean(p.champion))
      .map((p) => p.role)
  );

  const candidates: TargetBanRecommendation[] = [];

  for (const metric of roleMetrics) {
    if (oppPickedRoles.has(metric.role)) continue;
    const player = opponent.roster[metric.role];
    if (!player) continue;

    for (const entry of player.pool) {
      if (unavailable.has(entry.champion)) continue;

      const meta = CHAMPION_CATALOG[entry.champion];
      const isFlex = Boolean(meta && meta.flexRoles.length > 1);
      const triggersCollapse =
        (entry.tier === "S" || entry.tier === "A") && metric.remainingComfort <= 2;

      const nextBest = metric.bestAvailable.find((b) => b.champion !== entry.champion);
      const fallbackWr = nextBest ? nextBest.winRate : 0;
      const winRateDrop = Math.max(0, entry.winRate - fallbackWr);

      let score = 45;
      score += entry.tier === "S" ? 22 : entry.tier === "A" ? 13 : 4;
      score += Math.min(18, Math.round((entry.winRate - 45) * 0.5));
      score += Math.min(10, entry.games);
      if (triggersCollapse) score += 16;
      if (isFlex) score += 7;

      const leverageScore = Math.min(99, Math.max(35, score));

      const reasonParts: string[] = [];
      if (triggersCollapse) {
        reasonParts.push(
          `Forces ${metric.role} POOL COLLAPSE (${Math.max(0, metric.remainingComfort - 1)} comfort left)`
        );
      } else {
        reasonParts.push(
          `Denies ${entry.tier}-tier ${metric.role} (${entry.winRate}% WR / ${entry.games}G)`
        );
      }
      if (winRateDrop >= 10) {
        reasonParts.push(`-${winRateDrop}% WR drop to ${nextBest ? nextBest.champion : "off-meta"}`);
      }
      if (isFlex && meta) {
        reasonParts.push(`Breaks ${meta.flexRoles.join("/")} flex`);
      }

      candidates.push({
        champion: entry.champion,
        targetRole: metric.role,
        playerName: player.playerName,
        leverageScore,
        triggersCollapse,
        isFlexDisruption: isFlex,
        winRateDrop,
        rationale: reasonParts.join(" · "),
      });
    }
  }

  // Deduplicate by champion name keeping highest leverage score
  const dedup = new Map<string, TargetBanRecommendation>();
  for (const c of candidates) {
    const prev = dedup.get(c.champion);
    if (!prev || c.leverageScore > prev.leverageScore) {
      dedup.set(c.champion, c);
    }
  }

  return [...dedup.values()]
    .sort((a, b) => b.leverageScore - a.leverageScore)
    .slice(0, 5);
}

/**
 * Detects ambiguous flex picks on the active board and recommends legal Fearless counters.
 */
export function detectFlexThreats(
  currentGame: GameDraft,
  lockedMap: Map<string, LockedChampionInfo>,
  allySide: "blue" | "red"
): FlexThreat[] {
  const unavailable = new Set([
    ...lockedMap.keys(),
    ...currentGame.blueBans.filter(Boolean),
    ...currentGame.redBans.filter(Boolean),
    ...currentGame.bluePicks.map((p) => p.champion).filter(Boolean),
    ...currentGame.redPicks.map((p) => p.champion).filter(Boolean),
  ]);

  const oppPicks = allySide === "blue" ? currentGame.redPicks : currentGame.bluePicks;
  const threats: FlexThreat[] = [];

  for (const pick of oppPicks) {
    if (!pick.champion) continue;
    const meta = CHAMPION_CATALOG[pick.champion];
    if (!meta) continue;

    const counters = meta.counteredBy
      .filter((c) => !unavailable.has(c))
      .slice(0, 3)
      .map((counterName) => {
        const cm = CHAMPION_CATALOG[counterName];
        return {
          champion: counterName,
          role: cm?.primaryRole || pick.role,
          winRateDelta: null,
          lanePrio: cm?.lanePrio || 0,
          note:
            meta.flexRoles.length > 1
              ? `Catalog counter vs ${meta.flexRoles.slice(0, 2).join("/")} flex`
              : `Catalog counter vs ${meta.archetype}`,
        };
      });

    if (meta.flexRoles.length > 1 || counters.length > 0) {
      threats.push({
        champion: pick.champion,
        possibleRoles: meta.flexRoles,
        confidencePct: 0,
        counters,
      });
    }
  }

  return threats.slice(0, 3);
}

/**
 * Computes overall Series Pressure Index (0–100) from Fearless lockouts & collapse alerts.
 */
export function computeSeriesPressureIndex(
  roleMetrics: RoleCollapseMetric[],
  lockedCount: number
): number {
  const collapseRoles = roleMetrics.filter((r) => r.status === "COLLAPSE").length;
  const strainedRoles = roleMetrics.filter((r) => r.status === "STRAINED").length;
  const raw = Math.round(lockedCount * 1.35 + collapseRoles * 16 + strainedRoles * 7);
  return Math.min(99, Math.max(12, raw));
}

/**
 * Generates dynamic coaching callout connecting draft collapse state to 0–15m Rift macro.
 */
export function generateMacroCounterPlan(
  opponent: TeamProfile,
  roleMetrics: RoleCollapseMetric[],
  gameNumber: number
): { headline: string; detail: string; priorityObjective: string } {
  const collapsed = roleMetrics.filter((r) => r.status === "COLLAPSE");
  const topGank = opponent.macro.gankSplit;
  const mainLane =
    topGank.mid >= topGank.top && topGank.mid >= topGank.bot
      ? "MID"
      : topGank.top >= topGank.bot
      ? "TOP"
      : "BOT";

  if (collapsed.length > 0) {
    const target = collapsed[0];
    return {
      headline: `EXPLOIT ${target.role} POOL COLLAPSE IN GAME ${gameNumber}`,
      detail: `${opponent.name}'s ${target.playerName} is down to ${target.remainingComfort} comfort pick${
        target.remainingComfort === 1 ? "" : "s"
      } (fallback ${target.fallbackWinRate}% WR). Pair a Round-1 target ban with 03:15 jungle hover around ${mainLane} to deny their ${
        opponent.macro.gankSplit[mainLane.toLowerCase() as "top" | "mid" | "bot"]
      }% early transition.`,
      priorityObjective:
        opponent.macro.avgGrubs < 3.6
          ? `VOID GRUBS — ${opponent.macro.avgGrubs}/game${opponent.macro.provenance === "measured" ? "" : " (estimate)"}`
          : `DRAGON #1 — first dragon ${opponent.macro.firstDragonRate}%${opponent.macro.provenance === "measured" ? "" : " (estimate)"}`,
    };
  }

  return {
    headline: `BLEED ${opponent.tag}'S ${mainLane}-CENTRIC POOL EARLY`,
    detail: `${opponent.name} wins ${opponent.macro.blueWinRate}% on Blue vs ${opponent.macro.redWinRate}% on Red. Early path lean is ${mainLane} ${
      opponent.macro.gankSplit[mainLane.toLowerCase() as "top" | "mid" | "bot"]
    }%${opponent.macro.estimatedFields.includes("gankSplit") ? " (estimate)" : ""}. Handshake meta picks in Game ${gameNumber} to lock out their S-tier pool before later Fearless games.`,
    priorityObjective: `FIRST MOVE: ${
      opponent.macro.firstDragonRate > 58 ? "Contest Dragon #1 at 05:00" : "Stack 6 Void Grubs at 06:00"
    }`,
  };
}

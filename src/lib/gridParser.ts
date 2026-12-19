import { ROLES } from "../data/demoScrimData";
import type {
  GameDraft,
  GridIndexPayload,
  GridPipelineStats,
  Role,
  SeriesMatchup,
  Side,
  TeamProfile,
} from "../types/warroom";
import { inferTeamRoles, readItemNames, readUnitKills, type RoleInferencePlayer } from "./roleInference";
import {
  emptyGame,
  ensurePlanningGame,
  maxGamesForFormat,
  parseSeriesFormat,
} from "./seriesPlanning";

/**
 * Prior local ingest benchmark from `npm run ingest:grid`.
 * Shown only as a labeled historical benchmark, not as a live measurement.
 */
export const VERIFIED_LOCAL_BENCHMARK: GridPipelineStats = {
  filesScanned: 745,
  validSeries: 727,
  skippedSeries: 18,
  bo5Series: 130,
  totalGames: 1695,
  totalDraftActions: 33882,
  totalEnvelopes: 1614668,
  totalEvents: 1792202,
  uniqueTeams: 44,
  uniqueChampions: 156,
  compressedMB: 353.8,
  elapsedMs: 67756,
  msPerSeries: 90.95,
  throughputMBs: 5.2,
};

function makeTag(name: string): string {
  const words = name.replace(/[^a-zA-Z0-9 ]/g, "").trim().split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

function clampPace(value: number): number {
  return Math.min(95, Math.max(35, Math.round(value)));
}

function hydrateTeamProfile(raw: GridIndexPayload["teams"][number]): TeamProfile {
  const roster = {} as TeamProfile["roster"];
  for (const role of ROLES) {
    const r = raw.roster?.[role];
    roster[role] = {
      role,
      playerName: (r?.playerName || role).trim(),
      pool: (r?.pool || []).slice(0, 8),
    };
  }

  const earlyPace = clampPace(raw.firstBloodRate * 0.55 + raw.firstTowerRate * 0.45);
  const midPace = clampPace(raw.winRate * 0.6 + raw.avgGrubs * 6);
  const latePace = clampPace(raw.avgBarons * 42 + 30);
  const estimatedFields = [
    "earlyPace",
    "midPace",
    "latePace",
    "gankSplit",
    "junglePaths",
    "visionZones",
    "firstMoveLeadSec",
    "goldDiff10",
    "goldDiff15",
  ];
  if (raw.avgHerald == null) estimatedFields.push("avgHerald");

  return {
    id: raw.id,
    name: raw.name,
    tag: makeTag(raw.name),
    region: "GRID LIVE",
    gamesPlayed: raw.gamesPlayed,
    winRate: raw.winRate,
    macro: {
      blueWinRate: raw.blueWinRate,
      redWinRate: raw.redWinRate,
      firstBloodRate: raw.firstBloodRate,
      firstTowerRate: raw.firstTowerRate,
      firstDragonRate: raw.firstDragonRate,
      avgGrubs: raw.avgGrubs,
      avgHerald: raw.avgHerald ?? 0,
      avgDragons: raw.avgDragons,
      avgBarons: raw.avgBarons,
      avgDurationMin: raw.avgDurationMin,
      visionPerMin: raw.visionPerMin,
      goldDiff10: 0,
      goldDiff15: Math.round(raw.avgGoldDiff),
      earlyPace,
      midPace,
      latePace,
      gankSplit: { top: 0, mid: 0, bot: 0 },
      firstMoveLeadSec: { grubs: 0, dragon: 0, baron: 0 },
      junglePaths: [
        {
          id: "g-p1",
          label: "Schematic path · not a measured route",
          frequencyPct: 0,
          gankLane: "TOP",
          timingWindow: "n/a",
          points: [
            [78, 22],
            [58, 24],
            [36, 33],
            [24, 24],
          ],
        },
      ],
      visionZones: [
        {
          id: "g-v1",
          label: "Vision / min estimate",
          x: 50,
          y: 50,
          radius: 10,
          controlPct: Math.min(88, Math.round(raw.visionPerMin * 20)),
        },
      ],
      provenance: "measured",
      estimatedFields,
    },
    roster,
    topBannedAgainst: raw.topBannedAgainst || [],
  };
}

function playersToInference(
  players: Array<{
    name?: string;
    champion?: string;
    role?: string;
    roles?: Array<string | { id?: string; name?: string }>;
    items?: string[];
    neutralKills?: number;
    minionKills?: number;
    visionScore?: number;
    roleSource?: string;
    character?: { name?: string };
    inventory?: { items?: Array<{ name?: string }> };
    unitKills?: Array<{ unitName?: string; count?: number }>;
  }>
): RoleInferencePlayer[] {
  return players.slice(0, 5).map((player) => ({
    name: player.name,
    champion: player.champion || player.character?.name || "",
    role: player.role,
    roles: player.roles,
    items: player.items || readItemNames(player.inventory),
    neutralKills: player.neutralKills ?? readUnitKills(player.unitKills, "neutralMinion"),
    minionKills: player.minionKills ?? readUnitKills(player.unitKills, "minion"),
    visionScore: player.visionScore,
    roleSource: player.roleSource,
  }));
}

function picksFromPlayers(
  players: Array<{ name?: string; champion?: string; character?: { name?: string }; role?: string } & RoleInferencePlayer>
): GameDraft["bluePicks"] {
  const prepared = playersToInference(players).map((player) => {
    const trusted = player.roleSource === "inferred-v2";
    const hasTelemetry =
      (player.neutralKills || 0) > 0 || (player.minionKills || 0) > 0 || (player.items || []).length > 0;
    if (trusted || hasTelemetry) return player;
    // Older indexes stored roles by list position. Ignore those and infer again.
    return { ...player, role: undefined, roles: undefined };
  });
  const inferred = inferTeamRoles(prepared);
  const byRole = new Map<Role, string>();
  players.slice(0, 5).forEach((player, index) => {
    const role = inferred[index];
    byRole.set(role, player.champion || player.character?.name || "");
  });
  return ROLES.map((role) => ({ role, champion: byRole.get(role) || "" }));
}

function padBans(bans: string[]): string[] {
  const next = bans.filter(Boolean).slice(0, 5);
  while (next.length < 5) next.push("");
  return next;
}

function winnerOf(blueWon: boolean | undefined, redWon: boolean | undefined): Side | undefined {
  if (blueWon) return "blue";
  if (redWon) return "red";
  return undefined;
}

function buildMatchupFromSeries(args: {
  id: string;
  event: string;
  stage?: string;
  format?: string;
  ally: TeamProfile;
  opponent: TeamProfile;
  games: GameDraft[];
  allySideByGame: Record<number, Side>;
  firstSelectionByGame: Record<number, Side>;
  teamScores?: number[];
}): SeriesMatchup {
  const format = parseSeriesFormat(args.format, args.games.length, args.teamScores || []);
  const maxGames = maxGamesForFormat(format);
  const games = args.games.filter((game) => game.gameNumber <= maxGames);
  return ensurePlanningGame({
    id: args.id,
    label: `${args.ally.name} vs ${args.opponent.name} (${format} · ${args.event})`,
    event: args.stage ? `${args.event} · ${args.stage}` : args.event,
    format,
    allyTeam: args.ally,
    opponentTeam: args.opponent,
    allySideByGame: args.allySideByGame,
    firstSelectionByGame: args.firstSelectionByGame,
    games,
  });
}

/**
 * Parses either a pre-indexed `.local-data/grid-index.json` OR a raw GRID `.jsonl` / `.json` match feed
 * directly in the browser without uploading anything to any server.
 */
export function parseUploadedGridText(
  text: string,
  fileName: string
): { matchups: SeriesMatchup[]; stats: GridPipelineStats; sourceLabel: string } {
  const t0 = performance.now();
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("The selected file is empty.");
  }

  if (trimmed.startsWith("{") && trimmed.includes("grid-lol-warroom-v1")) {
    const payload = JSON.parse(trimmed) as GridIndexPayload;
    const teamMap = new Map<string, TeamProfile>();
    for (const rawTeam of payload.teams || []) {
      teamMap.set(rawTeam.id, hydrateTeamProfile(rawTeam));
    }
    const allTeams = [...teamMap.values()];
    const matchups: SeriesMatchup[] = [];

    if (Array.isArray(payload.featuredSeries) && payload.featuredSeries.length > 0) {
      for (const series of payload.featuredSeries.slice(0, 12)) {
        if (!series.teams || series.teams.length < 2) continue;
        const ally = teamMap.get(series.teams[0].id);
        const opponent = teamMap.get(series.teams[1].id);
        if (!ally || !opponent) continue;

        const games: GameDraft[] = [];
        const allySideByGame: Record<number, Side> = {};
        const firstSelectionByGame: Record<number, Side> = {};

        for (const srcGame of series.games || []) {
          const blueTeam = srcGame.teams.find((team) => team.side === "blue") || srcGame.teams[0];
          const redTeam = srcGame.teams.find((team) => team.side === "red") || srcGame.teams[1];
          if (!blueTeam || !redTeam) continue;
          const gameNumber = srcGame.gameNumber || games.length + 1;
          allySideByGame[gameNumber] = blueTeam.id === ally.id ? "blue" : "red";
          // Official Fearless draft: Blue side always bans and picks first.
          firstSelectionByGame[gameNumber] = "blue";

          games.push({
            gameNumber,
            winner: winnerOf(blueTeam.won, redTeam.won),
            blueBans: padBans(
              (srcGame.draftActions || [])
                .filter((action) => action.type === "ban" && action.teamId === blueTeam.id)
                .map((action) => action.champion)
            ),
            redBans: padBans(
              (srcGame.draftActions || [])
                .filter((action) => action.type === "ban" && action.teamId === redTeam.id)
                .map((action) => action.champion)
            ),
            bluePicks: picksFromPlayers(blueTeam.players || []),
            redPicks: picksFromPlayers(redTeam.players || []),
          });
        }

        matchups.push(
          buildMatchupFromSeries({
            id: `grid-${series.id}`,
            event: series.event,
            stage: series.stage,
            format: series.format,
            ally,
            opponent,
            games,
            allySideByGame,
            firstSelectionByGame,
            teamScores: series.teams.map((team) => team.score),
          })
        );
      }
    }

    if (matchups.length === 0 && allTeams.length >= 2) {
      matchups.push(
        ensurePlanningGame({
          id: "grid-pair-0",
          label: `${allTeams[0].name} vs ${allTeams[1].name} (GRID Live)`,
          event: "Local GRID Dataset",
          format: "BO5",
          allyTeam: allTeams[0],
          opponentTeam: allTeams[1],
          allySideByGame: { 1: "blue" },
          firstSelectionByGame: { 1: "blue" },
          games: [emptyGame(1)],
        })
      );
    }

    if (matchups.length === 0) {
      throw new Error("GRID index loaded, but no usable team matchups were found.");
    }

    return {
      matchups,
      stats: payload.stats,
      sourceLabel: `LOCAL GRID INDEX (${fileName})`,
    };
  }

  const lines = trimmed.split(/\r?\n/).filter(Boolean);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let lastFull: any = null;
  let totalEvents = 0;
  let parsedLines = 0;

  for (const line of lines) {
    try {
      const env = JSON.parse(line);
      parsedLines++;
      const evs = Array.isArray(env.events) ? env.events : [];
      totalEvents += evs.length;
      for (const ev of evs) {
        if (ev.includesFullState && ev.seriesState) {
          lastFull = ev.seriesState;
        }
      }
    } catch {
      // skip malformed line
    }
  }

  if (parsedLines === 0) {
    throw new Error("Could not parse this file as GRID JSON or JSONL.");
  }

  if (!lastFull || !Array.isArray(lastFull.games) || lastFull.games.length === 0) {
    throw new Error(
      "No valid GRID seriesState found. Upload .local-data/grid-index.json (generated via npm run ingest:grid) or an uncompressed GRID .jsonl match file."
    );
  }

  const rawTeams = lastFull.teams || [];
  const t1Name = rawTeams[0]?.name || "Blue Squad";
  const t2Name = rawTeams[1]?.name || "Red Squad";
  const t1Id = String(rawTeams[0]?.id || "team-1");
  const t2Id = String(rawTeams[1]?.id || "team-2");

  const objectiveCount = (
    objectives: Array<{ type?: string; id?: string; completionCount?: number; completedFirst?: boolean }> | undefined,
    matcher: (type: string) => boolean
  ) => {
    let count = 0;
    let first = false;
    for (const obj of objectives || []) {
      const type = String(obj.type || obj.id || "");
      if (!matcher(type)) continue;
      count += Number(obj.completionCount || 0);
      if (obj.completedFirst) first = true;
    }
    return { count, first };
  };

  const makeQuickProfile = (id: string, name: string): TeamProfile => {
    const roster = {} as TeamProfile["roster"];
    for (const role of ROLES) {
      roster[role] = { role, playerName: role, pool: [] };
    }
    let gamesPlayed = 0;
    let wins = 0;
    let blueGames = 0;
    let blueWins = 0;
    let redGames = 0;
    let redWins = 0;
    let firstBloods = 0;
    let firstTowers = 0;
    let firstDragons = 0;
    let totalGrubs = 0;
    let totalHeralds = 0;
    let totalDragons = 0;
    let totalBarons = 0;
    let totalDurationSec = 0;
    let totalVision = 0;
    let totalGoldDiff = 0;
    const bansAgainst = new Map<string, number>();
    const poolStats = new Map<string, { games: number; wins: number; kills: number; deaths: number; assists: number; role: Role }>();

    for (const game of lastFull.games) {
      const team = (game.teams || []).find((entry: { id: string }) => String(entry.id) === id);
      if (!team) continue;
      gamesPlayed++;
      if (team.won) wins++;
      if (team.side === "blue") {
        blueGames++;
        if (team.won) blueWins++;
      } else {
        redGames++;
        if (team.won) redWins++;
      }
      if (team.firstKill) firstBloods++;
      const objs = team.objectives || [];
      if (objectiveCount(objs, (type) => type === "destroyTower" || /destroyTurret(?!Plate)/i.test(type)).first) {
        firstTowers++;
      }
      const grubs = objectiveCount(objs, (type) => /VoidGrub/i.test(type));
      const herald = objectiveCount(objs, (type) => /RiftHerald/i.test(type));
      const dragons = objectiveCount(objs, (type) => /Dragon|Drake/i.test(type));
      const barons = objectiveCount(objs, (type) => /Baron/i.test(type));
      if (dragons.first) firstDragons++;
      totalGrubs += grubs.count;
      totalHeralds += herald.count;
      totalDragons += dragons.count;
      totalBarons += barons.count;
      const durationSec = Number(game.clock?.currentSeconds || 0);
      totalDurationSec += durationSec;
      totalVision += Number(team.visionScore || 0);
      totalGoldDiff += Number(team.moneyDifference || 0);

      for (const action of game.draftActions || []) {
        if (action.type === "ban" && String(action.drafter?.id) !== id && action.draftable?.name) {
          bansAgainst.set(action.draftable.name, (bansAgainst.get(action.draftable.name) || 0) + 1);
        }
      }

      const inferred = inferTeamRoles(playersToInference(team.players || []));
      (team.players || []).slice(0, 5).forEach(
        (
          player: {
            name?: string;
            character?: { name?: string };
            kills?: number;
            deaths?: number;
            killAssistsGiven?: number;
          },
          index: number
        ) => {
          const role = inferred[index];
          roster[role].playerName = (player.name || role).trim();
          const champ = player.character?.name;
          if (!champ) return;
          const prev = poolStats.get(`${role}:${champ}`) || {
            games: 0,
            wins: 0,
            kills: 0,
            deaths: 0,
            assists: 0,
            role,
          };
          prev.games++;
          if (team.won) prev.wins++;
          prev.kills += Number(player.kills || 0);
          prev.deaths += Number(player.deaths || 0);
          prev.assists += Number(player.killAssistsGiven || 0);
          poolStats.set(`${role}:${champ}`, prev);
        }
      );
    }

    for (const [key, stats] of poolStats) {
      const champion = key.slice(key.indexOf(":") + 1);
      roster[stats.role].pool.push({
        champion,
        games: stats.games,
        winRate: Math.round((stats.wins / stats.games) * 100),
        kda: Number(((stats.kills + stats.assists) / Math.max(1, stats.deaths)).toFixed(2)),
        tier: stats.games >= 2 && stats.wins / stats.games >= 0.5 ? "S" : "A",
      });
    }

    const played = Math.max(1, gamesPlayed);
    const avgDurationMin = totalDurationSec > 0 ? totalDurationSec / played / 60 : 0;
    return hydrateTeamProfile({
      id,
      name,
      gamesPlayed,
      winRate: gamesPlayed ? Math.round((wins / gamesPlayed) * 100) : 0,
      blueWinRate: blueGames ? Math.round((blueWins / blueGames) * 100) : 0,
      redWinRate: redGames ? Math.round((redWins / redGames) * 100) : 0,
      firstBloodRate: gamesPlayed ? Math.round((firstBloods / gamesPlayed) * 100) : 0,
      firstTowerRate: gamesPlayed ? Math.round((firstTowers / gamesPlayed) * 100) : 0,
      firstDragonRate: gamesPlayed ? Math.round((firstDragons / gamesPlayed) * 100) : 0,
      avgGrubs: Number((totalGrubs / played).toFixed(2)),
      avgHerald: Number((totalHeralds / played).toFixed(2)),
      avgDragons: Number((totalDragons / played).toFixed(2)),
      avgBarons: Number((totalBarons / played).toFixed(2)),
      avgDurationMin: Number(avgDurationMin.toFixed(1)),
      visionPerMin: avgDurationMin > 0 ? Number((totalVision / played / avgDurationMin).toFixed(2)) : 0,
      avgGoldDiff: Math.round(totalGoldDiff / played),
      topBannedAgainst: [...bansAgainst.entries()]
        .map(([champion, count]) => ({ champion, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6),
      roster,
    });
  };

  const allyTeam = makeQuickProfile(t1Id, t1Name);
  const opponentTeam = makeQuickProfile(t2Id, t2Name);
  const allySideByGame: Record<number, Side> = {};
  const firstSelectionByGame: Record<number, Side> = {};
  let totalDraftActions = 0;
  const games: GameDraft[] = [];

  for (const game of lastFull.games) {
    if (!game || !Array.isArray(game.teams) || game.teams.length < 2) continue;
    const blueTm = game.teams.find((team: { side: string }) => team.side === "blue") || game.teams[0];
    const redTm = game.teams.find((team: { side: string }) => team.side === "red") || game.teams[1];
    const gameNumber = Number(game.sequenceNumber || games.length + 1);
    allySideByGame[gameNumber] = String(blueTm.id) === t1Id ? "blue" : "red";
    const actions = game.draftActions || [];
    totalDraftActions += actions.length;
    // Official Fearless draft: Blue side always bans and picks first.
    firstSelectionByGame[gameNumber] = "blue";

    games.push({
      gameNumber,
      winner: winnerOf(Boolean(blueTm.won), Boolean(redTm.won)),
      blueBans: padBans(
        actions
          .filter(
            (action: { type: string; drafter?: { id: string } }) =>
              action.type === "ban" && String(action.drafter?.id) === String(blueTm.id)
          )
          .map((action: { draftable?: { name: string } }) => action.draftable?.name || "")
      ),
      redBans: padBans(
        actions
          .filter(
            (action: { type: string; drafter?: { id: string } }) =>
              action.type === "ban" && String(action.drafter?.id) === String(redTm.id)
          )
          .map((action: { draftable?: { name: string } }) => action.draftable?.name || "")
      ),
      bluePicks: picksFromPlayers(blueTm.players || []),
      redPicks: picksFromPlayers(redTm.players || []),
    });
  }

  const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
  const format = parseSeriesFormat(
    lastFull.format,
    games.length,
    (lastFull.teams || []).map((team: { score?: number }) => Number(team.score || 0))
  );

  return {
    matchups: [
      buildMatchupFromSeries({
        id: `grid-single-${lastFull.id || "feed"}`,
        event: `GRID Series #${lastFull.id || "local"}`,
        format: lastFull.format || format,
        ally: allyTeam,
        opponent: opponentTeam,
        games,
        allySideByGame,
        firstSelectionByGame,
        teamScores: (lastFull.teams || []).map((team: { score?: number }) => Number(team.score || 0)),
      }),
    ],
    stats: {
      filesScanned: 1,
      validSeries: 1,
      skippedSeries: 0,
      bo5Series: format === "BO5" ? 1 : 0,
      totalGames: games.length,
      totalDraftActions,
      totalEnvelopes: lines.length,
      totalEvents,
      uniqueTeams: 2,
      uniqueChampions: 20,
      compressedMB: Number((text.length / (1024 * 1024)).toFixed(2)),
      elapsedMs,
      msPerSeries: elapsedMs,
      throughputMBs: Number(((text.length / (1024 * 1024)) / (elapsedMs / 1000)).toFixed(1)),
    },
    sourceLabel: `RAW GRID FEED (${fileName})`,
  };
}

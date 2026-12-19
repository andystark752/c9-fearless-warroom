import { ROLES } from "../data/demoScrimData";
import type { GameDraft, SeriesFormat, SeriesMatchup, Side } from "../types/warroom";

export function emptyGame(gameNumber: number): GameDraft {
  return {
    gameNumber,
    blueBans: ["", "", "", "", ""],
    redBans: ["", "", "", "", ""],
    bluePicks: ROLES.map((role) => ({ role, champion: "" })),
    redPicks: ROLES.map((role) => ({ role, champion: "" })),
  };
}

export function maxGamesForFormat(format: SeriesFormat): number {
  return format === "BO5" ? 5 : 3;
}

export function winsNeeded(format: SeriesFormat): number {
  return format === "BO5" ? 3 : 2;
}

export function parseSeriesFormat(
  format: string | undefined,
  gameCount: number,
  teamScores: number[] = []
): SeriesFormat {
  const normalized = (format || "").toLowerCase();
  if (/(^|[^0-9])5([^0-9]|$)|bo5|best-of-5|best of 5/.test(normalized)) return "BO5";
  if (/(^|[^0-9])3([^0-9]|$)|bo3|best-of-3|best of 3/.test(normalized)) return "BO3";
  if (/(^|[^0-9])1([^0-9]|$)|bo1|best-of-1/.test(normalized)) return "BO3";
  const topScore = teamScores.length > 0 ? Math.max(...teamScores) : 0;
  if (topScore >= 3 || gameCount >= 4) return "BO5";
  return "BO3";
}

export function isGameComplete(game: GameDraft | undefined): boolean {
  if (!game) return false;
  const picks = [...game.bluePicks, ...game.redPicks].filter((pick) => pick.champion).length;
  return Boolean(game.winner) && picks >= 10;
}

export function seriesWins(series: SeriesMatchup): { ally: number; opponent: number } {
  let ally = 0;
  let opponent = 0;
  for (const game of series.games) {
    if (!isGameComplete(game) || !game.winner) continue;
    const allySide = series.allySideByGame[game.gameNumber] || "blue";
    if (game.winner === allySide) ally++;
    else opponent++;
  }
  return { ally, opponent };
}

export function isSeriesDecided(series: SeriesMatchup): boolean {
  const wins = seriesWins(series);
  const needed = winsNeeded(series.format);
  return wins.ally >= needed || wins.opponent >= needed;
}

export function decidingGameNumber(series: SeriesMatchup): number | null {
  const needed = winsNeeded(series.format);
  let ally = 0;
  let opponent = 0;
  const games = [...series.games].sort((a, b) => a.gameNumber - b.gameNumber);
  for (const game of games) {
    if (!isGameComplete(game) || !game.winner) continue;
    const allySide = series.allySideByGame[game.gameNumber] || "blue";
    if (game.winner === allySide) ally++;
    else opponent++;
    if (ally >= needed || opponent >= needed) return game.gameNumber;
  }
  return null;
}

export function trimSeriesToDecision(series: SeriesMatchup): SeriesMatchup {
  const decidedAt = decidingGameNumber(series);
  if (!decidedAt) return series;
  return {
    ...series,
    games: series.games.filter((game) => game.gameNumber <= decidedAt),
  };
}

export function planningGameNumber(series: SeriesMatchup): number {
  const maxGames = maxGamesForFormat(series.format);
  const decidedAt = decidingGameNumber(series);
  if (decidedAt) return decidedAt;
  const open = series.games.find((game) => game.gameNumber <= maxGames && !isGameComplete(game));
  if (open) return open.gameNumber;
  const played = series.games.filter((game) => game.gameNumber <= maxGames).length;
  if (played < maxGames) return played + 1;
  return Math.max(1, Math.min(maxGames, played || 1));
}

export function ensurePlanningGame(series: SeriesMatchup): SeriesMatchup {
  const trimmed = trimSeriesToDecision(series);
  const target = planningGameNumber(trimmed);
  if (trimmed.games.some((game) => game.gameNumber === target)) return trimmed;
  series = trimmed;
  const side: Side = target % 2 === 1 ? "blue" : "red";
  return {
    ...series,
    allySideByGame: { ...series.allySideByGame, [target]: series.allySideByGame[target] || side },
    games: [...series.games, emptyGame(target)].sort((a, b) => a.gameNumber - b.gameNumber),
  };
}

export function banPlanningGame(series: SeriesMatchup, activeGame: GameDraft): GameDraft {
  if (!isGameComplete(activeGame)) return activeGame;
  const nextNumber = activeGame.gameNumber + 1;
  const maxGames = maxGamesForFormat(series.format);
  if (!isSeriesDecided(series) && nextNumber <= maxGames) {
    // Plan the upcoming draft from Fearless lockouts, even if that game was already filled in.
    return emptyGame(nextNumber);
  }
  // Series is over: keep the last real board, but plan bans as if roles were still open.
  return {
    ...activeGame,
    bluePicks: activeGame.bluePicks.map((pick) => ({ ...pick, champion: "" })),
    redPicks: activeGame.redPicks.map((pick) => ({ ...pick, champion: "" })),
  };
}

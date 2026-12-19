import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEMO_SERIES_MATCHUPS } from "../src/data/demoScrimData.ts";
import { toDdragonChampionId } from "../src/lib/ddragon.ts";
import { parseUploadedGridText } from "../src/lib/gridParser.ts";
import { inferTeamRoles } from "../src/lib/roleInference.ts";
import {
  decidingGameNumber,
  ensurePlanningGame,
  planningGameNumber,
  trimSeriesToDecision,
} from "../src/lib/seriesPlanning.ts";
import type { GameDraft, SeriesMatchup, Side } from "../src/types/warroom.ts";

function scoreBefore(series: SeriesMatchup, gameNumber: number): [number, number] {
  let ally = 0;
  let opp = 0;
  for (const game of series.games) {
    if (game.gameNumber >= gameNumber || !game.winner) continue;
    const allySide = series.allySideByGame[game.gameNumber] || "blue";
    if (game.winner === allySide) ally += 1;
    else opp += 1;
  }
  return [ally, opp];
}

function completeGame(gameNumber: number, winner: Side): GameDraft {
  const roles = ["TOP", "JUG", "MID", "BOT", "SUP"] as const;
  return {
    gameNumber,
    winner,
    blueBans: ["Ahri", "Azir", "Gnar", "Jax", "Vi"],
    redBans: ["Orianna", "Rumble", "Poppy", "Braum", "Ashe"],
    bluePicks: roles.map((role, index) => ({
      role,
      champion: ["Sion", "Lee Sin", "Syndra", "Caitlyn", "Rakan"][index],
    })),
    redPicks: roles.map((role, index) => ({
      role,
      champion: ["Aatrox", "Viego", "Yone", "Jhin", "Leona"][index],
    })),
  };
}

function stubSeries(games: GameDraft[], format: SeriesMatchup["format"] = "BO5"): SeriesMatchup {
  const ally = DEMO_SERIES_MATCHUPS[0].allyTeam;
  const opponent = DEMO_SERIES_MATCHUPS[0].opponentTeam;
  return {
    id: "synthetic-series",
    label: "Synthetic",
    event: "Unit test",
    format,
    allyTeam: ally,
    opponentTeam: opponent,
    allySideByGame: { 1: "blue", 2: "red", 3: "blue", 4: "red", 5: "blue" },
    firstSelectionByGame: { 1: "blue", 2: "blue", 3: "blue", 4: "blue", 5: "blue" },
    games,
  };
}

function jsonlSeries(args: {
  id: string;
  format: string;
  scores: [number, number];
  winners: Array<"blue" | "red">;
  extraEmptyGame?: boolean;
}): string {
  const games = args.winners.map((winner, index) => {
    const gameNumber = index + 1;
    const blueWon = winner === "blue";
    return {
      sequenceNumber: gameNumber,
      teams: [
        {
          id: "10",
          name: "LYON",
          side: "blue",
          won: blueWon,
          players: [
            { name: "Vulcan", character: { name: "Rakan" }, roles: [] },
            { name: "Tactical", character: { name: "Caitlyn" }, roles: [] },
            { name: "Blaber", character: { name: "Lee Sin" }, roles: [] },
            { name: "Thanatos", character: { name: "Gnar" }, roles: [] },
            { name: "Loki", character: { name: "Azir" }, roles: [] },
          ],
        },
        {
          id: "20",
          name: "Cloud9",
          side: "red",
          won: !blueWon,
          players: [
            { name: "Opp SUP", character: { name: "Leona" }, roles: [] },
            { name: "Opp BOT", character: { name: "Jhin" }, roles: [] },
            { name: "Opp JUG", character: { name: "Viego" }, roles: [] },
            { name: "Opp TOP", character: { name: "Aatrox" }, roles: [] },
            { name: "Opp MID", character: { name: "Yone" }, roles: [] },
          ],
        },
      ],
      draftActions: [
        { type: "ban", drafter: { id: "20" }, draftable: { name: "Kalista" } },
        { type: "ban", drafter: { id: "10" }, draftable: { name: "Aurora" } },
      ],
    };
  });
  if (args.extraEmptyGame) {
    games.push({
      sequenceNumber: games.length + 1,
      teams: [
        { id: "10", name: "LYON", side: "blue", won: false, players: [] },
        { id: "20", name: "Cloud9", side: "red", won: false, players: [] },
      ],
      draftActions: [],
    });
  }
  return JSON.stringify({
    events: [
      {
        includesFullState: true,
        seriesState: {
          id: args.id,
          format: args.format,
          teams: [
            { id: "10", name: "LYON", score: args.scores[0] },
            { id: "20", name: "Cloud9", score: args.scores[1] },
          ],
          games,
        },
      },
    ],
  });
}

describe("demo Fearless BO5 progression", () => {
  it("keeps the Apex demo on a legal 2:2 entering Game 5", () => {
    const apex = DEMO_SERIES_MATCHUPS[0];
    assert.deepEqual(scoreBefore(apex, 1), [0, 0]);
    assert.deepEqual(scoreBefore(apex, 2), [1, 0]);
    assert.deepEqual(scoreBefore(apex, 3), [1, 1]);
    assert.deepEqual(scoreBefore(apex, 4), [2, 1]);
    assert.deepEqual(scoreBefore(apex, 5), [2, 2]);
    for (let game = 1; game <= 5; game += 1) {
      const [ally, opp] = scoreBefore(apex, game);
      assert.ok(ally < 3 && opp < 3, `Game ${game} continued after a team reached 3 wins`);
      assert.notEqual(`${ally}:${opp}`, "4:0");
    }
  });

  it("uses Blue first for every demo game", () => {
    for (const series of DEMO_SERIES_MATCHUPS) {
      for (let game = 1; game <= 5; game += 1) {
        assert.equal(series.firstSelectionByGame?.[game], "blue");
      }
    }
  });
});

describe("finished series stop logic", () => {
  it("stops a padded 3:0 on the deciding game instead of opening Game 4", () => {
    // Ally sides swap: blue, red, blue. Ally wins all three, so the series is 3:0 after G3.
    const series = stubSeries([
      completeGame(1, "blue"),
      completeGame(2, "red"),
      completeGame(3, "blue"),
      completeGame(4, "red"),
      { ...completeGame(5, "blue"), winner: undefined },
    ]);
    assert.equal(decidingGameNumber(series), 3);
    assert.equal(planningGameNumber(series), 3);
    const trimmed = trimSeriesToDecision(series);
    assert.deepEqual(
      trimmed.games.map((game) => game.gameNumber),
      [1, 2, 3]
    );
    const prepared = ensurePlanningGame(series);
    assert.equal(prepared.games.at(-1)?.gameNumber, 3);
    assert.equal(planningGameNumber(prepared), 3);
  });

  it("stops a finished 3:1 on Game 4", () => {
    const series = stubSeries([
      completeGame(1, "blue"),
      completeGame(2, "blue"),
      completeGame(3, "blue"),
      completeGame(4, "red"),
      completeGame(5, "blue"),
    ]);
    // G1 ally blue win, G2 ally red but blue won => opponent, G3 ally win, G4 ally red win.
    assert.equal(planningGameNumber(series), 4);
    assert.equal(ensurePlanningGame(series).games.length, 4);
  });

  it("parses a synthetic 3:0 feed, including a 3000378-shaped id, and does not open an extra game", () => {
    const parsed = parseUploadedGridText(
      jsonlSeries({
        id: "3000378",
        format: "best-of-5",
        scores: [3, 0],
        winners: ["blue", "blue", "blue"],
        extraEmptyGame: true,
      }),
      "synthetic-3000378.jsonl"
    );
    const matchup = parsed.matchups[0];
    assert.equal(matchup.format, "BO5");
    assert.equal(planningGameNumber(matchup), 3);
    assert.equal(matchup.games.at(-1)?.gameNumber, 3);
    assert.equal(matchup.games.length, 3);
    for (const game of matchup.games) {
      assert.equal(matchup.firstSelectionByGame?.[game.gameNumber], "blue");
    }
  });
});

describe("role inference", () => {
  it("maps the 2026 Cloud9 roster order Vulcan, Tactical, Blaber, Thanatos, Loki", () => {
    const roles = inferTeamRoles([
      {
        name: "Vulcan",
        champion: "Rakan",
        items: ["World Atlas", "Celestial Opposition"],
        minionKills: 28,
        visionScore: 62,
        neutralKills: 2,
      },
      {
        name: "Tactical",
        champion: "Caitlyn",
        items: ["Bot Lane Quest"],
        minionKills: 248,
        visionScore: 31,
        neutralKills: 4,
      },
      {
        name: "Blaber",
        champion: "Lee Sin",
        items: ["Jungle Quest", "Scorchclaw Pup"],
        minionKills: 36,
        visionScore: 40,
        neutralKills: 148,
      },
      {
        name: "Thanatos",
        champion: "Gnar",
        items: ["Top Lane Quest"],
        minionKills: 221,
        visionScore: 24,
        neutralKills: 8,
      },
      {
        name: "Loki",
        champion: "Azir",
        items: ["Mid Lane Quest"],
        minionKills: 236,
        visionScore: 27,
        neutralKills: 6,
      },
    ]);
    assert.deepEqual(roles, ["SUP", "BOT", "JUG", "TOP", "MID"]);
  });
});

describe("Data Dragon champion ids", () => {
  it("maps special display names and strips generic punctuation", () => {
    const expected: Record<string, string> = {
      Wukong: "MonkeyKing",
      "K'Sante": "KSante",
      LeBlanc: "Leblanc",
      "Kai'Sa": "Kaisa",
      "Kha'Zix": "Khazix",
      "Renata Glasc": "Renata",
      "Nunu & Willump": "Nunu",
      "Dr. Mundo": "DrMundo",
      "Cho'Gath": "Chogath",
      "Vel'Koz": "Velkoz",
      "Bel'Veth": "Belveth",
      "Rek'Sai": "RekSai",
      "Kog'Maw": "KogMaw",
      "Jarvan IV": "JarvanIV",
      "Lee Sin": "LeeSin",
      "Master Yi": "MasterYi",
      "Miss Fortune": "MissFortune",
      "Tahm Kench": "TahmKench",
      "Twisted Fate": "TwistedFate",
      "Xin Zhao": "XinZhao",
      "Aurelion Sol": "AurelionSol",
      "Miss Fortune ": "MissFortune",
    };
    for (const [name, id] of Object.entries(expected)) {
      assert.equal(toDdragonChampionId(name), id, name);
    }
  });
});

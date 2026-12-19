#!/usr/bin/env node
/**
 * C9 FEARLESS // WAR ROOM — Local GRID LoL Event Ingestion Pipeline
 *
 * Parses official GRID .jsonl.zst League of Legends series feeds using
 * Node.js 24 native zlib.createZstdDecompress() (zero external dependencies).
 *
 * COMPLIANCE NOTICE:
 * Output is written strictly to .local-data/grid-index.json (gitignored).
 * NEVER commit .local-data/ or any raw/derived GRID files to git.
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");
const DEFAULT_DATA_DIR = "/workspace/cloud9/stl-hackathon-2026-grid-starter";
const STL_DATA_DIR = process.env.STL_DATA_DIR || DEFAULT_DATA_DIR;
const LOL_DIR = path.join(STL_DATA_DIR, "lol");
const OUT_DIR = path.join(PROJECT_ROOT, ".local-data");
const OUT_FILE = path.join(OUT_DIR, "grid-index.json");

const ROLES = ["TOP", "JUG", "MID", "BOT", "SUP"];

const SUPPORT_ITEM =
  /world atlas|runic compass|bounty of worlds|celestial opposition|solstice sleigh|bloodsong|dream maker|zaz'zak|spectral sickle|steel shoulderguards|relic shield|shoulder guard|targon's|pauldrons of whiterock|bulwark of the mountain|black mist scythe/i;

const CHAMPION_ROLE = {
  Ambessa: "TOP", "K'Sante": "TOP", Rumble: "TOP", Gnar: "TOP", Jax: "TOP", Renekton: "TOP", Jayce: "TOP", Ornn: "TOP", Gwen: "TOP", Aatrox: "TOP", Camille: "TOP", Sion: "TOP",
  Vi: "JUG", Skarner: "JUG", Sejuani: "JUG", Viego: "JUG", Wukong: "JUG", "Xin Zhao": "JUG", Maokai: "JUG", Poppy: "JUG", "Lee Sin": "JUG", Zyra: "JUG", Lillia: "JUG", Nidalee: "JUG", Trundle: "JUG",
  Azir: "MID", Aurora: "MID", Orianna: "MID", Yone: "MID", Sylas: "MID", Ahri: "MID", Taliyah: "MID", Corki: "MID", Syndra: "MID", Viktor: "MID", Galio: "MID", "Twisted Fate": "MID", Cassiopeia: "MID",
  Kalista: "BOT", Varus: "BOT", "Kai'Sa": "BOT", Ezreal: "BOT", Ashe: "BOT", "Miss Fortune": "BOT", Jhin: "BOT", Caitlyn: "BOT", Xayah: "BOT", Jinx: "BOT", Zeri: "BOT",
  Rell: "SUP", Rakan: "SUP", Nautilus: "SUP", "Renata Glasc": "SUP", Alistar: "SUP", Leona: "SUP", Braum: "SUP", Neeko: "SUP", Karma: "SUP", Bard: "SUP",
};

function itemNames(player) {
  return (player.inventory?.items || []).map((item) => item.name || "").filter(Boolean);
}

function unitCount(player, unitName) {
  const hit = (player.unitKills || []).find((entry) => entry.unitName === unitName);
  return Number(hit?.count || 0);
}

function inferRoles(players) {
  const assigned = players.map(() => null);
  const taken = new Set();
  const claim = (index, role) => {
    if (assigned[index] || taken.has(role)) return;
    assigned[index] = role;
    taken.add(role);
  };

  const jungleOrder = players
    .map((player, index) => ({ player, index }))
    .sort((a, b) => unitCount(b.player, "neutralMinion") - unitCount(a.player, "neutralMinion"));
  if (jungleOrder[0] && unitCount(jungleOrder[0].player, "neutralMinion") >= 40) {
    claim(jungleOrder[0].index, "JUG");
  }

  players.forEach((player, index) => {
    const items = itemNames(player).join(" | ");
    if (/jungle quest/i.test(items)) claim(index, "JUG");
    if (/top lane quest/i.test(items)) claim(index, "TOP");
    if (/mid lane quest/i.test(items)) claim(index, "MID");
    if (SUPPORT_ITEM.test(items)) claim(index, "SUP");
  });

  if (!taken.has("SUP")) {
    const support = players
      .map((player, index) => ({ player, index }))
      .filter(({ index }) => !assigned[index])
      .sort((a, b) => unitCount(a.player, "minion") - unitCount(b.player, "minion"))[0];
    if (support && unitCount(support.player, "minion") <= 90) claim(support.index, "SUP");
  }

  players.forEach((player, index) => {
    if (assigned[index]) return;
    const primary = CHAMPION_ROLE[player.character?.name || ""];
    if (primary) claim(index, primary);
  });

  const leftover = ROLES.filter((role) => !taken.has(role));
  players.forEach((_, index) => {
    if (!assigned[index]) assigned[index] = leftover.shift() || "MID";
  });
  return assigned;
}
const CONCURRENCY = Number(process.env.GRID_CONCURRENCY || 12);

function parseSeriesCsv(csvPath) {
  const map = new Map();
  if (!fs.existsSync(csvPath)) return map;
  const raw = fs.readFileSync(csvPath, "utf8");
  const lines = raw.split(/\r?\n/).slice(1);
  for (const line of lines) {
    if (!line.trim()) continue;
    const parts = line.split(",");
    if (parts.length >= 6) {
      map.set(parts[0].trim(), {
        seriesId: parts[0].trim(),
        event: parts[1].trim(),
        stage: parts[2].trim(),
        scheduledStart: parts[3].trim(),
        teamsLabel: parts[4].trim(),
      });
    }
  }
  return map;
}

function getObjCount(objectives, matcher) {
  if (!Array.isArray(objectives)) return { count: 0, first: false };
  let count = 0;
  let first = false;
  for (const obj of objectives) {
    const t = String(obj.type || obj.id || "");
    if (matcher(t)) {
      count += Number(obj.completionCount || 0);
      if (obj.completedFirst) first = true;
    }
  }
  return { count, first };
}

async function parseSingleSeries(filePath, csvMeta) {
  const stat = fs.statSync(filePath);
  const rl = readline.createInterface({
    input: fs.createReadStream(filePath).pipe(zlib.createZstdDecompress()),
    crlfDelay: Infinity,
  });

  let lastFull = null;
  let envelopes = 0;
  let eventsCount = 0;

  for await (const line of rl) {
    if (!line) continue;
    envelopes++;
    let env;
    try {
      env = JSON.parse(line);
    } catch {
      continue;
    }
    const evs = env.events;
    if (!Array.isArray(evs)) continue;
    eventsCount += evs.length;
    for (const ev of evs) {
      if (ev.includesFullState && ev.seriesState) {
        lastFull = ev.seriesState;
      }
    }
  }

  if (!lastFull || lastFull.valid === false || !Array.isArray(lastFull.games) || lastFull.games.length === 0) {
    return {
      skipped: true,
      bytes: stat.size,
      envelopes,
      eventsCount,
    };
  }

  const seriesId = String(lastFull.id || path.basename(filePath).replace(/[^0-9]/g, ""));
  const meta = csvMeta.get(seriesId) || {};

  const games = [];
  let totalDraftActions = 0;

  for (const g of lastFull.games) {
    if (!g || !Array.isArray(g.teams) || g.teams.length < 2) continue;
    const draftActions = (g.draftActions || []).map((a) => ({
      seq: a.sequenceNumber,
      type: a.type,
      teamId: String(a.drafter?.id || ""),
      champion: a.draftable?.name || "",
    })).filter((a) => a.champion);

    totalDraftActions += draftActions.length;

    const durationSec = Number(g.clock?.currentSeconds || 0);
    const teams = g.teams.map((tm) => {
      const objs = tm.objectives || [];
      const grubs = getObjCount(objs, (t) => /VoidGrub/i.test(t));
      const herald = getObjCount(objs, (t) => /RiftHerald/i.test(t));
      const dragons = getObjCount(objs, (t) => /Dragon|Drake/i.test(t));
      const baron = getObjCount(objs, (t) => /Baron/i.test(t));
      const atakhan = getObjCount(objs, (t) => /Atakhan/i.test(t));
      const firstTower = getObjCount(objs, (t) => t === "destroyTower").first;

      const rawPlayers = (tm.players || []).slice(0, 5);
      const inferredRoles = inferRoles(rawPlayers);
      const players = rawPlayers.map((p, idx) => ({
        id: String(p.id || ""),
        name: p.name || `Player${idx + 1}`,
        role: inferredRoles[idx] || "MID",
        roleSource: "inferred-v2",
        champion: p.character?.name || "",
        kills: Number(p.kills || 0),
        deaths: Number(p.deaths || 0),
        assists: Number(p.killAssistsGiven || 0),
        netWorth: Number(p.netWorth || 0),
        visionScore: Number(p.visionScore || 0),
        items: itemNames(p),
        neutralKills: unitCount(p, "neutralMinion"),
        minionKills: unitCount(p, "minion"),
      }));

      return {
        id: String(tm.id || ""),
        name: tm.name || "Unknown Team",
        side: tm.side === "blue" ? "blue" : "red",
        won: Boolean(tm.won),
        kills: Number(tm.kills || 0),
        deaths: Number(tm.deaths || 0),
        netWorth: Number(tm.netWorth || 0),
        moneyDifference: Number(tm.moneyDifference || 0),
        visionScore: Number(tm.visionScore || 0),
        firstKill: Boolean(tm.firstKill),
        firstTower,
        grubs: grubs.count,
        herald: herald.count,
        dragons: dragons.count,
        firstDragon: dragons.first,
        baron: baron.count,
        atakhan: atakhan.count,
        players,
      };
    });

    games.push({
      gameNumber: Number(g.sequenceNumber || games.length + 1),
      durationSec,
      draftActions,
      teams,
    });
  }

  return {
    skipped: false,
    bytes: stat.size,
    envelopes,
    eventsCount,
    totalDraftActions,
    series: {
      id: seriesId,
      format:
        lastFull.format ||
        ((lastFull.teams || []).some((team) => Number(team.score || 0) >= 3) || games.length >= 4
          ? "best-of-5"
          : "best-of-3"),
      event: meta.event || "GRID Pro League",
      stage: meta.stage || "Main Stage",
      startedAt: lastFull.startedAt || meta.scheduledStart || "",
      teams: (lastFull.teams || []).map((t) => ({
        id: String(t.id || ""),
        name: t.name || "Unknown",
        score: Number(t.score || 0),
        won: Boolean(t.won),
      })),
      games,
    },
  };
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function next() {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) return;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => next()));
  return results;
}

function buildTeamIndex(seriesList) {
  const teamsMap = new Map();
  const championSet = new Set();

  function ensureTeam(id, name) {
    if (!teamsMap.has(id)) {
      teamsMap.set(id, {
        id,
        name,
        gamesPlayed: 0,
        wins: 0,
        blueGames: 0,
        blueWins: 0,
        redGames: 0,
        redWins: 0,
        firstBloods: 0,
        firstTowers: 0,
        firstDragons: 0,
        totalGrubs: 0,
        totalHeralds: 0,
        totalDragons: 0,
        totalBarons: 0,
        totalDurationSec: 0,
        totalVision: 0,
        totalGoldDiff: 0,
        rolePools: {
          TOP: { playerName: "", champs: new Map() },
          JUG: { playerName: "", champs: new Map() },
          MID: { playerName: "", champs: new Map() },
          BOT: { playerName: "", champs: new Map() },
          SUP: { playerName: "", champs: new Map() },
        },
        bansAgainst: new Map(),
      });
    }
    return teamsMap.get(id);
  }

  for (const s of seriesList) {
    for (const g of s.games) {
      for (const action of g.draftActions) {
        if (action.champion) championSet.add(action.champion);
      }
      for (const tm of g.teams) {
        const agg = ensureTeam(tm.id, tm.name);
        agg.gamesPlayed++;
        if (tm.won) agg.wins++;
        if (tm.side === "blue") {
          agg.blueGames++;
          if (tm.won) agg.blueWins++;
        } else {
          agg.redGames++;
          if (tm.won) agg.redWins++;
        }
        if (tm.firstKill) agg.firstBloods++;
        if (tm.firstTower) agg.firstTowers++;
        if (tm.firstDragon) agg.firstDragons++;
        agg.totalGrubs += tm.grubs;
        agg.totalHeralds += tm.herald;
        agg.totalDragons += tm.dragons;
        agg.totalBarons += tm.baron;
        agg.totalDurationSec += g.durationSec;
        agg.totalVision += tm.visionScore;
        agg.totalGoldDiff += tm.moneyDifference;

        for (const p of tm.players) {
          if (!p.champion) continue;
          championSet.add(p.champion);
          const rp = agg.rolePools[p.role];
          if (!rp) continue;
          rp.playerName = p.name || rp.playerName;
          const prev = rp.champs.get(p.champion) || { games: 0, wins: 0, kills: 0, deaths: 0, assists: 0 };
          prev.games++;
          if (tm.won) prev.wins++;
          prev.kills += p.kills;
          prev.deaths += p.deaths;
          prev.assists += p.assists;
          rp.champs.set(p.champion, prev);
        }

        // Track bans targeting this team
        for (const a of g.draftActions) {
          if (a.type === "ban" && a.teamId !== tm.id && a.champion) {
            agg.bansAgainst.set(a.champion, (agg.bansAgainst.get(a.champion) || 0) + 1);
          }
        }
      }
    }
  }

  const teams = [];
  for (const agg of teamsMap.values()) {
    if (agg.gamesPlayed < 3) continue;
    const g = agg.gamesPlayed;
    const avgDurMin = agg.totalDurationSec > 0 ? agg.totalDurationSec / g / 60 : 30;
    const roster = {};
    for (const role of ROLES) {
      const rp = agg.rolePools[role];
      const pool = [...rp.champs.entries()]
        .map(([champion, st]) => ({
          champion,
          games: st.games,
          winRate: Math.round((st.wins / st.games) * 100),
          kda: Number(((st.kills + st.assists) / Math.max(1, st.deaths)).toFixed(2)),
          tier: st.games >= 4 && st.wins / st.games >= 0.5 ? "S" : st.games >= 2 ? "A" : "B",
        }))
        .sort((a, b) => b.games - a.games || b.winRate - a.winRate);
      roster[role] = {
        playerName: rp.playerName || role,
        pool,
      };
    }

    teams.push({
      id: agg.id,
      name: agg.name,
      gamesPlayed: g,
      winRate: Math.round((agg.wins / g) * 100),
      blueWinRate: agg.blueGames ? Math.round((agg.blueWins / agg.blueGames) * 100) : 50,
      redWinRate: agg.redGames ? Math.round((agg.redWins / agg.redGames) * 100) : 50,
      firstBloodRate: Math.round((agg.firstBloods / g) * 100),
      firstTowerRate: Math.round((agg.firstTowers / g) * 100),
      firstDragonRate: Math.round((agg.firstDragons / g) * 100),
      avgGrubs: Number((agg.totalGrubs / g).toFixed(2)),
      avgHerald: Number((agg.totalHeralds / g).toFixed(2)),
      avgDragons: Number((agg.totalDragons / g).toFixed(2)),
      avgBarons: Number((agg.totalBarons / g).toFixed(2)),
      avgDurationMin: Number(avgDurMin.toFixed(1)),
      visionPerMin: Number((agg.totalVision / Math.max(1, g * avgDurMin)).toFixed(2)),
      avgGoldDiff: Math.round(agg.totalGoldDiff / g),
      topBannedAgainst: [...agg.bansAgainst.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([champion, count]) => ({ champion, count })),
      roster,
    });
  }

  teams.sort((a, b) => b.gamesPlayed - a.gamesPlayed);
  return { teams, uniqueChampions: championSet.size };
}

async function main() {
  if (!fs.existsSync(LOL_DIR)) {
    console.error(`[ERROR] GRID LoL directory not found at: ${LOL_DIR}`);
    console.error("Set STL_DATA_DIR=/path/to/stl-hackathon-2026-grid-starter and retry.");
    process.exit(1);
  }

  const files = fs
    .readdirSync(LOL_DIR)
    .filter((f) => f.endsWith(".jsonl.zst"))
    .sort()
    .map((f) => path.join(LOL_DIR, f));

  const csvMeta = parseSeriesCsv(path.join(LOL_DIR, "series.csv"));

  console.log(`[GRID INGEST] Found ${files.length} LoL .jsonl.zst series in ${LOL_DIR}`);
  console.log(`[GRID INGEST] Streaming with Node ${process.version} native zstd (concurrency=${CONCURRENCY})...`);

  const t0 = performance.now();
  const parsed = await runPool(files, CONCURRENCY, (fp) => parseSingleSeries(fp, csvMeta));
  const elapsedMs = performance.now() - t0;

  let totalBytes = 0;
  let totalEnvelopes = 0;
  let totalEvents = 0;
  let totalGames = 0;
  let totalDraftActions = 0;
  let skipped = 0;
  const seriesList = [];

  for (const r of parsed) {
    totalBytes += r.bytes;
    totalEnvelopes += r.envelopes;
    totalEvents += r.eventsCount;
    if (r.skipped) {
      skipped++;
    } else {
      totalGames += r.series.games.length;
      totalDraftActions += r.totalDraftActions;
      seriesList.push(r.series);
    }
  }

  const { teams, uniqueChampions } = buildTeamIndex(seriesList);
  const bo5Count = seriesList.filter((s) => /5/.test(String(s.format || "")) || s.games.length >= 4).length;

  const indexPayload = {
    schemaVersion: "grid-lol-warroom-v1",
    generatedAt: new Date().toISOString(),
    sourceNote: "Local-only GRID LoL index. Strictly gitignored per Cloud9 x JetBrains Hackathon GRID Data License.",
    stats: {
      filesScanned: files.length,
      validSeries: seriesList.length,
      skippedSeries: skipped,
      bo5Series: bo5Count,
      totalGames,
      totalDraftActions,
      totalEnvelopes,
      totalEvents,
      uniqueTeams: teams.length,
      uniqueChampions,
      compressedMB: Number((totalBytes / (1024 * 1024)).toFixed(1)),
      elapsedMs: Math.round(elapsedMs),
      msPerSeries: Number((elapsedMs / Math.max(1, files.length)).toFixed(2)),
      throughputMBs: Number(((totalBytes / (1024 * 1024)) / (elapsedMs / 1000)).toFixed(1)),
    },
    teams,
    featuredSeries: seriesList
      .filter((s) => s.games.length >= 1)
      .slice(-30)
      .reverse(),
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(indexPayload, null, 2));

  console.log("\n=== GRID INGESTION COMPLETE ===");
  console.log(JSON.stringify(indexPayload.stats, null, 2));
  console.log(`Output written (gitignored): ${OUT_FILE}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

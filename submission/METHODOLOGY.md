# C9 FEARLESS // WAR ROOM: Technical Methodology

## 1. System Overview

C9 FEARLESS // WAR ROOM separates offline GRID data ingestion from real-time draft computation so that coaching staff can inspect official match telemetry locally while keeping the public repository compliant with the GRID Data License.

```text
Official GRID LoL Feeds (.jsonl.zst, 745 files, 353.8 MB)
  -> scripts/ingest-grid.mjs (Node.js 24 native Zstd stream, concurrency = 12)
  -> .local-data/grid-index.json (gitignored, never committed)
  -> Client-Side Parser (src/lib/gridParser.ts) OR Synthetic Demo Mode
  -> Fearless Engine (src/lib/fearlessEngine.ts, deterministic, < 5 ms)
  -> 3-Column Broadcast War Room HUD (React 19 + TypeScript + Vector SVG)
```

---

## 2. GRID Ingestion Pipeline (`scripts/ingest-grid.mjs`)

1. **Streaming Decompression**: Each `.jsonl.zst` file is streamed through Node.js 24's built-in `zlib.createZstdDecompress()` and read line-by-line via `readline`. No external binary or npm decompression package is required.
2. **State Extraction**: For each event envelope, the parser tracks the latest full snapshot (`ev.includesFullState && ev.seriesState`) and counts total envelopes and events. Series with `valid === false` or zero games are skipped.
3. **Structured Feature Extraction**: Per game, the pipeline extracts:
   - `draftActions`: ordered pick/ban sequence (`sequenceNumber`, `type`, `teamId`, `champion`).
   - `teams`: side (`blue`/`red`), win result, kills, deaths, net worth, gold differential, vision score, `firstKill`, `firstTower`, and objective counts (`VoidGrub`, `RiftHerald`, `Dragon`/`Drake`, `Baron`, `Atakhan`).
   - `players`: 5-role mapping (`TOP`, `JUG`, `MID`, `BOT`, `SUP`), champion, KDA, net worth, and vision score.
4. **Verified Benchmark (Official 745-Series LoL Dataset)**:
   - Input size: `353.8 MB` across `745` `.jsonl.zst` files
   - Valid series extracted: `727` (including `130` BO5 series)
   - Total games: `1,695`
   - Draft actions parsed: `33,882`
   - Total match events scanned: `1,792,202`
   - Coverage: `44` teams (including Cloud9 Kia), `156` champions
   - Wall-clock runtime: `67,756 ms` (`90.95 ms` average per series, `5.2 MB/s` compressed throughput)

---

## 3. Fearless Draft Decision Engine (`src/lib/fearlessEngine.ts`)

All calculations run as pure, deterministic TypeScript functions on every draft state change.

### 3.1 Cross-Game Lockout State Machine (`getLockedChampionsBeforeGame`)
For active game `N` (`1 <= N <= 5`), every champion picked by either Blue or Red in Games `1` through `N - 1` is inserted into `lockedMap` with its locking game number, side ownership (`ally` or `opponent`), and role. Locked champions cannot be re-picked in Game `N`.

### 3.2 5-Role Opponent Pool Collapse Metric (`computeRoleCollapseMetrics`)
For each role in `[TOP, JUG, MID, BOT, SUP]`, the engine filters the opponent player's champion pool by removing all champions present in `lockedMap`, active game bans, or ally picks:

- `remainingComfort`: count of remaining champions rated `S` or `A` tier.
- `collapseSeverity`: `min(100, round(((totalComfort - remainingComfort) / totalComfort) * 100))`
- **Status thresholds** (for unpicked opponent roles):
  - `HEALTHY`: `remainingComfort >= 3`
  - `STRAINED`: `remainingComfort === 2`
  - `COLLAPSE`: `remainingComfort <= 1` (or `0` if the role is already filled)
- **Fearless Survival Grade**: `S` (`>= 4`), `A` (`3`), `B` (`2`), `D` (`1`), `F` (`0`).
- **G1 to G5 Decay Projection**: models expected comfort attrition per game (`0.9` picks/game when `totalComfort >= 5`, `1.05` picks/game otherwise) to visualize where each role hits zero across a full series.

### 3.3 Target Ban Priority Optimizer (`computeTargetBans`)
For every legal champion still available to an unpicked opponent role, the engine computes a bounded score (`35` to `99`):

```text
score = 45
      + tierBonus            (S: +22, A: +13, other: +4)
      + winRateBonus         (min(18, round((winRate - 45) * 0.5)))
      + sampleBonus          (min(10, gamesPlayed))
      + collapseTriggerBonus (+16 if S/A-tier AND remainingComfort <= 2)
      + flexDisruptionBonus  (+7 if champion is tagged across >1 flex roles)
```

Candidates are deduplicated by champion (retaining the highest score) and sorted descending to output the Top 5 bans. Each recommendation states whether it forces a `POOL COLLAPSE`, the win-rate drop to the next-best available champion, and which flex roles it breaks.

### 3.4 Flex-Pick & Macro Linkage
`detectFlexThreats` flags active opponent picks that span multiple roles and surfaces Fearless-legal counter-picks. On the center map (`RiftTacticalMap`), four toggleable vector layers (Jungle Paths 0 to 14m, Objectives, Vision Control, Side Delta) pair with a dynamic Macro Counter-Plan Callout so coaches can align lane draft pressure with early-game map assignments.

---

## 4. Data Governance & Compliance

- `.local-data/` and all `.jsonl` / `.jsonl.zst` / raw CSV telemetry files are excluded via `.gitignore`.
- The deployed web build contains zero GRID records and defaults to clearly badged **Simulated Pro Scrim Mode** (`src/data/demoScrimData.ts`).
- When a user loads a local `.local-data/grid-index.json` or raw `.jsonl` file in the `GRID Pipeline` tab, parsing occurs entirely inside browser memory (`src/lib/gridParser.ts`) with no server upload.

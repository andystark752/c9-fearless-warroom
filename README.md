# C9 FEARLESS // WAR ROOM

> **"Other draft tools calculate Game 1. We calculate which lane collapses in Games 3–5."**

A broadcast-grade **League of Legends Macro Scouting & Fearless Draft Management System** built for the **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026** (Category 2).

---

## Core Capabilities

1. **BO5 Fearless Draft State Machine (Games 1–5)**
   - Tracks cross-game champion lockouts automatically across Blue & Red drafts.
   - Visually shatters locked champions with desaturated diagonal-hatch lock badges (`LOCKED G1`–`G4`) and blocks illegal re-picks.
   - Includes a one-click **Game 1 → Game 5 Preset Bar** (including the dramatic **G5 · 40 Locked · 00:18 Countdown** decider preset) plus **Simulate Opponent Pick** and **Apply Top Target Ban** controls.
2. **5-Role Opponent Pool Collapse Radar**
   - Dynamically recalculates each opponent player's remaining S/A-tier comfort picks after every Fearless lockout and active ban.
   - Triggers a high-visibility crimson **`POOL COLLAPSE`** alert when a role drops to `≤ 1` comfort pick, complete with G1→G5 decay sparklines and Fearless Survival Grades.
3. **Highest-Leverage Target Ban Optimizer & Flex-Pick Simulator**
   - Ranks the Top 5 bans for the active game by **Fearless Leverage Score (0–99)**, highlighting bans that force a role collapse or shatter multi-role flex angles.
   - Detects ambiguous flex picks on the live board and recommends Fearless-legal counter-picks with winrate delta & lane priority.
4. **Summoner's Rift Vector Macro Scouting**
   - Clean dark-blue vector SVG Summoner's Rift tactical schematic with 4 toggleable overlays: **Jungle Paths (0–14m)**, **Objectives (Void Grubs / Herald / Dragons / Baron)**, **Vision & Ward Control**, and **Blue vs Red Side Delta**.
   - Dynamic **Macro Counter-Plan Callout** that links the live draft collapse state directly to 0–15 minute Rift execution.
5. **Dual-Mode GRID Compliance (Demo Mode + Local GRID Live)**
   - Runs immediately online in **Simulated Pro Scrim Mode** (zero GRID data committed).
   - Supports one-click local ingestion of the official 745-series GRID LoL dataset via `npm run ingest:grid` AND client-side drag-and-drop loading of `.local-data/grid-index.json` or raw GRID `.jsonl` match feeds.

---

## Architecture

```text
GRID .jsonl.zst (745 LoL Series, 353.8 MB)
        │
        ▼  scripts/ingest-grid.mjs (Node 24 native zlib.createZstdDecompress)
        │  90.95 ms/series · 1,695 games · 33,882 draft actions · 1.79M events
        ▼
.local-data/grid-index.json (STRICTLY GITIGNORED)
        │
        ▼  Client-Side Loader (src/lib/gridParser.ts) OR Synthetic Demo Mode
        ▼
Fearless Engine (src/lib/fearlessEngine.ts)
  ├── Cross-Game Lockout State Machine
  ├── 5-Role Pool Collapse Calculator
  ├── Target Ban Leverage Optimizer
  └── Flex-Pick & Counter-Draft Simulator
        │
        ▼
Broadcast War Room HUD (React 19 + TypeScript + Tailwind CSS + Vector SVG)
```

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Launch the War Room in Demo Pro Scrim Mode
npm run dev

# 3. Build for production
npm run build
```

### Loading Real Local GRID LoL Data (License-Safe)

Per the Cloud9 x JetBrains Hackathon GRID Data License, **no GRID data is included in this repository**. If you have the official starter dataset locally:

```bash
# Point STL_DATA_DIR to your local GRID starter repo (Node.js 24+)
STL_DATA_DIR=../stl-hackathon-2026-grid-starter npm run ingest:grid
```

This streams all 745 LoL `.jsonl.zst` files locally into `.local-data/grid-index.json` (gitignored). Then click **"Load Local GRID JSON"** in the top telemetry bar (or drag-and-drop the file in the **GRID Pipeline** tab) to switch the entire War Room to live GRID data in browser memory.

---

## JetBrains IDE + Junie Workflow

This project includes curated JetBrains IDE configurations (`.idea/runConfigurations/`, `.idea/codeStyles/`, `.idea/inspectionProfiles/`) and Junie AI engineering guidelines (`.junie/guidelines.md`) used to:
- Discover and validate the GRID LoL `seriesState` / `draftActions` / `objectives` schema across 1.79M events.
- Enforce strict TypeScript Fearless Draft invariants and zero-leak `.gitignore` compliance.
- Iterate rapidly on the 60 fps Broadcast War Room HUD.

---

## License

MIT — see [LICENSE](./LICENSE).

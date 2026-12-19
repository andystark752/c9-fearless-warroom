# C9 FEARLESS // WAR ROOM

**Tagline (under 140 chars):**
A series-stateful League of Legends Fearless Draft and macro scouting workbench built on 745 official GRID matches.

**Track:** Category 2 (League of Legends Macro Scouting & Fearless Draft Management)
**Live Demo:** [need: deployed preview URL]
**Demo Video (YouTube, 2:45):** [need: YouTube URL]
**Repository:** [need: GitHub repository URL]

---

## Inspiration

Under Fearless Draft rules, every champion picked by either team in Games 1 through 4 is permanently locked out for the rest of the series. By Game 5, up to 40 champions are off the board before a single ban is placed.

Coaching staffs still rely on static spreadsheets and single-game draft simulators that assume a full champion pool on every map. Between games, coaches have minutes to figure out which enemy role is one ban away from running out of comfort picks and how that draft shift changes early jungle pathing and objective control.

C9 FEARLESS // WAR ROOM models the entire Best-of-5 series as one connected state machine, turning raw GRID match feeds into a live coaching board.

## What It Does

1. **BO5 Fearless Draft State Machine (Games 1 to 5)**
   Tracks every champion picked across prior games, marks locked champions with game badges (`LOCKED G1` to `G4`), and prevents illegal re-picks. A one-click `G1` to `G5` preset bar (including a Game 5, 40-locked decider scenario) lets analysts stress-test late-series drafts immediately.
2. **5-Role Opponent Pool Collapse Radar**
   Recalculates each opponent player's remaining S-tier and A-tier comfort picks after every Fearless lockout, active ban, and ally pick. When an unpicked role drops to one or fewer comfort picks, the panel triggers a crimson `POOL COLLAPSE` alert alongside G1 to G5 decay curves and Fearless Survival Grades (`S` to `F`).
3. **Target Ban Optimizer and Flex-Pick Simulator**
   Ranks the Top 5 bans for the active game on a `35` to `99` score. Bans that push an opponent role into `POOL COLLAPSE` or break multi-role flex options rise to the top, paired with the expected win-rate drop to the player's next fallback champion.
4. **Summoner's Rift Vector Macro Map**
   Displays a dark-mode vector Rift schematic with four toggleable layers: Jungle Paths (0 to 14 minutes), Objectives (Void Grubs, Rift Herald, Dragons, Baron, Atakhan), Vision and Ward Control, and Blue vs. Red Side Delta. A dynamic Macro Counter-Plan links the current draft collapse state to early-map execution.
5. **License-Safe Dual Data Mode**
   Loads immediately online using labeled Simulated Pro Scrim data with zero GRID files in the repository. Locally, coaches run `npm run ingest:grid` or drag-and-drop their local `.local-data/grid-index.json` or raw GRID `.jsonl` match files directly in the browser's `GRID Pipeline` tab.

## How We Built It

- **Data Ingestion (`scripts/ingest-grid.mjs`)**: Zero-dependency Node.js 24 streaming parser using native `zlib.createZstdDecompress()` with 12-way concurrency. Against the official 745-series GRID LoL dataset (353.8 MB compressed), it processed **727 valid series** (including **130 BO5s**), **1,695 games**, **33,882 draft actions**, **1,792,202 match events**, **44 teams** (including Cloud9 Kia), and **156 champions** in **67,756 ms** (**90.95 ms average per series**, **5.2 MB/s** throughput).
- **Fearless Decision Engine (`src/lib/fearlessEngine.ts`)**: Pure, deterministic TypeScript functions computing cross-game lockouts, 5-role collapse severity, Top 5 target bans, and flex-pick counters in under 5 ms per board update.
- **Broadcast War Room HUD (`src/components/`)**: React 19, TypeScript, Tailwind CSS, and custom Vector SVG styled in Cloud9 Ice Blue (`#00AEEF`), carbon slate (`#090C12` / `#111622`), and Collapse Crimson (`#FF4655`), with `tabular-nums` on every counter and timer. Production bundle builds cleanly at **97.26 kB gzipped**.
- **JetBrains IDE + Junie Workflow**: Configured with `.idea/runConfigurations/`, code style and inspection profiles, and `.junie/guidelines.md` to enforce GRID license isolation, Fearless Draft invariants, and zero-error TypeScript builds.

## Challenges We Ran Into

- **GRID Schema Discovery at Scale**: Parsing 1.79 million nested event envelopes across 745 `.jsonl.zst` files required streaming decompression without loading multi-gigabyte uncompressed JSON into RAM, while handling incomplete or invalid series cleanly (filtering 745 files down to 727 valid series).
- **Zero-Leak Data Compliance**: The hackathon GRID license strictly prohibits committing raw or derived GRID data to Git. We solved this with a dual-mode architecture: a strictly gitignored `.local-data/` pipeline paired with a client-side browser loader and labeled synthetic scrim defaults for judges opening the live URL.

## Accomplishments We Are Proud Of

- Streaming all 745 official GRID LoL `.jsonl.zst` files with zero external compression dependencies at 90.95 ms per series.
- Turning Fearless Draft pool exhaustion from a gut feeling into a transparent, deterministic 5-role radar that updates instantaneously on every ban click.
- Keeping the entire production web app under 100 kB gzipped (97.26 kB) while delivering a broadcast-grade three-column tactical interface.

## What's Next

- Integrating live tournament-realm draft feeds for real-time on-stage scrim tracking.
- Adding patch-aware champion tier weighting and custom coach-assigned comfort overrides per player.
- Exporting one-page between-game PDF briefing cards directly from the Scouting Dossier view.

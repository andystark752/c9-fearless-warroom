# Best AI-Powered Workflow Story: Turning 353.8 MB of Raw GRID Telemetry into a Playoff-Ready Fearless Draft Engine

**Bonus Prize Target:** Best AI-Powered Workflow Story ($1,000)
**Tools Featured:** JetBrains IDE (`.idea/` run configurations, code style & inspection profiles) + Junie AI Engineering Guidelines (`.junie/guidelines.md`)
**Time Log:** [need: actual recorded build duration before final submission]

---

## The Engineering Problem

Building a Fearless Draft war room for League of Legends in a hackathon sprint creates three simultaneous failure modes:
1. **Unfamiliar Event Schema**: The official GRID LoL dataset spans 745 compressed `.jsonl.zst` series (353.8 MB, 1.79 million events). Guessing field names leads to silent parsing bugs.
2. **Strict Data-License Red Line**: Committing a single raw or derived GRID file to Git disqualifies the submission.
3. **Domain Invariant Drift**: As UI components grow, it is easy for draft state rules (cross-game lockouts, pool collapse thresholds, `tabular-nums` alignment) to diverge between the engine and the HUD.

## How JetBrains IDE + Junie Solved It

### 1. Encoding Hard Invariants First (`.junie/guidelines.md`)
Before writing UI components, we wrote `.junie/guidelines.md` as a machine-readable engineering contract for Junie. It locked three non-negotiable rules into every AI-assisted task:
- **Zero-Leak GRID Compliance**: All real GRID ingestion stays in `scripts/ingest-grid.mjs` -> `.local-data/grid-index.json` (gitignored), with client-side browser upload in `src/lib/gridParser.ts` and labeled synthetic scrim defaults for online judges.
- **Deterministic Fearless Engine**: Any champion picked by either team in Games `1..(N-1)` locks out for Game `N`, and `computeRoleCollapseMetrics` / `computeTargetBans` stay pure and under 5 ms.
- **Broadcast HUD Discipline**: Exact Cloud9 palette (`#090C12`, `#111622`, `#00AEEF`, `#FFB020`, `#FF4655`), `tabular-nums` on every metric, and clean `tsc --noEmit` + `vite build` before closing any task.

### 2. Schema Discovery to Streaming Pipeline (`scripts/ingest-grid.mjs`)
Using JetBrains IDE run configurations (`GRID__Ingest_Local_LoL_Dataset.xml`) alongside Junie, we inspected the nested `seriesState`, `draftActions`, and `objectives` structures across real `.jsonl.zst` feeds and built a zero-dependency Node.js 24 streaming parser using native `zlib.createZstdDecompress()`.
- **Verified result**: 745 files (353.8 MB) -> 727 valid series (130 BO5s), 1,695 games, 33,882 draft actions, and 1,792,202 events parsed in **67,756 ms** (**90.95 ms/series**, **5.2 MB/s**).

### 3. Type-Safe UI Iteration Under Guardrails
With `.idea/codeStyles/Project.xml`, `.idea/inspectionProfiles/Project_Default.xml`, and `.idea/runConfigurations/War_Room__Production_Build.xml` wired up, every iteration on the three-column War Room (`DraftStateMachine`, `RiftTacticalMap`, `CollapseRadarPanel`) stayed strictly typed against `src/types/warroom.ts`. Final production verification (`tsc -b && vite build`) passed with zero errors at **97.26 kB gzipped**.

---

## 60-Second Video Cut Beat Sheet (for @Director & @Video Editor)

- **0:00 to 0:12 (The Constraint)**: Show `.junie/guidelines.md` in JetBrains IDE highlighting the 3 hard invariants (GRID license isolation, Fearless rules, `< 5 ms` pure engine). Voiceover: "In a hackathon, AI moves fast, which usually means schema bugs and broken rules. We started by writing our hard invariants into Junie's guidelines."
- **0:12 to 0:30 (Data Pipeline)**: Run `GRID__Ingest_Local_LoL_Dataset` inside JetBrains IDE. Show the terminal streaming 745 `.jsonl.zst` files (1.79M events) in 90.95 ms per series while `.gitignore` keeps `.local-data/` strictly out of version control.
- **0:30 to 0:48 (Engine + UI Verification)**: Split screen of `src/lib/fearlessEngine.ts` and the live War Room clicking `G5 · 40 LOCKED` -> `APPLY TOP BAN` -> instant `POOL COLLAPSE` crimson alert, followed by `War_Room__Production_Build` passing with 0 errors (97.26 kB gzip).
- **0:48 to 1:00 (Takeaway)**: End card with project title and JetBrains IDE + Junie workflow credit. Voiceover: "Guardrails first, real telemetry second, zero-error production build in one sprint."

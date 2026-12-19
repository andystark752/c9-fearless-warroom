# Junie AI Engineering Guidelines — C9 FEARLESS // WAR ROOM

## Mission
Build and maintain a broadcast-grade **League of Legends Macro Scouting & Fearless Draft Management System** for the **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026** (Category 2).

## Hard Invariants (NEVER Violate)
1. **GRID Data License Compliance**:
   - NEVER commit raw `.jsonl.zst`, decompressed `.jsonl`, `meta/*.csv`, or derived `.local-data/grid-index.json` files into git.
   - All real GRID ingestion happens locally via `scripts/ingest-grid.mjs` (reading `STL_DATA_DIR`) or client-side in `src/lib/gridParser.ts`.
   - Public demo defaults MUST use explicitly labeled synthetic pro scrim data (`src/data/demoScrimData.ts`).
2. **Fearless Draft Correctness**:
   - Any champion picked by EITHER team in Games `1..(N-1)` is locked out for Game `N`.
   - `computeRoleCollapseMetrics` and `computeTargetBans` in `src/lib/fearlessEngine.ts` must remain pure, deterministic, and execute in `< 5ms`.
3. **Broadcast HUD Visual Standards**:
   - Base canvas `#090C12`, frosted tactical panels `#111622`, Cloud9 Ice Blue `#00AEEF`, Warning Amber `#FFB020`, Collapse Crimson `#FF4655`.
   - Always apply `tabular-nums` to countdown clocks, winrates, pool counters, and latency benchmarks.
   - Keep `tsc --noEmit` and `npm run build` passing with zero warnings/errors before finalizing any task.

## Architecture Map
- `scripts/ingest-grid.mjs` — Zero-dependency Node 24 native zstd streamer over official GRID LoL feeds.
- `src/lib/fearlessEngine.ts` — Fearless lockout state machine, 5-role Pool Collapse calculator, Target Ban Optimizer, Flex/Counter simulator.
- `src/lib/gridParser.ts` — Client-side parser for `.local-data/grid-index.json` and raw GRID `.jsonl` match files.
- `src/components/` — 3-Column Broadcast War Room (`DraftStateMachine`, `RiftTacticalMap`, `CollapseRadarPanel`) + `ScoutingDossierView` + `GridPipelineView`.

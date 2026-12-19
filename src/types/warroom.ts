export type Role = "TOP" | "JUG" | "MID" | "BOT" | "SUP";

export type Side = "blue" | "red";

export type SeriesFormat = "BO5" | "BO3";

export type DataMode = "demo" | "grid";

export type MapOverlay = "jungle" | "objectives" | "vision" | "sidedelta";

export type ActiveTab = "warroom" | "dossier" | "pipeline";

export interface ChampionMeta {
  name: string;
  primaryRole: Role;
  flexRoles: Role[];
  archetype: string;
  damage: "AD" | "AP" | "MIXED" | "TANK";
  lanePrio: number; // 1-10
  counters: string[];
  counteredBy: string[];
}

export interface ChampionPoolEntry {
  champion: string;
  games: number;
  winRate: number; // 0-100
  kda: number;
  tier: "S" | "A" | "B";
}

export interface PlayerProfile {
  role: Role;
  playerName: string;
  pool: ChampionPoolEntry[];
}

export interface JunglePathArc {
  id: string;
  label: string;
  frequencyPct: number;
  gankLane: "TOP" | "MID" | "BOT";
  timingWindow: string;
  points: [number, number][]; // normalized 0..100 SVG coords
}

export interface VisionZone {
  id: string;
  label: string;
  x: number; // 0..100
  y: number; // 0..100
  radius: number;
  controlPct: number;
}

export type MetricProvenance = "measured" | "estimate" | "simulated";

export interface TeamMacroProfile {
  blueWinRate: number;
  redWinRate: number;
  firstBloodRate: number;
  firstTowerRate: number;
  firstDragonRate: number;
  avgGrubs: number;
  avgHerald: number;
  avgDragons: number;
  avgBarons: number;
  avgDurationMin: number;
  visionPerMin: number;
  goldDiff10: number;
  goldDiff15: number;
  earlyPace: number; // 0-100
  midPace: number; // 0-100
  latePace: number; // 0-100
  gankSplit: { top: number; mid: number; bot: number };
  firstMoveLeadSec: { grubs: number; dragon: number; baron: number };
  junglePaths: JunglePathArc[];
  visionZones: VisionZone[];
  provenance: MetricProvenance;
  estimatedFields: string[];
}

export interface TeamProfile {
  id: string;
  name: string;
  tag: string;
  region: string;
  gamesPlayed: number;
  winRate: number;
  macro: TeamMacroProfile;
  roster: Record<Role, PlayerProfile>;
  topBannedAgainst: { champion: string; count: number }[];
}

export interface DraftPick {
  role: Role;
  champion: string;
}

export interface GameDraft {
  gameNumber: number;
  blueBans: string[];
  redBans: string[];
  bluePicks: DraftPick[];
  redPicks: DraftPick[];
  winner?: Side;
}

export interface SeriesMatchup {
  id: string;
  label: string;
  event: string;
  format: SeriesFormat;
  allyTeam: TeamProfile;
  opponentTeam: TeamProfile;
  allySideByGame: Record<number, Side>;
  firstSelectionByGame?: Record<number, Side>;
  games: GameDraft[];
}

export interface LockedChampionInfo {
  champion: string;
  lockedInGame: number;
  pickedBy: "ally" | "opponent";
  role: Role;
}

export interface RoleCollapseMetric {
  role: Role;
  playerName: string;
  totalPool: number;
  remainingComfort: number; // S/A tier available
  remainingTotal: number;
  lockedCount: number;
  status: "HEALTHY" | "STRAINED" | "COLLAPSE";
  collapseSeverity: number; // 0-100
  survivalGrade: "S" | "A" | "B" | "C" | "D" | "F";
  decayCurve: number[]; // G1..G5 remaining comfort projection
  bestAvailable: ChampionPoolEntry[];
  fallbackWinRate: number;
}

export interface TargetBanRecommendation {
  champion: string;
  targetRole: Role;
  playerName: string;
  leverageScore: number; // 0-100
  triggersCollapse: boolean;
  isFlexDisruption: boolean;
  winRateDrop: number;
  rationale: string;
}

export interface FlexThreat {
  champion: string;
  possibleRoles: Role[];
  confidencePct: number;
  counters: {
    champion: string;
    role: Role;
    winRateDelta: number | null;
    lanePrio: number;
    note: string;
  }[];
}

export interface GridPipelineStats {
  filesScanned: number;
  validSeries: number;
  skippedSeries: number;
  bo5Series: number;
  totalGames: number;
  totalDraftActions: number;
  totalEnvelopes: number;
  totalEvents: number;
  uniqueTeams: number;
  uniqueChampions: number;
  compressedMB: number;
  elapsedMs: number;
  msPerSeries: number;
  throughputMBs: number;
}

export interface GridIndexPayload {
  schemaVersion: string;
  generatedAt: string;
  stats: GridPipelineStats;
  teams: Array<{
    id: string;
    name: string;
    gamesPlayed: number;
    winRate: number;
    blueWinRate: number;
    redWinRate: number;
    firstBloodRate: number;
    firstTowerRate: number;
    firstDragonRate: number;
    avgGrubs: number;
    avgHerald?: number;
    avgDragons: number;
    avgBarons: number;
    avgDurationMin: number;
    visionPerMin: number;
    avgGoldDiff: number;
    topBannedAgainst: { champion: string; count: number }[];
    roster: Record<Role, { playerName: string; pool: ChampionPoolEntry[] }>;
  }>;
  featuredSeries?: Array<{
    id: string;
    format: string;
    event: string;
    stage: string;
    teams: { id: string; name: string; score: number; won: boolean }[];
    games: Array<{
      gameNumber: number;
      durationSec: number;
      draftActions: { seq: number; type: string; teamId: string; champion: string }[];
      teams: Array<{
        id: string;
        name: string;
        side: Side;
        won: boolean;
        players: {
          role?: Role;
          roleSource?: string;
          name: string;
          champion: string;
          items?: string[];
          neutralKills?: number;
          minionKills?: number;
          visionScore?: number;
        }[];
      }>;
    }>;
  }>;
}

import { CHAMPION_CATALOG, ROLES } from "../data/demoScrimData";
import type { Role } from "../types/warroom";

export interface RoleInferencePlayer {
  name?: string;
  champion?: string;
  roles?: Array<string | { id?: string; name?: string }>;
  role?: string;
  items?: string[];
  neutralKills?: number;
  minionKills?: number;
  visionScore?: number;
  roleSource?: string;
}

const ROLE_ALIASES: Record<string, Role> = {
  TOP: "TOP",
  TOPLANE: "TOP",
  TOP_LANE: "TOP",
  JUNGLE: "JUG",
  JUNGLER: "JUG",
  JUG: "JUG",
  JG: "JUG",
  MID: "MID",
  MIDDLE: "MID",
  MIDLANE: "MID",
  BOT: "BOT",
  BOTTOM: "BOT",
  ADC: "BOT",
  DUO_CARRY: "BOT",
  SUP: "SUP",
  SUPPORT: "SUP",
  UTILITY: "SUP",
  DUO_SUPPORT: "SUP",
};

const JUNGLE_ITEM = /jungle quest|emberknife|hailblade|gustwalker|scorchclaw|mosstomper/i;
const TOP_ITEM = /top lane quest/i;
const MID_ITEM = /mid lane quest/i;
const SUPPORT_ITEM =
  /world atlas|runic compass|bounty of worlds|celestial opposition|solstice sleigh|bloodsong|dream maker|zaz'zak|spectral sickle|steel shoulderguards|relic shield|shoulder guard|targon's|pauldrons of whiterock|bulwark of the mountain|black mist scythe/i;

function normalizeRole(raw: string | undefined): Role | null {
  if (!raw) return null;
  const key = raw.replace(/[^a-zA-Z]/g, "").toUpperCase();
  return ROLE_ALIASES[key] || null;
}

function explicitRole(player: RoleInferencePlayer): Role | null {
  const direct = normalizeRole(player.role);
  if (direct) return direct;
  for (const entry of player.roles || []) {
    const label = typeof entry === "string" ? entry : entry.name || entry.id;
    const mapped = normalizeRole(label);
    if (mapped) return mapped;
  }
  return null;
}

function itemText(player: RoleInferencePlayer): string {
  return (player.items || []).join(" | ");
}

/**
 * GRID LoL player rows are not a role column and are not stably ordered
 * TOP→SUP. Prefer an explicit GRID role when present; otherwise infer from
 * lane-quest items, jungle camps, support items, CS/vision, then champion.
 */
export function inferTeamRoles(players: RoleInferencePlayer[]): Role[] {
  const assigned: Array<Role | null> = players.map(() => null);
  const taken = new Set<Role>();

  const claim = (index: number, role: Role) => {
    if (assigned[index] || taken.has(role)) return false;
    assigned[index] = role;
    taken.add(role);
    return true;
  };

  players.forEach((player, index) => {
    const role = explicitRole(player);
    if (role) claim(index, role);
  });

  const hasTelemetry = players.some(
    (player) => (player.neutralKills || 0) > 0 || (player.minionKills || 0) > 0 || (player.items || []).length > 0
  );
  const jungleIdx = players
    .map((player, index) => ({ player, index }))
    .filter(({ index }) => !assigned[index])
    .sort((a, b) => (b.player.neutralKills || 0) - (a.player.neutralKills || 0));
  if (
    hasTelemetry &&
    jungleIdx[0] &&
    ((jungleIdx[0].player.neutralKills || 0) >= 40 || JUNGLE_ITEM.test(itemText(jungleIdx[0].player)))
  ) {
    claim(jungleIdx[0].index, "JUG");
  }
  players.forEach((player, index) => {
    if (JUNGLE_ITEM.test(itemText(player))) claim(index, "JUG");
    if (TOP_ITEM.test(itemText(player))) claim(index, "TOP");
    if (MID_ITEM.test(itemText(player))) claim(index, "MID");
    if (SUPPORT_ITEM.test(itemText(player))) claim(index, "SUP");
  });

  const open = players
    .map((player, index) => ({ player, index }))
    .filter(({ index }) => !assigned[index]);
  if (hasTelemetry && !taken.has("SUP") && open.length > 0) {
    const support = [...open].sort((a, b) => {
      const cs = (a.player.minionKills || 0) - (b.player.minionKills || 0);
      if (cs !== 0) return cs;
      return (b.player.visionScore || 0) - (a.player.visionScore || 0);
    })[0];
    if (support && (support.player.minionKills || 0) <= 90) claim(support.index, "SUP");
  }

  players.forEach((player, index) => {
    if (assigned[index]) return;
    const primary = player.champion ? CHAMPION_CATALOG[player.champion]?.primaryRole : undefined;
    if (primary) claim(index, primary);
  });

  const leftoverRoles = ROLES.filter((role) => !taken.has(role));
  players.forEach((_, index) => {
    if (assigned[index]) return;
    const next = leftoverRoles.shift();
    if (next) claim(index, next);
  });

  return assigned.map((role, index) => role || ROLES[index] || "MID");
}

export function readUnitKills(
  unitKills: Array<{ unitName?: string; count?: number }> | undefined,
  unitName: string
): number {
  if (!Array.isArray(unitKills)) return 0;
  const hit = unitKills.find((entry) => entry.unitName === unitName);
  return Number(hit?.count || 0);
}

export function readItemNames(inventory: { items?: Array<{ name?: string }> } | undefined): string[] {
  if (!inventory || !Array.isArray(inventory.items)) return [];
  return inventory.items.map((item) => item.name || "").filter(Boolean);
}

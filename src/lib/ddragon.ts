export const DDRAGON_FALLBACK_VERSION = "16.24.1";
export const DDRAGON_VERSIONS_URL = "https://ddragon.leagueoflegends.com/api/versions.json";

const SPECIAL_CHAMPION_IDS: Record<string, string> = {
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
};

let currentVersion = DDRAGON_FALLBACK_VERSION;
let loadPromise: Promise<string> | null = null;
const listeners = new Set<() => void>();

export function toDdragonChampionId(displayName: string): string {
  const trimmed = displayName.trim();
  if (!trimmed) return "";
  const special = SPECIAL_CHAMPION_IDS[trimmed];
  if (special) return special;
  return trimmed.replace(/[\s'.]/g, "");
}

export function championPortraitUrl(displayName: string, version = currentVersion): string {
  const id = toDdragonChampionId(displayName);
  return `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${id}.png`;
}

export function getDdragonVersion(): string {
  return currentVersion;
}

export function subscribeDdragonVersion(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setDdragonVersion(version: string) {
  if (!version || version === currentVersion) return;
  currentVersion = version;
  listeners.forEach((listener) => listener());
}

export function loadDdragonVersion(): Promise<string> {
  if (!loadPromise) {
    loadPromise = fetch(DDRAGON_VERSIONS_URL)
      .then(async (response) => {
        if (!response.ok) return currentVersion;
        const versions = (await response.json()) as unknown;
        if (Array.isArray(versions) && typeof versions[0] === "string" && versions[0]) {
          setDdragonVersion(versions[0]);
        }
        return currentVersion;
      })
      .catch(() => currentVersion);
  }
  return loadPromise;
}

export function championMonogram(displayName: string): string {
  const parts = displayName
    .replace(/[^a-zA-Z0-9 ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return displayName.replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase() || "?";
}

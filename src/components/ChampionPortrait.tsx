import React, { useEffect, useState } from "react";
import {
  championMonogram,
  championPortraitUrl,
  getDdragonVersion,
  subscribeDdragonVersion,
} from "../lib/ddragon";
import type { Side } from "../types/warroom";

export type PortraitVariant = "pick" | "ban" | "locked" | "plain";

interface ChampionPortraitProps {
  champion: string;
  variant?: PortraitVariant;
  side?: Side;
  sizeClass?: string;
  lockedInGame?: number;
  goldBorder?: boolean;
  className?: string;
}

export const ChampionPortrait: React.FC<ChampionPortraitProps> = ({
  champion,
  variant = "plain",
  side = "blue",
  sizeClass = "h-10 w-10",
  lockedInGame,
  goldBorder = false,
  className = "",
}) => {
  const [version, setVersion] = useState(getDdragonVersion);
  const [failed, setFailed] = useState(false);

  useEffect(() => subscribeDdragonVersion(() => setVersion(getDdragonVersion())), []);

  useEffect(() => {
    setFailed(false);
  }, [champion, version]);

  const label =
    variant === "ban"
      ? `Banned: ${champion}`
      : variant === "locked"
      ? `Fearless locked: ${champion}${lockedInGame ? ` in Game ${lockedInGame}` : ""}`
      : champion;

  const borderClass = goldBorder
    ? "border-[1.5px] border-[#FFB020]"
    : variant === "ban"
    ? "border-[1.5px] border-[#FF4655]"
    : variant === "locked"
    ? "border border-[#FFB020]/45"
    : variant === "pick"
    ? side === "red"
      ? "champ-pick-red"
      : "champ-pick-blue"
    : "border border-slate-500/30";

  return (
    <span
      className={`champ-portrait relative inline-flex shrink-0 overflow-hidden rounded-[3px] bg-[#111622] ${sizeClass} ${borderClass} ${className}`}
      title={label}
      aria-label={label}
    >
      {failed || !champion ? (
        <span className="champ-monogram flex h-full w-full items-center justify-center font-display text-[10px] font-extrabold tracking-wide text-[#C5CDD8]">
          {championMonogram(champion || "?")}
        </span>
      ) : (
        <img
          src={championPortraitUrl(champion, version)}
          alt=""
          draggable={false}
          className={`h-full w-full object-cover ${
            variant === "ban" ? "champ-portrait-ban" : variant === "locked" ? "champ-portrait-locked" : ""
          }`}
          onError={() => setFailed(true)}
        />
      )}
      {variant === "ban" && <span className="champ-ban-slash" aria-hidden="true" />}
      {variant === "locked" && (
        <>
          <span className="champ-lock-hatch" aria-hidden="true" />
          <span className="champ-lock-badge">
            {lockedInGame ? `G${lockedInGame}` : "LK"}
          </span>
        </>
      )}
    </span>
  );
};

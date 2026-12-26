import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { TennisTable } from "../../client/client-db/tennis-table";
import { wrappedYearAt } from "../../client/client-db/wrapped";
import { useEventDbContext } from "../../wrappers/event-db-context";
import { leagueWrappedPath } from "../wrapped/league-wrapped-slides";

/** The banner shows in December and January: the months when the Wrapped of a year is new. */
export function isWrappedSeason(time: number): boolean {
  const month = new Date(time).getMonth();
  return month === 11 || month === 0;
}

/** The year of the Wrapped to advertise, or undefined when there is no banner. */
export function wrappedBannerYear(context: TennisTable, now: number): number | undefined {
  if (!isWrappedSeason(now)) return undefined;
  const year = wrappedYearAt(now);
  const start = new Date(year, 0, 1).getTime();
  const end = new Date(year + 1, 0, 1).getTime();
  const hasGames = context.games.some((game) => game.playedAt >= start && game.playedAt < end);
  return hasGames ? year : undefined;
}

export const WrappedBanner: React.FC = () => {
  const context = useEventDbContext();
  const year = useMemo(() => wrappedBannerYear(context, Date.now()), [context]);
  if (year === undefined) return null;

  return (
    <Link
      to={leagueWrappedPath(year)}
      className="w-full rounded-lg px-3 py-2 text-white shadow-lg bg-gradient-to-br from-fuchsia-600 via-purple-600 to-indigo-700 flex items-center gap-3 hover:brightness-110 transition"
    >
      <span className="text-2xl">🎁</span>
      <div className="min-w-0 flex-1">
        <p className="font-black leading-tight">Wrapped {year} is ready!</p>
        <p className="text-xs opacity-90">Tap to see the year of the league. Open your player page to see your year.</p>
      </div>
      <span className="text-xl font-black">›</span>
    </Link>
  );
};

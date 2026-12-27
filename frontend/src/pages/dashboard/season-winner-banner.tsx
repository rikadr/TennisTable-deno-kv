import React from "react";
import { Link } from "react-router-dom";
import { TennisTable } from "../../client/client-db/tennis-table";
import { ONE_WEEK } from "../../common/time-in-ms";
import { fmtNum } from "../../common/number-utils";
import { useEventDbContext } from "../../wrappers/event-db-context";
import { WinnerBox } from "../tournament/winner-box";
import { DashboardCard } from "./dashboard-card";

export const SEASON_WINNER_WINDOW = ONE_WEEK;

type RecentSeasonWinner = { playerId: string; seasonNumber: number; seasonStart: number };

/** The winner of the season that ended in the last week, or undefined when there is no banner. */
export function recentSeasonWinner(context: TennisTable, now: number): RecentSeasonWinner | undefined {
  const seasons = context.seasons.getSeasons();
  const index = seasons.findIndex((season) => now > season.end && now - season.end <= SEASON_WINNER_WINDOW);
  if (index === -1) return undefined;

  const season = seasons[index];
  return { playerId: season.getLeaderboard()[0].playerId, seasonNumber: index + 1, seasonStart: season.start };
}

export const SeasonWinnerBanner: React.FC = () => {
  const context = useEventDbContext();
  const winner = recentSeasonWinner(context, Date.now());
  if (!winner) return null;

  return (
    <DashboardCard title="Seasons" to="/season/list">
      <div className="px-2 pb-2">
        <div className="space-y-1 p-2 ring-1 ring-secondary-background rounded-lg">
          <Link
            to={`/season?seasonStart=${winner.seasonStart}`}
            className="block text-lg text-center text-secondary-text w-full py-1 px-2 rounded-md font-bold bg-secondary-background hover:bg-secondary-background/70"
          >
            Season {fmtNum(winner.seasonNumber)}
          </Link>
          <WinnerBox winner={winner.playerId} />
        </div>
      </div>
    </DashboardCard>
  );
};

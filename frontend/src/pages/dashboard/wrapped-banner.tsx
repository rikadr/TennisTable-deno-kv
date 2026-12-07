import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { TennisTable } from "../../client/client-db/tennis-table";
import { wrappedYearAt } from "../../client/client-db/wrapped";
import { useEventDbContext } from "../../wrappers/event-db-context";
import { ProfilePicture } from "../player/profile-picture";

/** The banner shows in December and January: the months when the Wrapped of a year is new. */
export function isWrappedSeason(time: number): boolean {
  const month = new Date(time).getMonth();
  return month === 11 || month === 0;
}

export type WrappedBannerData = {
  year: number;
  /** The active players with a game in the year, with the most games first. */
  players: { id: string; name: string; games: number }[];
};

export function wrappedBannerData(context: TennisTable, now: number): WrappedBannerData | undefined {
  if (!isWrappedSeason(now)) return undefined;
  const year = wrappedYearAt(now);
  const start = new Date(year, 0, 1).getTime();
  const end = new Date(year + 1, 0, 1).getTime();

  const gamesPerPlayer = new Map<string, number>();
  for (const game of context.games) {
    if (game.playedAt < start || game.playedAt >= end) continue;
    gamesPerPlayer.set(game.winner, (gamesPerPlayer.get(game.winner) ?? 0) + 1);
    gamesPerPlayer.set(game.loser, (gamesPerPlayer.get(game.loser) ?? 0) + 1);
  }

  const players = context.eventStore.playersProjector.activePlayers
    .filter((player) => gamesPerPlayer.has(player.id))
    .map((player) => ({ id: player.id, name: player.name, games: gamesPerPlayer.get(player.id) ?? 0 }))
    .sort((a, b) => b.games - a.games || a.name.localeCompare(b.name));

  if (players.length === 0) return undefined;
  return { year, players };
}

export const WrappedBanner: React.FC = () => {
  const context = useEventDbContext();
  const data = useMemo(() => wrappedBannerData(context, Date.now()), [context]);
  if (!data) return null;

  return (
    <div className="w-full rounded-lg p-3 text-white shadow-lg bg-gradient-to-br from-fuchsia-600 via-purple-600 to-indigo-700">
      <div className="flex items-center gap-3">
        <span className="text-3xl">🎁</span>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider opacity-80">Tennis Table Wrapped</p>
          <p className="text-xl font-black leading-tight">Your {data.year} is ready!</p>
        </div>
      </div>
      <p className="text-sm mt-2 opacity-90">See your games, rivals, upsets and more. Select your player:</p>
      <div className="flex flex-wrap gap-1 mt-3">
        {data.players.map((player) => (
          <Link
            key={player.id}
            to={`/player/${player.id}/wrapped?year=${data.year}`}
            className="flex flex-col items-center gap-1 w-16 shrink-0 rounded-lg p-1 hover:bg-white/15 transition-colors"
          >
            <ProfilePicture playerId={player.id} size={44} border={2} />
            <span className="text-xs font-semibold w-full truncate text-center">{player.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
};

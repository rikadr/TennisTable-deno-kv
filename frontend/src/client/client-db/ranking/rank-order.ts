/** The values that decide the place of a ranked player on the leaderboard */
export type RankOrderStats = {
  elo: number;
  /** All games won, also the games before the player was ranked */
  wins: number;
  /** All games played, also the games before the player was ranked */
  games: number;
  /** The time of the first game. Undefined for a player with no games */
  firstGameAt: number | undefined;
  /** The time the player was registered */
  createdAt: number;
};

/**
 * The order of the leaderboard. A negative result puts `a` before `b`.
 *
 * 1. The higher Elo.
 * 2. More games won.
 * 3. More games played.
 * 4. The earlier first game. A player with no games is after a player with games.
 * 5. The earlier registration.
 */
export function compareRankOrder(a: RankOrderStats, b: RankOrderStats): number {
  return (
    b.elo - a.elo ||
    b.wins - a.wins ||
    b.games - a.games ||
    (a.firstGameAt ?? Infinity) - (b.firstGameAt ?? Infinity) ||
    a.createdAt - b.createdAt ||
    0
  );
}

type GameCounts = { wins: number; games: number; firstGameAt: number };

/**
 * Counts the wins, the games and the first game of each player while games are
 * replayed, so a replay can order its players at each point in time.
 */
export class RankTiebreaks {
  #counts = new Map<string, GameCounts>();
  #createdAt: (playerId: string) => number | undefined;

  constructor(createdAt: (playerId: string) => number | undefined) {
    this.#createdAt = createdAt;
  }

  addGame(game: { winner: string; loser: string; playedAt: number }) {
    for (const playerId of [game.winner, game.loser]) {
      const counts = this.#counts.get(playerId) ?? { wins: 0, games: 0, firstGameAt: game.playedAt };
      counts.games++;
      if (playerId === game.winner) counts.wins++;
      this.#counts.set(playerId, counts);
    }
  }

  stats(playerId: string, elo: number): RankOrderStats {
    const counts = this.#counts.get(playerId);
    return {
      elo,
      wins: counts?.wins ?? 0,
      games: counts?.games ?? 0,
      firstGameAt: counts?.firstGameAt,
      createdAt: this.#createdAt(playerId) ?? Infinity,
    };
  }

  /** True when `a` is before `b` on the leaderboard */
  isAhead(a: { id: string; elo: number }, b: { id: string; elo: number }): boolean {
    return compareRankOrder(this.stats(a.id, a.elo), this.stats(b.id, b.elo)) < 0;
  }
}

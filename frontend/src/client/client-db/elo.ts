import { Game } from "./event-store/projectors/games-projector";
import { Player } from "./event-store/projectors/players-projector";

/**
 * `ranked` is true from the time the player becomes ranked. Before that, `elo` is
 * INITIAL_ELO and has no meaning: the games of an unranked player move no points.
 */
export type PlayerWithElo = Player & { elo: number; totalGames: number; ranked: boolean };

/** The time each ranked player becomes ranked, and the Elo the player starts with */
export type RankingStarts = ReadonlyMap<string, { rankedAt: number; startElo: number }>;

export abstract class Elo {
  static readonly K = 32;
  static readonly DIVISOR = 400;
  static readonly INITIAL_ELO = 1_000;

  /**
   * Replays the games in the given order. A game moves points only when both players are ranked.
   * A player becomes ranked with the start Elo before the first game after `rankedAt`, so a game
   * at `rankedAt` moves no points. `onGameResult` runs for each game, with 0 points for a game
   * that moves no points. The same rules are in `computeRankings`.
   */
  static eloCalculator(
    games: Game[],
    players: Player[],
    rankings: RankingStarts,
    onGameResult?: (map: Map<string, PlayerWithElo>, game: Game, pointsWon: number) => void,
  ): Map<string, PlayerWithElo> {
    const playerMap = new Map<string, PlayerWithElo>(
      players.map((player) => [player.id, { ...player, elo: this.INITIAL_ELO, totalGames: 0, ranked: false }]),
    );
    const pending = [...rankings]
      .filter(([playerId]) => playerMap.has(playerId))
      .sort(([, a], [, b]) => a.rankedAt - b.rankedAt);
    let next = 0;
    const activate = (isDue: (rankedAt: number) => boolean) => {
      while (next < pending.length && isDue(pending[next][1].rankedAt)) {
        const [playerId, { startElo }] = pending[next++];
        const player = playerMap.get(playerId)!;
        player.elo = startElo;
        player.ranked = true;
      }
    };

    games.forEach((game) => {
      const winner = playerMap.get(game.winner);
      const loser = playerMap.get(game.loser);
      if (!winner || !loser) {
        // Only games with both players existing in the player list will counted
        return;
      }
      activate((rankedAt) => rankedAt < game.playedAt);
      winner.totalGames++;
      loser.totalGames++;

      let pointsWon = 0;
      if (winner.ranked && loser.ranked) {
        const { winnersNewElo, losersNewElo } = this.calculateELO(winner.elo, loser.elo);
        pointsWon = winnersNewElo - winner.elo;
        winner.elo = winnersNewElo;
        loser.elo = losersNewElo;
      }

      onGameResult && onGameResult(playerMap, game, pointsWon);
      activate((rankedAt) => rankedAt <= game.playedAt);
    });
    activate(() => true);
    return playerMap;
  }

  /** The expected result of a game for a player: the probability of a win. */
  static expectedResult(score: number, opponentScore: number): number {
    return 1 / (1 + Math.pow(10, (opponentScore - score) / this.DIVISOR));
  }

  static calculateELO(winnersElo: number, losersElo: number) {
    // Calculate the expected scores for both players
    const expectedScoreWinner = this.expectedResult(winnersElo, losersElo);
    const expectedScoreLoser = this.expectedResult(losersElo, winnersElo);

    const winnersNewElo = winnersElo + Elo.K * (1 - expectedScoreWinner);
    const losersNewElo = losersElo + Elo.K * (0 - expectedScoreLoser);

    return {
      winnersNewElo,
      losersNewElo,
    };
  }
}

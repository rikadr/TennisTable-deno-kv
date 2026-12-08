import { Elo } from "../elo";
import { Game } from "../event-store/projectors/games-projector";
import { PlayerRanking, RankingRules } from "../event-store/projectors/ranking-projector";
import { solveExpectedScores, PairFraction } from "../expected-scores";
import { PairStats } from "../pair-stats";
import { PlayerStrengths } from "../player-strengths";

/** No player is ranked until this number of players meet the rules. Then they are ranked together */
export const MIN_RANKED_PLAYERS = 5;

export type RankingSource = "auto" | "admin";

export type ComputedRanking = {
  playerId: string;
  rankedAt: number;
  startElo: number;
  /** "event" when a PLAYER_RANKED event sets the values, "calculated" when the rules give them */
  origin: "event" | "calculated";
};

export type RankingProgress = {
  opponents: number;
  games: number;
  gamesWithPoints: number;
};

export type RankingRequirements = Pick<RankingRules, "minOpponents" | "minGames" | "minGamesWithPoints">;

export type RankingResult = {
  /** One entry for each player who is ranked or who meets the rules */
  rankings: Map<string, ComputedRanking>;
  /** The counts of each player who played a game, over all games */
  progress: Map<string, RankingProgress>;
  /** The Elo of each ranked player after the last game */
  elo: Map<string, number>;
};

/** A game has every point recorded when it has the points of each set it played */
export function hasAllPoints(game: Game): boolean {
  const score = game.score;
  if (!score?.setPoints || score.setPoints.length === 0) return false;
  return score.setPoints.length === score.setsWon.gameWinner + score.setsWon.gameLoser;
}

/** The opponents requirement cannot be more than the other players who have played a game */
export function effectiveMinOpponents(rules: RankingRequirements, playersWithGames: number): number {
  return Math.max(1, Math.min(rules.minOpponents, playersWithGames - 1));
}

export function meetsRules(progress: RankingProgress, rules: RankingRequirements, playersWithGames: number): boolean {
  return (
    progress.games >= rules.minGames &&
    progress.gamesWithPoints >= rules.minGamesWithPoints &&
    progress.opponents >= effectiveMinOpponents(rules, playersWithGames)
  );
}

/**
 * Replays the games with the ranking rules:
 *
 * - A game moves Elo points only when both players are ranked. All other games are frozen.
 * - A player with a PLAYER_RANKED event is ranked from its `rankedAt`, with its `startElo`.
 * - A player without an event is ranked at the game where the player first meets the rules.
 *   The start Elo is the score where the Elo expected results against the ranked players are
 *   equal to the strength model's predictions, fitted on the games up to that game.
 * - No player is ranked by the rules until MIN_RANKED_PLAYERS players meet them. Then they are
 *   all ranked at the same time. When nobody is ranked yet, they start at 1000 and are solved
 *   together, so the total stays the number of players times 1000.
 * - A calculated start Elo is rounded to the nearest START_ELO_STEP. Players can thus start at
 *   the same Elo. The leaderboard orders players with the same Elo by the tiebreak rules.
 *
 * The result depends only on the games, the events and the rules, so every client calculates
 * the same values.
 */
export function computeRankings(input: {
  games: Game[];
  rankingEvents: PlayerRanking[];
  rules: RankingRequirements | undefined;
  onGameResult?: (elo: Map<string, number>, game: Game, pointsWon: number) => void;
}): RankingResult {
  const games = [...input.games].sort((a, b) => a.playedAt - b.playedAt);
  const fixed = [...input.rankingEvents].sort((a, b) => a.rankedAt - b.rankedAt);
  const fixedIds = new Set(fixed.map((ranking) => ranking.playerId));

  const rankings = new Map<string, ComputedRanking>();
  const elo = new Map<string, number>();
  const progress = new Map<string, RankingProgress>();
  const opponents = new Map<string, Set<string>>();
  const waiting: string[] = [];

  let nextFixed = 0;
  const activateFixed = (isDue: (rankedAt: number) => boolean) => {
    while (nextFixed < fixed.length && isDue(fixed[nextFixed].rankedAt)) {
      const { playerId, rankedAt, startElo } = fixed[nextFixed++];
      rankings.set(playerId, { playerId, rankedAt, startElo, origin: "event" });
      elo.set(playerId, startElo);
    }
  };

  // The model is made only when the rules rank a player, because it is the slow part
  let model: { pairStats: PairStats; strengths: PlayerStrengths } | undefined;
  const strengthsAt = (time: number) => {
    if (!model) {
      const pairStats = new PairStats(games[games.length - 1].playedAt, games, 0);
      model = { pairStats, strengths: new PlayerStrengths(pairStats) };
    }
    model.pairStats.advanceTo(time);
    model.strengths.fit(time);
    return model.strengths;
  };

  const rank = (playerIds: string[], time: number) => {
    const model = strengthsAt(time);
    const seeds = elo.size === 0 ? seedTogether(model, playerIds) : seedAgainstPool(model, playerIds, elo);
    for (const playerId of playerIds) {
      const startElo = roundStartElo(seeds.get(playerId)!);
      rankings.set(playerId, { playerId, rankedAt: time, startElo, origin: "calculated" });
      elo.set(playerId, startElo);
    }
  };

  for (const game of games) {
    activateFixed((rankedAt) => rankedAt < game.playedAt);

    const winnerElo = elo.get(game.winner);
    const loserElo = elo.get(game.loser);
    if (winnerElo !== undefined && loserElo !== undefined) {
      const { winnersNewElo, losersNewElo } = Elo.calculateELO(winnerElo, loserElo);
      elo.set(game.winner, winnersNewElo);
      elo.set(game.loser, losersNewElo);
      input.onGameResult?.(elo, game, winnersNewElo - winnerElo);
    }

    const withPoints = hasAllPoints(game);
    for (const [playerId, opponentId] of [
      [game.winner, game.loser],
      [game.loser, game.winner],
    ]) {
      const playerProgress = progress.get(playerId) ?? { opponents: 0, games: 0, gamesWithPoints: 0 };
      const playerOpponents = opponents.get(playerId) ?? new Set<string>();
      playerOpponents.add(opponentId);
      opponents.set(playerId, playerOpponents);
      playerProgress.opponents = playerOpponents.size;
      playerProgress.games++;
      if (withPoints) playerProgress.gamesWithPoints++;
      progress.set(playerId, playerProgress);
    }

    activateFixed((rankedAt) => rankedAt <= game.playedAt);

    const rules = input.rules;
    const qualified = (rules === undefined ? [] : [game.winner, game.loser]).filter(
      (playerId) =>
        !rankings.has(playerId) &&
        !fixedIds.has(playerId) &&
        !waiting.includes(playerId) &&
        meetsRules(progress.get(playerId)!, rules!, progress.size),
    );
    waiting.push(...qualified);
    // Players with an event count toward the minimum, so their activation can also start the ranking
    if (waiting.length > 0 && rankings.size + waiting.length >= MIN_RANKED_PLAYERS) {
      rank(waiting.splice(0), game.playedAt);
    }
  }
  activateFixed(() => true);

  return { rankings, progress, elo };
}

/** A calculated start Elo is a multiple of this */
export const START_ELO_STEP = 50;

export function roundStartElo(elo: number): number {
  return Math.round(elo / START_ELO_STEP) * START_ELO_STEP;
}

/** The first ranked players: each starts at 1000, then the expected scores are solved together */
function seedTogether(model: PlayerStrengths, playerIds: string[]): Map<string, number> {
  const pairs: PairFraction[] = [];
  for (let i = 0; i < playerIds.length; i++) {
    for (let j = i + 1; j < playerIds.length; j++) {
      const prediction = model.getPrediction(playerIds[i], playerIds[j]);
      if (prediction) pairs.push({ a: playerIds[i], b: playerIds[j], fraction: prediction.fraction });
    }
  }
  const solved = solveExpectedScores(new Map(playerIds.map((id) => [id, Elo.INITIAL_ELO])), pairs);
  return new Map(playerIds.map((id) => [id, solved.get(id) ?? Elo.INITIAL_ELO]));
}

const FRACTION_LIMIT = 0.001;
const SEED_LOW = -4000;
const SEED_HIGH = 6000;
const SEED_STEPS = 60;

/**
 * Each player gets the score where the sum of the Elo expected results against the ranked
 * players is equal to the sum of the predicted results. The ranked players keep their Elo.
 * A player with no prediction against any ranked player gets the mean Elo of the ranked players.
 */
function seedAgainstPool(model: PlayerStrengths, playerIds: string[], pool: Map<string, number>) {
  const poolMean = [...pool.values()].reduce((sum, value) => sum + value, 0) / pool.size;
  const seeds = new Map<string, number>();
  for (const playerId of playerIds) {
    const references: { elo: number; fraction: number }[] = [];
    for (const [rankedId, rankedElo] of pool) {
      const prediction = model.getPrediction(playerId, rankedId);
      if (!prediction) continue;
      const fraction = Math.min(Math.max(prediction.fraction, FRACTION_LIMIT), 1 - FRACTION_LIMIT);
      references.push({ elo: rankedElo, fraction });
    }
    if (references.length === 0) {
      seeds.set(playerId, poolMean);
      continue;
    }
    // The missing result falls as the score rises, so a bisection finds the single root
    let low = SEED_LOW;
    let high = SEED_HIGH;
    for (let step = 0; step < SEED_STEPS; step++) {
      const mid = (low + high) / 2;
      const missing = references.reduce((sum, ref) => sum + ref.fraction - Elo.expectedResult(mid, ref.elo), 0);
      if (missing > 0) low = mid;
      else high = mid;
    }
    seeds.set(playerId, (low + high) / 2);
  }
  return seeds;
}

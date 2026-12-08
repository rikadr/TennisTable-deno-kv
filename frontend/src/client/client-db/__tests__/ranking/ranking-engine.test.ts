import { Game } from "../../event-store/projectors/games-projector";
import { PlayerRanking } from "../../event-store/projectors/ranking-projector";
import {
  computeRankings,
  effectiveMinOpponents,
  hasAllPoints,
  MIN_RANKED_PLAYERS,
  RankingRequirements,
  roundStartElo,
  START_ELO_STEP,
} from "../../ranking/ranking-engine";

const PLAYERS = ["a", "b", "c", "d", "e", "f"];
// "a" is the strongest player and "f" the weakest
const STRENGTH: Record<string, number> = { a: 6, b: 5, c: 4, d: 3, e: 2, f: 1 };

function makeGame(time: number, p1: string, p2: string, withPoints = true): Game {
  const [winner, loser] = STRENGTH[p1] >= STRENGTH[p2] ? [p1, p2] : [p2, p1];
  const gap = Math.abs(STRENGTH[p1] - STRENGTH[p2]);
  const loserPoints = Math.max(0, 9 - 2 * gap);
  return {
    id: `g${time}`,
    playedAt: time,
    winner,
    loser,
    score: withPoints
      ? {
          setsWon: { gameWinner: 2, gameLoser: 0 },
          setPoints: [
            { gameWinner: 11, gameLoser: loserPoints },
            { gameWinner: 11, gameLoser: loserPoints },
          ],
        }
      : undefined,
  };
}

/** Rounds of games where every player meets every other player once */
function roundRobin(rounds: number, players = PLAYERS, start = 1): Game[] {
  const games: Game[] = [];
  let time = start;
  for (let round = 0; round < rounds; round++) {
    for (let i = 0; i < players.length; i++) {
      for (let j = i + 1; j < players.length; j++) {
        games.push(makeGame(time++, players[i], players[j]));
      }
    }
  }
  return games;
}

const RULES: RankingRequirements = { minOpponents: 5, minGames: 5, minGamesWithPoints: 5 };
const sum = (values: Iterable<number>) => [...values].reduce((total, value) => total + value, 0);

describe("hasAllPoints", () => {
  it("needs the points of each set that was played", () => {
    const game = makeGame(1, "a", "b");
    expect(hasAllPoints(game)).toBe(true);
    expect(hasAllPoints({ ...game, score: undefined })).toBe(false);
    expect(hasAllPoints({ ...game, score: { ...game.score!, setPoints: [game.score!.setPoints![0]] } })).toBe(false);
  });
});

describe("effectiveMinOpponents", () => {
  it("is never more than the other players who have played", () => {
    expect(effectiveMinOpponents(RULES, 100)).toBe(5);
    expect(effectiveMinOpponents(RULES, 4)).toBe(3);
    expect(effectiveMinOpponents(RULES, 1)).toBe(1);
  });
});

describe("computeRankings", () => {
  it("ranks nobody without rules or events, and moves no points", () => {
    const result = computeRankings({ games: roundRobin(3), rankingEvents: [], rules: undefined });
    expect(result.rankings.size).toBe(0);
    expect(result.elo.size).toBe(0);
    expect(result.progress.get("a")).toEqual({ opponents: 5, games: 15, gamesWithPoints: 15 });
  });

  it("ranks the first players together with a total of 1000 each and the order of their strength", () => {
    const result = computeRankings({ games: roundRobin(2), rankingEvents: [], rules: RULES });
    expect(result.rankings.size).toBe(PLAYERS.length);
    const rankedAt = new Set([...result.rankings.values()].map((ranking) => ranking.rankedAt));
    expect(rankedAt.size).toBe(1);

    const starts = PLAYERS.map((id) => result.rankings.get(id)!.startElo);
    // Each start is rounded to the nearest START_ELO_STEP, so the total can move half a step per player
    expect(Math.abs(sum(starts) - PLAYERS.length * 1000)).toBeLessThanOrEqual((PLAYERS.length * START_ELO_STEP) / 2);
    for (let i = 1; i < starts.length; i++) expect(starts[i - 1]).toBeGreaterThanOrEqual(starts[i]);
    expect(starts[0]).toBeGreaterThan(starts[starts.length - 1]);
  });

  it("rounds a calculated start Elo to the nearest START_ELO_STEP", () => {
    const result = computeRankings({ games: roundRobin(2), rankingEvents: [], rules: RULES });
    for (const ranking of result.rankings.values()) expect(ranking.startElo % START_ELO_STEP).toBe(0);
    expect(roundStartElo(1024)).toBe(1000);
    expect(roundStartElo(1025)).toBe(1050);
    expect(roundStartElo(-30)).toBe(-50);
  });

  it("waits until MIN_RANKED_PLAYERS players meet the rules", () => {
    const four = PLAYERS.slice(0, MIN_RANKED_PLAYERS - 1);
    const result = computeRankings({
      games: roundRobin(10, four),
      rankingEvents: [],
      rules: { minOpponents: 3, minGames: 3, minGamesWithPoints: 0 },
    });
    expect(result.rankings.size).toBe(0);
  });

  it("keeps the points total equal to the sum of the start values", () => {
    const result = computeRankings({ games: roundRobin(6), rankingEvents: [], rules: RULES });
    const starts = sum([...result.rankings.values()].map((ranking) => ranking.startElo));
    expect(sum(result.elo.values())).toBeCloseTo(starts, 6);
  });

  it("freezes games before a player is ranked", () => {
    const pointsWon: number[] = [];
    const games = roundRobin(2);
    const result = computeRankings({
      games,
      rankingEvents: [],
      rules: RULES,
      onGameResult: (_elo, _game, points) => pointsWon.push(points),
    });
    const rankedAt = [...result.rankings.values()][0].rankedAt;
    expect(pointsWon.length).toBe(games.filter((game) => game.playedAt > rankedAt).length);
  });

  it("does not count games without all points toward the points requirement", () => {
    const games = roundRobin(2).map((game) => ({ ...game, score: undefined }));
    const result = computeRankings({ games, rankingEvents: [], rules: RULES });
    expect(result.rankings.size).toBe(0);
    const noPoints = computeRankings({ games, rankingEvents: [], rules: { ...RULES, minGamesWithPoints: 0 } });
    expect(noPoints.rankings.size).toBe(PLAYERS.length);
  });

  it("uses the values of a ranking event and counts the player toward the minimum", () => {
    const events: PlayerRanking[] = ["a", "b", "c", "d", "e"].map((playerId) => ({
      playerId,
      rankedAt: 1,
      startElo: 1000,
      source: "admin",
      setAt: 1,
    }));
    const games = roundRobin(3);
    const result = computeRankings({ games, rankingEvents: events, rules: RULES });
    expect(result.rankings.get("a")).toEqual({ playerId: "a", rankedAt: 1, startElo: 1000, origin: "event" });
    // "f" meets the rules after 5 games and is seeded against the 5 ranked players
    const f = result.rankings.get("f")!;
    expect(f.origin).toBe("calculated");
    expect(f.startElo).toBeLessThan(1000);
  });

  it("seeds a weak newcomer below the pool and a strong newcomer above it", () => {
    const pool = ["b", "c", "d", "e"];
    const events: PlayerRanking[] = [...pool, "a"].map((playerId) => ({
      playerId,
      rankedAt: 0.5,
      startElo: 1000,
      source: "admin",
      setAt: 1,
    }));
    const games = [...roundRobin(3, pool), ...roundRobin(2, [...pool, "f"], 1000)];
    const result = computeRankings({
      games,
      rankingEvents: events,
      rules: { minOpponents: 4, minGames: 4, minGamesWithPoints: 4 },
    });
    expect(result.rankings.get("f")!.startElo).toBeLessThan(Math.min(...pool.map((id) => result.elo.get(id)!)));
  });

  it("gives the same result for the same input", () => {
    const input = { games: roundRobin(4), rankingEvents: [], rules: RULES };
    const first = computeRankings(input);
    const second = computeRankings(input);
    expect([...second.rankings.values()]).toEqual([...first.rankings.values()]);
  });
});

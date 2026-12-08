import { BEFORE_ALL_GAMES, rankAtGameCount, rankFromStart } from "../test-utils/ranking-test-utils";
import { TennisTable } from "../tennis-table";
import { EventType, EventTypeEnum } from "../event-store/event-types";

const T0 = 1_000_000;

type Rank = (events: EventType[]) => EventType[];

/** Ranks every player before all games, but not the given players */
const rankAllExcept =
  (unranked: string[]): Rank =>
  (events) =>
    rankFromStart(events).filter(
      (event) => event.type !== EventTypeEnum.PLAYER_RANKED || !unranked.includes(event.stream),
    );

/** Ranks the given players before all games, with the given start Elo */
const rankWithStartElo =
  (startElos: Record<string, number>): Rank =>
  (events) => [
    ...events,
    ...Object.entries(startElos).map(
      ([playerId, startElo], index): EventType => ({
        type: EventTypeEnum.PLAYER_RANKED,
        time: T0 * 2 + index,
        stream: playerId,
        data: { rankedAt: BEFORE_ALL_GAMES, startElo, source: "admin" },
      }),
    ),
  ];

function buildTennisTable(
  games: [winner: string, loser: string][],
  { retired = [], rank = rankAllExcept(["D"]) }: { retired?: string[]; rank?: Rank } = {},
): TennisTable {
  const players = Array.from(new Set(games.flat()));
  const events: EventType[] = players.map((p, i) => ({
    time: 1000 + i,
    stream: p,
    type: EventTypeEnum.PLAYER_CREATED,
    data: { name: p },
  }));
  games.forEach(([winner, loser], i) => {
    events.push({
      time: T0 + i,
      stream: `game-${i}`,
      type: EventTypeEnum.GAME_CREATED,
      data: { playedAt: T0 + i, winner, loser },
    });
  });
  retired.forEach((p, i) => {
    events.push({ time: T0 + games.length + i, stream: p, type: EventTypeEnum.PLAYER_DEACTIVATED, data: null });
  });
  return new TennisTable({ events: rank(events), referenceTime: T0 + games.length + retired.length });
}

const repeat = (game: [string, string], times: number): [string, string][] => Array.from({ length: times }, () => game);

// A, B and C are ranked. D is unranked, so the games with D move no points.
const games: [string, string][] = [
  ...repeat(["A", "B"], 4),
  ...repeat(["B", "A"], 2),
  ...repeat(["B", "C"], 4),
  ...repeat(["C", "B"], 2),
  ...repeat(["A", "C"], 3),
  ...repeat(["C", "A"], 3),
  ...repeat(["A", "D"], 3),
];

const sum = (scores: { score: number }[]) => scores.reduce((acc, cur) => acc + cur.score, 0);

describe("Simulations.expectedLeaderBoard", () => {
  it("keeps the points pool of the ranked players", () => {
    const tennisTable = buildTennisTable(games);
    const { current, expected } = tennisTable.simulations.expectedLeaderBoard();

    expect(current.map((p) => p.id).sort()).toEqual(["A", "B", "C"]);
    expect(sum(current)).toBeCloseTo(3 * 1000, 6);
    expect(sum(expected)).toBeCloseTo(sum(current), 6);
  });

  it("adds the score of the included unranked player to the pool", () => {
    const tennisTable = buildTennisTable(games);
    const { current, expected } = tennisTable.simulations.expectedLeaderBoard("D");
    const unrankedScore = tennisTable.leaderboard.getCachedLeaderboardMap().get("D")!.elo;

    expect(expected.map((p) => p.id).sort()).toEqual(["A", "B", "C", "D"]);
    expect(sum(expected)).toBeCloseTo(sum(current) + unrankedScore, 6);
  });

  it("leaves a retired player out, and adds the score of an included retired player to the pool", () => {
    const tennisTable = buildTennisTable(games, { retired: ["C"] });
    const retiredScore = tennisTable.leaderboard.getCachedLeaderboardMap().get("C")!.elo;

    const withoutRetired = tennisTable.simulations.expectedLeaderBoard();
    expect(withoutRetired.expected.map((p) => p.id).sort()).toEqual(["A", "B"]);

    const { current, expected } = tennisTable.simulations.expectedLeaderBoard("C");
    expect(expected.map((p) => p.id).sort()).toEqual(["A", "B", "C"]);
    expect(sum(expected)).toBeCloseTo(sum(current) + retiredScore, 6);
  });

  it("gives the same result each time", () => {
    const tennisTable = buildTennisTable(games);

    expect(tennisTable.simulations.expectedLeaderBoard()).toEqual(tennisTable.simulations.expectedLeaderBoard());
  });

  it("does not favour the players who played first", () => {
    // Each pair has a 5-5 record, so each player has the same expected score.
    const evenGames: [string, string][] = [];
    for (let i = 0; i < 5; i++) evenGames.push(["A", "B"], ["B", "A"], ["B", "C"], ["C", "B"], ["C", "A"], ["A", "C"]);
    const { current, expected } = buildTennisTable(evenGames).simulations.expectedLeaderBoard();

    expect(expected).toHaveLength(3);
    for (const player of expected) expect(player.score).toBeCloseTo(sum(current) / 3, 3);
  });
});

describe("Simulations.expectedPlayerEloOverTime", () => {
  // A and B share a 5-5 record, then A beats the unranked D 4 times.
  const alternating: [string, string][] = Array.from({ length: 10 }, (_, i) => (i % 2 === 0 ? ["A", "B"] : ["B", "A"]));
  const overTimeGames: [string, string][] = [...alternating, ...repeat(["A", "D"], 4)];

  const expectedOverTime = (tennisTable: TennisTable, playerId: string) => {
    const elements: { elo: number; time: number }[] = [];
    tennisTable.simulations.expectedPlayerEloOverTime(playerId, (message) => elements.push(...message.elements));
    return elements;
  };

  it("gives no expected score at a time when the player is not in the calculation", () => {
    const tennisTable = buildTennisTable(overTimeGames, { rank: (events) => rankAtGameCount(events, 5) });
    const elements = expectedOverTime(tennisTable, "A");

    // A and B are ranked at their game 5, the game at T0 + 4.
    expect(elements.length).toBeGreaterThan(0);
    expect(elements.every((element) => element.time >= T0 + 4)).toBe(true);
  });

  it("uses the points pool at that time", () => {
    // A starts with 1100 Elo and B with 1000 Elo. D is unranked
    const tennisTable = buildTennisTable(overTimeGames, { rank: rankWithStartElo({ A: 1100, B: 1000 }) });
    const leaderboardMap = tennisTable.leaderboard.getCachedLeaderboardMap();
    const pool = leaderboardMap.get("A")!.elo + leaderboardMap.get("B")!.elo;
    const latestOf = (playerId: string) =>
      expectedOverTime(tennisTable, playerId).find((element) => element.time === T0 + overTimeGames.length - 1)!;

    // The expected scores of A and B share the pool of A and B. A beat D, so A gets the larger part.
    expect(pool).toBeCloseTo(1100 + 1000, 6);
    expect(latestOf("A").elo + latestOf("B").elo).toBeCloseTo(pool, 3);
    expect(latestOf("A").elo).toBeGreaterThan(pool / 2);
  });

  const lastGameTimeOf = (tennisTable: TennisTable, playerId: string) =>
    tennisTable.games.filter((g) => g.winner === playerId || g.loser === playerId).at(-1)!.playedAt;

  it("ends an active player's line at the latest game", () => {
    const tennisTable = buildTennisTable(games);
    const points = expectedOverTime(tennisTable, "C").sort((a, b) => a.time - b.time);

    expect(points.at(-1)!.time).toBe(tennisTable.games.at(-1)!.playedAt);
  });

  it("ends a retired player's line at the moment of retirement, after a point at the last game", () => {
    const tennisTable = buildTennisTable(games, { retired: ["C"] });
    const retiredAt = tennisTable.eventStore.playersProjector.getPlayer("C")!.retiredAt!;
    const points = expectedOverTime(tennisTable, "C").sort((a, b) => a.time - b.time);

    expect(retiredAt).toBe(T0 + games.length);
    expect(points.at(-1)!.time).toBe(retiredAt);
    expect(points.at(-2)!.time).toBe(lastGameTimeOf(tennisTable, "C"));
  });
});

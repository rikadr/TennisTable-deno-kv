import { EventType, EventTypeEnum } from "../../event-store/event-types";
import { compareRankOrder, RankOrderStats } from "../../ranking/rank-order";
import { TennisTable } from "../../tennis-table";

const stats = (values: Partial<RankOrderStats>): RankOrderStats => ({
  elo: 1000,
  wins: 0,
  games: 0,
  firstGameAt: undefined,
  createdAt: 0,
  ...values,
});

describe("compareRankOrder", () => {
  it("puts the higher Elo first, before all other rules", () => {
    expect(compareRankOrder(stats({ elo: 1001 }), stats({ elo: 1000, wins: 9, games: 9 }))).toBeLessThan(0);
  });

  it("orders players with the same Elo by wins, then games, then first game, then registration", () => {
    expect(compareRankOrder(stats({ wins: 3, games: 3 }), stats({ wins: 2, games: 9 }))).toBeLessThan(0);
    expect(compareRankOrder(stats({ wins: 2, games: 5 }), stats({ wins: 2, games: 4 }))).toBeLessThan(0);
    expect(
      compareRankOrder(stats({ games: 4, firstGameAt: 10, createdAt: 9 }), stats({ games: 4, firstGameAt: 20 })),
    ).toBeLessThan(0);
    expect(compareRankOrder(stats({ createdAt: 1 }), stats({ createdAt: 2 }))).toBeLessThan(0);
  });

  it("puts a player with no games after a player with games", () => {
    expect(compareRankOrder(stats({ firstGameAt: 50 }), stats({ firstGameAt: undefined, createdAt: -1 }))).toBeLessThan(
      0,
    );
  });

  it("gives 0 for players that are equal on all rules", () => {
    expect(compareRankOrder(stats({}), stats({}))).toBe(0);
  });
});

describe("Ranking order with the same start Elo", () => {
  const created = (id: string, time: number): EventType => ({
    time,
    stream: id,
    type: EventTypeEnum.PLAYER_CREATED,
    data: { name: id.toUpperCase() },
  });
  const game = (time: number, winner: string, loser: string): EventType => ({
    time,
    stream: `game-${time}`,
    type: EventTypeEnum.GAME_CREATED,
    data: { playedAt: time, winner, loser },
  });
  const ranked = (id: string, time: number): EventType => ({
    time,
    stream: id,
    type: EventTypeEnum.PLAYER_RANKED,
    data: { rankedAt: 200, startElo: 1000, source: "admin" },
  });

  // All games are before the ranking at 200, so they move no points, and all 6 players start at 1000.
  // Wins: A 3, B 2, C 1, D 1, E 0, F 0. Games: C 3, D 2. E and F have 1 game each, E plays first.
  // G is registered before H and neither has a game.
  const events = (): EventType[] => [
    created("h", 2),
    created("a", 3),
    created("b", 4),
    created("c", 5),
    created("d", 6),
    created("e", 7),
    created("f", 8),
    created("g", 1),
    game(100, "a", "e"),
    game(101, "a", "c"),
    game(102, "a", "b"),
    game(103, "b", "c"),
    game(104, "b", "d"),
    game(105, "c", "f"),
    game(106, "d", "a"),
    ...["a", "b", "c", "d", "e", "f", "g", "h"].map((id, index) => ranked(id, 300 + index)),
  ];

  it("orders the leaderboard by the tiebreak rules and gives each player one place", () => {
    const tt = new TennisTable({ events: events() });
    const board = tt.leaderboard.getLeaderboard().rankedPlayers;

    expect(board.map((player) => player.id)).toEqual(["a", "b", "c", "d", "e", "f", "g", "h"]);
    expect(board.map((player) => player.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const player of board) expect(tt.leaderboard.getPlayerSummary(player.id).rank).toBe(player.rank);
  });

  it("gives Touched the Throne to the first player only, and On the Podium to the first 3", () => {
    const tt = new TennisTable({ events: events() });
    tt.achievements.calculateAchievements();
    const holders = (type: string) =>
      ["a", "b", "c", "d", "e", "f", "g", "h"].filter((id) =>
        tt.achievements.getAchievements(id).some((achievement) => achievement.type === type),
      );

    expect(holders("touched-the-throne")).toEqual(["a"]);
    expect(holders("on-the-podium")).toEqual(["a", "b", "c"]);
  });
});

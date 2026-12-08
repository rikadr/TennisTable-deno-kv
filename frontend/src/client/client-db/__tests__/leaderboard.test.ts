import { rankAtGameCount, rankFromStart } from "../test-utils/ranking-test-utils";
import { TennisTable } from "../tennis-table";
import { EventType, EventTypeEnum } from "../event-store/event-types";

function playerEvent(stream: string, name: string, time: number): EventType {
  return { time, stream, type: EventTypeEnum.PLAYER_CREATED, data: { name } };
}

let gameTime = 10_000;
function gameEvent(winner: string, loser: string): EventType {
  gameTime += 1;
  return {
    time: gameTime,
    stream: `game-${gameTime}`,
    type: EventTypeEnum.GAME_CREATED,
    data: { playedAt: gameTime, winner, loser },
  };
}

beforeEach(() => {
  gameTime = 10_000;
});

function baseEvents(): EventType[] {
  return [
    playerEvent("player-1", "Alice", 1000),
    playerEvent("player-2", "Bob", 1100),
    playerEvent("player-3", "Carol", 1200),
    // Alice vs Bob: Alice wins 4 in a row, then Bob wins the fifth
    gameEvent("player-1", "player-2"),
    gameEvent("player-1", "player-2"),
    gameEvent("player-1", "player-2"),
    gameEvent("player-1", "player-2"),
    gameEvent("player-2", "player-1"),
    // Alice beats Carol twice
    gameEvent("player-1", "player-3"),
    gameEvent("player-1", "player-3"),
  ];
  // Totals: Alice 7 games, Bob 5 games, Carol 2 games
}

/** Ranks only the given players before all games. The other players stay unranked */
function rankOnlyFromStart(events: EventType[], playerIds: string[]): EventType[] {
  return rankFromStart(events).filter(
    (event) => event.type !== EventTypeEnum.PLAYER_RANKED || playerIds.includes(event.stream),
  );
}

describe("Leaderboard ranked vs unranked", () => {
  it("ranks the players with a PLAYER_RANKED event and leaves the rest unranked", () => {
    const tt = new TennisTable({ events: rankAtGameCount(baseEvents(), 5) });
    const board = tt.leaderboard.getLeaderboard();

    expect(board.rankedPlayers.map((p) => p.id).sort()).toEqual(["player-1", "player-2"]);
    expect(board.unrankedPlayers.map((p) => p.id)).toEqual(["player-3"]);
  });

  it("ranks nobody without PLAYER_RANKED events, and no game moves points", () => {
    const tt = new TennisTable({ events: baseEvents() });
    const board = tt.leaderboard.getLeaderboard();

    expect(board.rankedPlayers).toHaveLength(0);
    expect(board.unrankedPlayers.map((p) => p.id)).toEqual(["player-1", "player-2", "player-3"]);
    expect(tt.leaderboard.getPlayerSummary("player-1").games.every((game) => game.pointsDiff === 0)).toBe(true);
  });

  it("moves no points in the game at the ranking time or with an unranked player", () => {
    // Alice and Bob are both ranked at game 5. The games after it are against Carol, who is unranked
    const tt = new TennisTable({ events: rankAtGameCount(baseEvents(), 5) });
    const bob = tt.leaderboard.getLeaderboard().rankedPlayers.find((p) => p.id === "player-2");

    expect(bob).toBeDefined();
    expect(bob!.games).toHaveLength(5);
    expect(bob!.elo).toBe(1000);
    expect(tt.leaderboard.getPlayerSummary("player-1").elo).toBe(1000);
  });

  it("excludes unranked players with no games entirely", () => {
    const events = [...baseEvents(), playerEvent("player-4", "Dave", 1300)];
    const tt = new TennisTable({ events: rankAtGameCount(events, 5) });
    const board = tt.leaderboard.getLeaderboard();

    expect(board.rankedPlayers.find((p) => p.id === "player-4")).toBeUndefined();
    expect(board.unrankedPlayers.find((p) => p.id === "player-4")).toBeUndefined();
  });

  it("shows a ranked player with no games with the start Elo", () => {
    const events = [...baseEvents(), playerEvent("player-4", "Dave", 1300)];
    const tt = new TennisTable({ events: rankFromStart(events) });
    const dave = tt.leaderboard.getLeaderboard().rankedPlayers.find((p) => p.id === "player-4");

    expect(dave?.elo).toBe(1000);
    expect(dave?.games).toHaveLength(0);
  });
});

describe("Leaderboard ordering", () => {
  it("orders ranked players by elo descending and assigns sequential ranks", () => {
    const tt = new TennisTable({ events: rankOnlyFromStart(baseEvents(), ["player-1", "player-2"]) });
    const board = tt.leaderboard.getLeaderboard();

    expect(board.rankedPlayers[0].id).toBe("player-1"); // Alice won most games
    expect(board.rankedPlayers[1].id).toBe("player-2");
    expect(board.rankedPlayers[0].elo).toBeGreaterThan(board.rankedPlayers[1].elo);
    expect(board.rankedPlayers.map((p) => p.rank)).toEqual([1, 2]);
  });

  it("orders unranked players by games played descending", () => {
    const events = [
      ...baseEvents(),
      playerEvent("player-4", "Dave", 1300),
      // Dave beats Carol once. Carol has 3 games and Dave has 1 game, so Carol is first
      gameEvent("player-4", "player-3"),
    ];
    const tt = new TennisTable({ events: rankOnlyFromStart(events, ["player-1", "player-2"]) });
    const board = tt.leaderboard.getLeaderboard();

    expect(board.unrankedPlayers.map((p) => p.id)).toEqual(["player-3", "player-4"]);
  });

  it("conserves the total elo across all players with games", () => {
    const tt = new TennisTable({ events: rankFromStart(baseEvents()) });
    const total = ["player-1", "player-2", "player-3"]
      .map((id) => tt.leaderboard.getPlayerSummary(id).elo)
      .reduce((sum, elo) => sum + elo, 0);

    expect(total).toBeCloseTo(3000, 8);
  });

  it("hides deactivated players from both lists", () => {
    const events: EventType[] = [
      ...baseEvents(),
      { time: 50_000, stream: "player-2", type: EventTypeEnum.PLAYER_DEACTIVATED, data: null },
    ];
    const tt = new TennisTable({ events: rankFromStart(events) });
    const board = tt.leaderboard.getLeaderboard();

    expect(board.rankedPlayers.find((p) => p.id === "player-2")).toBeUndefined();
    expect(board.unrankedPlayers.find((p) => p.id === "player-2")).toBeUndefined();
    // Alice keeps rank 1 and her elo history against Bob still counts
    expect(board.rankedPlayers[0].id).toBe("player-1");
    expect(board.rankedPlayers[0].rank).toBe(1);
  });
});

describe("Leaderboard.getPlayerSummary", () => {
  it("summarises a ranked player with wins, losses, rank and streaks", () => {
    const tt = new TennisTable({ events: rankFromStart(baseEvents()) });
    const alice = tt.leaderboard.getPlayerSummary("player-1");

    expect(alice.name).toBe("Alice");
    expect(alice.wins).toBe(6);
    expect(alice.loss).toBe(1);
    expect(alice.games).toHaveLength(7);
    expect(alice.elo).toBeGreaterThan(1000);
    expect(alice.isRanked).toBe(true);
    expect(alice.rank).toBe(1);
    // Sequence: W W W W L W W
    expect(alice.streaks).toEqual({ longestWin: 4, longestLose: 1, currentWin: 2, currentLose: 0 });
  });

  it("summarises an unranked player without a rank", () => {
    const tt = new TennisTable({ events: rankOnlyFromStart(baseEvents(), ["player-1", "player-2"]) });
    const carol = tt.leaderboard.getPlayerSummary("player-3");

    expect(carol.isRanked).toBe(false);
    expect(carol.rank).toBeUndefined();
    expect(carol.wins).toBe(0);
    expect(carol.loss).toBe(2);
    // A game with an unranked player moves no points
    expect(carol.elo).toBe(1000);
  });

  it("computes the games distribution per opponent", () => {
    const tt = new TennisTable({ events: rankFromStart(baseEvents()) });
    const alice = tt.leaderboard.getPlayerSummary("player-1");

    expect(alice.gamesDistribution).toEqual([
      { oponentId: "player-2", games: 5 },
      { oponentId: "player-3", games: 2 },
    ]);
  });

  it("computes a zero-sum points distribution between two players", () => {
    const tt = new TennisTable({ events: rankFromStart(baseEvents()) });
    const alice = tt.leaderboard.getPlayerSummary("player-1");
    const bob = tt.leaderboard.getPlayerSummary("player-2");

    const alicePointsVsBob = alice.pointsDistrubution.find((p) => p.oponentId === "player-2")!.points;
    const bobPointsVsAlice = bob.pointsDistrubution.find((p) => p.oponentId === "player-1")!.points;
    expect(alicePointsVsBob).toBeCloseTo(-bobPointsVsAlice, 8);
    expect(alicePointsVsBob).toBeGreaterThan(0);
  });

  it("returns a default summary for a player with no games", () => {
    const events = [...baseEvents(), playerEvent("player-4", "Dave", 1300)];
    const tt = new TennisTable({ events: rankOnlyFromStart(events, ["player-1", "player-2"]) });
    const dave = tt.leaderboard.getPlayerSummary("player-4");

    expect(dave.elo).toBe(1000);
    expect(dave.wins).toBe(0);
    expect(dave.loss).toBe(0);
    expect(dave.games).toEqual([]);
    expect(dave.isRanked).toBe(false);
    expect(dave.name).toBe("Dave");
  });

  it("returns a default summary with an error name for an unknown id", () => {
    const tt = new TennisTable({ events: rankFromStart(baseEvents()) });
    const unknown = tt.leaderboard.getPlayerSummary("nope");

    expect(unknown.elo).toBe(1000);
    expect(unknown.games).toEqual([]);
    expect(unknown.isRanked).toBe(false);
    expect(unknown.name).toContain("⛔️");
  });

  it("ranks by counting only active ranked players with higher elo", () => {
    const events: EventType[] = [
      ...baseEvents(),
      // Deactivate Alice: Bob becomes the highest ranked active player
      { time: 50_000, stream: "player-1", type: EventTypeEnum.PLAYER_DEACTIVATED, data: null },
    ];
    // Carol is unranked, so she does not count
    const tt = new TennisTable({ events: rankOnlyFromStart(events, ["player-1", "player-2"]) });
    const bob = tt.leaderboard.getPlayerSummary("player-2");

    expect(bob.isRanked).toBe(true);
    expect(bob.rank).toBe(1);
  });
});

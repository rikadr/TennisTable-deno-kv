import { TennisTable } from "../tennis-table";
import { EventType, EventTypeEnum } from "../event-store/event-types";
import { DEFAULT_GAME_DURATION } from "../league-wrapped";

function playerEvent(stream: string, name: string): EventType {
  return { time: 1, stream, type: EventTypeEnum.PLAYER_CREATED, data: { name } };
}

let eventTime = 100;
function gameEvent(winner: string, loser: string, playedAt: Date): EventType {
  eventTime += 1;
  return {
    time: eventTime,
    stream: `game-${eventTime}`,
    type: EventTypeEnum.GAME_CREATED,
    data: { playedAt: playedAt.getTime(), winner, loser },
  };
}

function scoreEvent(gameStream: string, setPoints: { gameWinner: number; gameLoser: number }[]): EventType {
  eventTime += 1;
  const setsWon = {
    gameWinner: setPoints.filter((s) => s.gameWinner > s.gameLoser).length,
    gameLoser: setPoints.filter((s) => s.gameLoser > s.gameWinner).length,
  };
  return { time: eventTime, stream: gameStream, type: EventTypeEnum.GAME_SCORE, data: { setsWon, setPoints } };
}

const players = [
  playerEvent("a", "Alice"),
  playerEvent("b", "Bob"),
  playerEvent("c", "Carol"),
  playerEvent("d", "Dan"),
];

beforeEach(() => {
  eventTime = 100;
});

describe("League Wrapped", () => {
  it("counts the games, players and days of the year", () => {
    const events = [
      ...players,
      gameEvent("a", "b", new Date(2025, 5, 1, 12)),
      gameEvent("a", "b", new Date(2026, 0, 5, 12)),
      gameEvent("b", "c", new Date(2026, 0, 5, 13)),
      gameEvent("a", "c", new Date(2026, 2, 2, 9)),
      gameEvent("a", "d", new Date(2027, 0, 1, 12)),
    ];
    const wrapped = new TennisTable({ events }).wrapped.getLeagueWrapped(2026);

    expect(wrapped.games).toBe(3);
    expect(wrapped.previousYearGames).toBe(1);
    expect(wrapped.players).toBe(3);
    expect(wrapped.daysPlayed).toBe(2);
    expect(wrapped.busiestDay).toEqual({ date: new Date(2026, 0, 5).getTime(), games: 2 });
    expect(wrapped.gamesPerMonth[0]).toBe(2);
    expect(wrapped.gamesPerMonth[2]).toBe(1);
    expect(wrapped.gamesPerHour[12]).toBe(1);
    expect(wrapped.newPlayers.map((p) => p.playerId)).toEqual(["c"]);
  });

  it("ranks the players and the pairs", () => {
    const events = [
      ...players,
      gameEvent("a", "b", new Date(2026, 1, 1, 12)),
      gameEvent("a", "b", new Date(2026, 1, 2, 12)),
      gameEvent("b", "a", new Date(2026, 1, 3, 12)),
      gameEvent("a", "c", new Date(2026, 1, 4, 12)),
      gameEvent("c", "d", new Date(2026, 1, 5, 12)),
    ];
    const wrapped = new TennisTable({ events }).wrapped.getLeagueWrapped(2026);

    expect(wrapped.mostGames[0]).toEqual({ playerId: "a", value: 4 });
    expect(wrapped.mostWins[0]).toEqual({ playerId: "a", value: 3 });
    expect(wrapped.mostOpponents[0]).toEqual({ playerId: "a", value: 2 });
    expect(wrapped.topPairs[0]).toEqual({ players: ["a", "b"], games: 3, wins: [2, 1] });
    expect(wrapped.longestWinStreak).toEqual({ playerId: "a", games: 2 });
  });

  it("finds the rating climbers from the rating at the start of the year", () => {
    const events = [
      ...players,
      gameEvent("b", "a", new Date(2025, 5, 1, 12)),
      gameEvent("a", "b", new Date(2026, 5, 1, 12)),
      gameEvent("a", "b", new Date(2026, 5, 2, 12)),
    ];
    const tt = new TennisTable({ events });
    const wrapped = tt.wrapped.getLeagueWrapped(2026);
    const summary = tt.leaderboard.getPlayerSummary("a");

    expect(wrapped.ratingClimbers).toHaveLength(1);
    expect(wrapped.ratingClimbers[0].playerId).toBe("a");
    expect(wrapped.ratingClimbers[0].start).toBeCloseTo(summary.games[0].eloAfterGame);
    expect(wrapped.ratingClimbers[0].end).toBeCloseTo(summary.elo);
  });

  it("finds the biggest upset between experienced players", () => {
    const warmUp = Array.from({ length: 8 }, (_, i) => gameEvent("a", "b", new Date(2025, 5, 1 + i, 12)));
    const events = [...players, ...warmUp, gameEvent("b", "a", new Date(2026, 5, 1, 12))];
    const wrapped = new TennisTable({ events }).wrapped.getLeagueWrapped(2026);

    expect(wrapped.biggestUpset?.winner).toBe("b");
    expect(wrapped.biggestUpset?.loser).toBe("a");
    expect(wrapped.biggestUpset?.winChance).toBeLessThan(0.5);
    expect(wrapped.upsets).toBe(1);
  });

  it("adds up the sets, the points and the longest set", () => {
    const first = gameEvent("a", "b", new Date(2026, 5, 1, 12));
    const second = gameEvent("b", "a", new Date(2026, 5, 2, 12));
    const events = [
      ...players,
      first,
      scoreEvent(first.stream, [
        { gameWinner: 5, gameLoser: 11 },
        { gameWinner: 11, gameLoser: 9 },
        { gameWinner: 11, gameLoser: 3 },
      ]),
      second,
      scoreEvent(second.stream, [{ gameWinner: 14, gameLoser: 12 }]),
    ];
    const wrapped = new TennisTable({ events }).wrapped.getLeagueWrapped(2026);

    expect(wrapped.scored.games).toBe(2);
    expect(wrapped.scored.sets).toBe(4);
    expect(wrapped.scored.points).toBe(50 + 26);
    expect(wrapped.scored.comebacks).toBe(1);
    expect(wrapped.scored.longestSet).toMatchObject({ gameWinner: 14, gameLoser: 12, winner: "b", loser: "a" });
  });

  it("lists the new players with their year", () => {
    const events = [
      ...players,
      gameEvent("a", "b", new Date(2025, 5, 1, 12)),
      gameEvent("c", "a", new Date(2026, 3, 1, 12)),
      gameEvent("a", "c", new Date(2026, 3, 2, 12)),
      gameEvent("c", "b", new Date(2026, 3, 3, 12)),
    ];
    const wrapped = new TennisTable({ events }).wrapped.getLeagueWrapped(2026);

    expect(wrapped.newPlayers).toEqual([
      expect.objectContaining({ playerId: "c", firstPlayedAt: new Date(2026, 3, 1, 12).getTime(), games: 3, wins: 2 }),
    ]);
    expect(wrapped.newPlayers[0].rating).toBeGreaterThan(1_000);
  });

  it("lists the players retired in the year that are still inactive", () => {
    const deactivate = (stream: string, time: Date): EventType => ({
      time: time.getTime(),
      stream,
      type: EventTypeEnum.PLAYER_DEACTIVATED,
      data: null,
    });
    const reactivate = (stream: string, time: Date): EventType => ({
      time: time.getTime(),
      stream,
      type: EventTypeEnum.PLAYER_REACTIVATED,
      data: null,
    });
    const events = [
      ...players,
      gameEvent("a", "b", new Date(2024, 5, 1, 12)),
      gameEvent("a", "c", new Date(2025, 5, 1, 12)),
      gameEvent("b", "a", new Date(2026, 1, 1, 12)),
      deactivate("a", new Date(2026, 2, 1)),
      deactivate("b", new Date(2025, 2, 1)),
      deactivate("c", new Date(2026, 2, 1)),
      reactivate("c", new Date(2026, 3, 1)),
    ].sort((x, y) => x.time - y.time);
    const wrapped = new TennisTable({ events }).wrapped.getLeagueWrapped(2026);

    expect(wrapped.retiredPlayers).toEqual([
      expect.objectContaining({
        playerId: "a",
        retiredAt: new Date(2026, 2, 1).getTime(),
        firstPlayedAt: new Date(2024, 5, 1, 12).getTime(),
        lastPlayedAt: new Date(2026, 1, 1, 12).getTime(),
        games: 3,
        wins: 2,
      }),
    ]);
    expect(wrapped.retiredPlayers[0].peakRating).toBeGreaterThan(1_000);
  });

  it("estimates the sets and points of games without a score from the average", () => {
    const first = gameEvent("a", "b", new Date(2026, 5, 1, 12));
    const second = gameEvent("a", "b", new Date(2026, 5, 2, 12));
    const events = [
      ...players,
      first,
      scoreEvent(first.stream, [
        { gameWinner: 11, gameLoser: 5 },
        { gameWinner: 11, gameLoser: 7 },
      ]),
      second,
      gameEvent("b", "a", new Date(2026, 5, 3, 12)),
      gameEvent("b", "a", new Date(2026, 5, 4, 12)),
    ];
    const wrapped = new TennisTable({ events }).wrapped.getLeagueWrapped(2026);

    expect(wrapped.scored.points).toBe(34);
    expect(wrapped.scored.pointGames).toBe(1);
    expect(wrapped.scored.estimatedPoints).toBe(34 * 4);
    expect(wrapped.scored.estimatedSets).toBe(2 * 4);
  });

  it("measures the time of tracked games and estimates the other games from the time of each point", () => {
    const tracked = gameEvent("a", "b", new Date(2026, 5, 1, 12));
    const scored = gameEvent("a", "b", new Date(2026, 5, 2, 12));
    const unscored = gameEvent("b", "a", new Date(2026, 5, 3, 12));
    const setPoints = [
      { gameWinner: 11, gameLoser: 9 },
      { gameWinner: 11, gameLoser: 9 },
    ];
    // 40 points of 10 seconds each, and 20 seconds to the end
    const trackedScore = scoreEvent(tracked.stream, setPoints);
    if (trackedScore.type !== EventTypeEnum.GAME_SCORE) throw new Error("Not a score");
    trackedScore.data.pointSequences = ["W".repeat(11) + "L".repeat(9), "W".repeat(11) + "L".repeat(9)];
    trackedScore.data.tracking = {
      version: 1,
      source: "track-game",
      startedAt: 0,
      pointDeltas: [new Array(20).fill(100), new Array(20).fill(100)],
      endedAfter: 200,
      firstServers: "WW",
      corrections: 0,
    };
    const events = [
      ...players,
      tracked,
      trackedScore,
      scored,
      scoreEvent(scored.stream, [
        { gameWinner: 11, gameLoser: 0 },
        { gameWinner: 11, gameLoser: 0 },
      ]),
      unscored,
    ];
    const wrapped = new TennisTable({ events }).wrapped.getLeagueWrapped(2026);
    const trackedTime = 420_000;
    const perPoint = trackedTime / 40;

    expect(wrapped.tableTime.timedGames).toBe(1);
    expect(wrapped.tableTime.longestGame?.duration).toBe(trackedTime);
    expect(wrapped.tableTime.total).toBeCloseTo(trackedTime + 22 * perPoint + trackedTime);
  });

  it("uses a default time for each game when no game is tracked", () => {
    const events = [
      ...players,
      gameEvent("a", "b", new Date(2026, 5, 1, 12)),
      gameEvent("a", "b", new Date(2026, 5, 2, 12)),
    ];
    const wrapped = new TennisTable({ events }).wrapped.getLeagueWrapped(2026);

    expect(wrapped.tableTime.timedGames).toBe(0);
    expect(wrapped.tableTime.total).toBe(2 * DEFAULT_GAME_DURATION);
  });

  it("is empty for a year without games", () => {
    const wrapped = new TennisTable({ events: players }).wrapped.getLeagueWrapped(2026);

    expect(wrapped.games).toBe(0);
    expect(wrapped.mostGames).toEqual([]);
    expect(wrapped.endLeader).toBeUndefined();
  });
});

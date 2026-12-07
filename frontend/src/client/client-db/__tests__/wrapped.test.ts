import { TennisTable } from "../tennis-table";
import { EventType, EventTypeEnum } from "../event-store/event-types";
import { choosePersonality, maxIndex, PlayerWrapped, wrappedYearAt } from "../wrapped";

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

const players = [playerEvent("a", "Alice"), playerEvent("b", "Bob"), playerEvent("c", "Carol")];

beforeEach(() => {
  eventTime = 100;
});

describe("wrappedYearAt", () => {
  it("shows the current year in December", () => {
    expect(wrappedYearAt(new Date(2026, 11, 7).getTime())).toBe(2026);
  });

  it("shows the previous year before December", () => {
    expect(wrappedYearAt(new Date(2027, 0, 15).getTime())).toBe(2026);
    expect(wrappedYearAt(new Date(2026, 10, 30).getTime())).toBe(2025);
  });
});

describe("Wrapped", () => {
  it("counts only the games of the year", () => {
    const events = [
      ...players,
      gameEvent("a", "b", new Date(2025, 11, 31, 12)),
      gameEvent("a", "b", new Date(2026, 0, 1, 12)),
      gameEvent("b", "a", new Date(2026, 5, 3, 12)),
      gameEvent("a", "c", new Date(2027, 0, 1, 12)),
    ];
    const wrapped = new TennisTable({ events }).wrapped.getPlayerWrapped("a", 2026);

    expect(wrapped.games).toBe(2);
    expect(wrapped.wins).toBe(1);
    expect(wrapped.losses).toBe(1);
    expect(wrapped.winRate).toBe(0.5);
    expect(wrapped.daysPlayed).toBe(2);
    expect(wrapped.leagueGames).toBe(2);
    expect(wrapped.firstGame?.opponent).toBe("b");
  });

  it("starts the rating at the rating after the last game of the previous year", () => {
    const events = [
      ...players,
      gameEvent("a", "b", new Date(2025, 5, 1, 12)),
      gameEvent("a", "b", new Date(2026, 5, 1, 12)),
    ];
    const tt = new TennisTable({ events });
    const wrapped = tt.wrapped.getPlayerWrapped("a", 2026);
    const summary = tt.leaderboard.getPlayerSummary("a");

    expect(wrapped.rating.start).toBe(summary.games[0].eloAfterGame);
    expect(wrapped.rating.end).toBe(summary.elo);
    expect(wrapped.rating.history).toEqual([summary.games[0].eloAfterGame, summary.games[1].eloAfterGame]);
    expect(wrapped.rating.change).toBeGreaterThan(0);
  });

  it("finds the top opponents, the nemesis and the favorite opponent", () => {
    const day = (d: number) => new Date(2026, 2, d, 12);
    const events = [
      ...players,
      // Alice vs Bob: Bob wins 3 of 4
      gameEvent("b", "a", day(1)),
      gameEvent("b", "a", day(2)),
      gameEvent("b", "a", day(3)),
      gameEvent("a", "b", day(4)),
      // Alice vs Carol: Alice wins 3 of 3
      gameEvent("a", "c", day(5)),
      gameEvent("a", "c", day(6)),
      gameEvent("a", "c", day(7)),
    ];
    const wrapped = new TennisTable({ events }).wrapped.getPlayerWrapped("a", 2026);

    expect(wrapped.topOpponents.map((o) => o.playerId)).toEqual(["b", "c"]);
    expect(wrapped.nemesis).toEqual({ playerId: "b", games: 4, wins: 1, losses: 3 });
    expect(wrapped.favoriteVictim).toEqual({ playerId: "c", games: 3, wins: 3, losses: 0 });
    expect(wrapped.longestWinStreak).toBe(4);
    expect(wrapped.opponentsFaced).toBe(2);
  });

  it("finds the win with the lowest win chance as the biggest upset", () => {
    const day = (d: number) => new Date(2026, 2, d, 12);
    const events = [
      ...players,
      gameEvent("b", "c", day(1)),
      gameEvent("b", "c", day(2)),
      gameEvent("b", "c", day(3)),
      gameEvent("b", "a", day(4)),
      gameEvent("a", "b", day(5)),
    ];
    const wrapped = new TennisTable({ events }).wrapped.getPlayerWrapped("a", 2026);

    expect(wrapped.biggestUpset?.opponent).toBe("b");
    expect(wrapped.biggestUpset?.winChance).toBeLessThan(0.5);
    expect(wrapped.biggestUpset?.gameId).toBe("game-105");
  });

  it("counts sets, points and comebacks from the player's side", () => {
    const events: EventType[] = [...players, gameEvent("a", "b", new Date(2026, 3, 1, 12))];
    events.push(
      scoreEvent("game-101", [
        { gameWinner: 8, gameLoser: 11 },
        { gameWinner: 11, gameLoser: 5 },
        { gameWinner: 11, gameLoser: 9 },
      ]),
    );
    const tt = new TennisTable({ events });
    const alice = tt.wrapped.getPlayerWrapped("a", 2026);
    const bob = tt.wrapped.getPlayerWrapped("b", 2026);

    expect(alice.scored).toEqual({ games: 1, setsWon: 2, setsLost: 1, pointsWon: 30, pointsLost: 25, comebacks: 1 });
    expect(bob.scored).toEqual({ games: 1, setsWon: 1, setsLost: 2, pointsWon: 25, pointsLost: 30, comebacks: 0 });
  });

  it("ranks the player by games played in the year", () => {
    const day = (d: number) => new Date(2026, 2, d, 12);
    const events = [...players, gameEvent("a", "b", day(1)), gameEvent("a", "b", day(2)), gameEvent("a", "c", day(3))];
    const tt = new TennisTable({ events });

    expect(tt.wrapped.getPlayerWrapped("a", 2026).gamesRank).toBe(1);
    expect(tt.wrapped.getPlayerWrapped("a", 2026).playedMoreThan).toBe(1);
    expect(tt.wrapped.getPlayerWrapped("c", 2026).gamesRank).toBe(3);
    expect(tt.wrapped.getPlayerWrapped("c", 2026).playedMoreThan).toBe(0);
  });

  it("knows if a player has a Wrapped for a year", () => {
    const events = [...players, gameEvent("a", "b", new Date(2026, 2, 1, 12))];
    const tt = new TennisTable({ events });

    expect(tt.wrapped.hasWrapped("a", 2026)).toBe(true);
    expect(tt.wrapped.hasWrapped("c", 2026)).toBe(false);
    expect(tt.wrapped.hasWrapped("a", 2025)).toBe(false);
  });

  it("gives an empty Wrapped to a player without games in the year", () => {
    const wrapped = new TennisTable({ events: players }).wrapped.getPlayerWrapped("a", 2026);
    expect(wrapped.games).toBe(0);
    expect(wrapped.biggestUpset).toBeUndefined();
    expect(wrapped.personality.id).toBe("all-rounder");
  });
});

describe("choosePersonality", () => {
  const base: Omit<PlayerWrapped, "personality"> = new TennisTable({ events: players }).wrapped.getPlayerWrapped(
    "a",
    2026,
  );

  it("chooses The Machine for a high win rate", () => {
    expect(choosePersonality({ ...base, games: 30, wins: 25, winRate: 25 / 30 }).id).toBe("machine");
  });

  it("chooses The Giant Slayer before The Machine", () => {
    expect(choosePersonality({ ...base, games: 30, wins: 25, winRate: 25 / 30, upsetWins: 6 }).id).toBe("giant-slayer");
  });

  it("chooses The Early Bird for morning games", () => {
    const gamesPerHour = new Array(24).fill(0);
    gamesPerHour[9] = 10;
    expect(choosePersonality({ ...base, games: 10, wins: 5, winRate: 0.5, gamesPerHour }).id).toBe("early-bird");
  });
});

describe("maxIndex", () => {
  it("returns the first index of the highest value", () => {
    expect(maxIndex([1, 3, 2, 3])).toBe(1);
  });
});

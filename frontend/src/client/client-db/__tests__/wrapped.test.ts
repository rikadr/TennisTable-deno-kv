import { rankAtGameCount, rankFromStart } from "../test-utils/ranking-test-utils";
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
    const wrapped = new TennisTable({ events: rankFromStart(events) }).wrapped.getPlayerWrapped("a", 2026);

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
    const tt = new TennisTable({ events: rankFromStart(events) });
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
    const wrapped = new TennisTable({ events: rankFromStart(events) }).wrapped.getPlayerWrapped("a", 2026);

    expect(wrapped.topOpponents.map((o) => o.playerId)).toEqual(["b", "c"]);
    expect(wrapped.nemesis).toEqual({ playerId: "b", games: 4, wins: 1, losses: 3 });
    expect(wrapped.favoriteVictim).toEqual({ playerId: "c", games: 3, wins: 3, losses: 0 });
    expect(wrapped.longestWinStreak).toBe(4);
    expect(wrapped.opponentsFaced).toBe(2);
  });

  it("finds the win with the lowest predicted win chance as the biggest upset", () => {
    const day = (d: number) => new Date(2026, 2, d, 12);
    const events = [...players, gameEvent("a", "b", day(1)), gameEvent("a", "c", day(2)), gameEvent("a", "b", day(3))];
    const winChances = new Map([
      [day(1).getTime(), 0.3],
      [day(2).getTime(), 0.2],
      [day(3).getTime(), 0.6],
    ]);
    const wrapped = new TennisTable({ events: rankFromStart(events) }).wrapped.getPlayerWrapped("a", 2026, {
      winChances,
      hallOfFame: undefined,
    });

    expect(wrapped.biggestUpset?.opponent).toBe("c");
    expect(wrapped.biggestUpset?.winChance).toBe(0.2);
    expect(wrapped.biggestUpset?.playedAt).toBe(day(2).getTime());
    expect(wrapped.upsetWins).toBe(2);
  });

  it("shows no upset when every win had a win chance of 50% or more", () => {
    const events = [...players, gameEvent("a", "b", new Date(2026, 2, 1, 12))];
    const winChances = new Map([[new Date(2026, 2, 1, 12).getTime(), 0.7]]);
    const wrapped = new TennisTable({ events: rankFromStart(events) }).wrapped.getPlayerWrapped("a", 2026, {
      winChances,
      hallOfFame: undefined,
    });

    expect(wrapped.biggestUpset).toBeUndefined();
    expect(wrapped.upsetWins).toBe(0);
  });

  describe("computeWinChances", () => {
    const players4 = [...players, playerEvent("d", "Dave")];
    const at = (month: number, d: number) => new Date(2026, month, d, 12);

    // A league at the end of 2025 where Bob is strong, Alice is average and Carol is weak. The results are
    // mixed, because one-sided results give the prediction model little confidence
    function leagueEvents(): EventType[] {
      const events = [...players4];
      for (let d = 1; d <= 28; d++) {
        events.push(gameEvent(d % 4 === 0 ? "a" : "b", d % 4 === 0 ? "b" : "a", new Date(2025, 9, d, 12)));
        events.push(gameEvent(d % 7 === 0 ? "c" : "b", d % 7 === 0 ? "b" : "c", new Date(2025, 10, d, 12)));
        events.push(gameEvent(d % 4 === 0 ? "c" : "a", d % 4 === 0 ? "a" : "c", new Date(2025, 11, d, 12)));
      }
      return events;
    }

    it("predicts a low win chance for a win against a stronger player", () => {
      const events = [...leagueEvents(), gameEvent("a", "b", at(2, 1))];
      const tt = new TennisTable({ events: rankFromStart(events) });
      const winChances = tt.wrapped.computeWinChances("a", 2026);

      expect(winChances.get(at(2, 1).getTime())).toBeLessThan(0.35);
    });

    it("uses only the games before the game", () => {
      const events = [...leagueEvents(), gameEvent("a", "b", at(2, 1))];
      const winChanceAlone = new TennisTable({ events: rankFromStart(events) }).wrapped
        .computeWinChances("a", 2026)
        .get(at(2, 1).getTime());
      for (let d = 2; d <= 20; d++) events.push(gameEvent("a", "b", at(2, d)));
      const winChanceWithLater = new TennisTable({ events: rankFromStart(events) }).wrapped
        .computeWinChances("a", 2026)
        .get(at(2, 1).getTime());

      expect(winChanceAlone).toBeDefined();
      expect(winChanceWithLater).toBeCloseTo(winChanceAlone!, 4);
    });

    it("leaves out a win when the opponent has fewer than 5 games before it", () => {
      const events = leagueEvents();
      // Dave loses 3 games to Carol and wins 3 against Alice. His 5th and 6th games are the wins against Alice
      for (let d = 1; d <= 3; d++) events.push(gameEvent("c", "d", at(1, d)));
      for (let d = 4; d <= 6; d++) events.push(gameEvent("d", "a", at(1, d)));
      events.push(gameEvent("a", "d", at(1, 10)));
      const winChances = new TennisTable({ events: rankFromStart(events) }).wrapped.computeWinChances("a", 2026);

      // Dave has 6 games before the win of Alice
      expect(winChances.has(at(1, 10).getTime())).toBe(true);

      const fewer = [...leagueEvents(), gameEvent("c", "d", at(1, 1)), gameEvent("d", "a", at(1, 4))];
      fewer.push(gameEvent("a", "d", at(1, 10)));
      expect(new TennisTable({ events: rankFromStart(fewer) }).wrapped.computeWinChances("a", 2026).size).toBe(0);
    });

    it("leaves out a win when the prediction has a confidence below 10%", () => {
      // Alice and Bob each have 5 games, but against Carol and Dave only. No games join them to each other
      const events = [...players4];
      for (let d = 1; d <= 5; d++) {
        events.push(gameEvent("a", "c", at(0, d)));
        events.push(gameEvent("b", "d", at(0, d + 10)));
      }
      events.push(gameEvent("a", "b", at(1, 1)));
      const tt = new TennisTable({ events: rankFromStart(events) });
      const before = new TennisTable({ events: rankFromStart(events.slice(0, -1)) });
      const fraction = before.predictions.getPredictedFraction("a", "b");

      expect(fraction === undefined || fraction.confidence < 0.1).toBe(true);
      expect(tt.wrapped.computeWinChances("a", 2026).size).toBe(0);
    });
  });

  it("finds the loss with the highest predicted win chance as the most painful loss", () => {
    const day = (d: number) => new Date(2026, 2, d, 12);
    const events = [...players, gameEvent("b", "a", day(1)), gameEvent("c", "a", day(2)), gameEvent("b", "a", day(3))];
    const winChances = new Map([
      [day(1).getTime(), 0.6],
      [day(2).getTime(), 0.8],
      [day(3).getTime(), 0.4],
    ]);
    const wrapped = new TennisTable({ events: rankFromStart(events) }).wrapped.getPlayerWrapped("a", 2026, {
      winChances,
      hallOfFame: undefined,
    });

    expect(wrapped.painfulLoss?.opponent).toBe("c");
    expect(wrapped.painfulLoss?.winChance).toBe(0.8);
    expect(wrapped.painfulLoss?.points).toBeLessThan(0);
    expect(wrapped.biggestUpset).toBeUndefined();
  });

  it("finds the opponents the player played for the first time in the year", () => {
    const events = [
      ...players,
      gameEvent("a", "b", new Date(2025, 5, 1, 12)),
      gameEvent("a", "b", new Date(2026, 5, 1, 12)),
      gameEvent("c", "a", new Date(2026, 6, 1, 12)),
    ];
    const wrapped = new TennisTable({ events: rankFromStart(events) }).wrapped.getPlayerWrapped("a", 2026);

    expect(wrapped.newOpponents).toEqual([{ playerId: "c", firstPlayedAt: new Date(2026, 6, 1, 12).getTime() }]);
  });

  describe("rank", () => {
    // Each player is ranked at the player's game 5
    it("finds when the player became ranked, and the rank at the end of each day", () => {
      const day = (d: number) => new Date(2026, 2, d, 12);
      const events = [...players];
      for (let d = 1; d <= 5; d++) events.push(gameEvent("b", "c", new Date(2025, 2, d, 12)));
      for (let d = 1; d <= 6; d++) events.push(gameEvent("a", "b", day(d)));
      const rank = new TennisTable({ events: rankAtGameCount(events, 5) }).wrapped.getPlayerWrapped("a", 2026).rank;

      expect(rank.start).toBeUndefined();
      expect(rank.becameRankedAt).toBe(day(5).getTime());
      // On day 5 all 3 players have 1000 Elo and 5 wins. B has more games, so B is ahead of A
      expect(rank.history.map((point) => point.rank)).toEqual([undefined, undefined, undefined, undefined, 2, 1]);
      expect(rank.end).toBe(1);
      expect(rank.best).toEqual({ rank: 1, at: new Date(2026, 2, 6).getTime() });
      expect(rank.rankedPlayers).toBe(3);
    });

    it("takes the rank on 1 January from the games before the year", () => {
      const events = [...players];
      // The games 6 to 10 move points, so Bob is above Alice on 1 January
      for (let d = 1; d <= 10; d++) events.push(gameEvent("b", "a", new Date(2025, 2, d, 12)));
      events.push(gameEvent("a", "b", new Date(2026, 2, 1, 12)));
      const rank = new TennisTable({ events: rankAtGameCount(events, 5) }).wrapped.getPlayerWrapped("a", 2026).rank;

      expect(rank.start).toBe(2);
      expect(rank.becameRankedAt).toBeUndefined();
      expect(rank.history).toEqual([{ time: new Date(2026, 2, 1).getTime(), rank: 2 }]);
    });
  });

  it("finds the twin with the most similar year", () => {
    const events = [...players, playerEvent("d", "Dave")];
    // Alice and Carol both win half their games at 12:00. Dave loses every game in the evening
    for (let d = 1; d <= 12; d++) {
      events.push(gameEvent(d % 2 ? "a" : "c", d % 2 ? "c" : "a", new Date(2026, 2, d, 12)));
      events.push(gameEvent("b", "d", new Date(2026, 3, d, 19)));
    }
    const twin = new TennisTable({ events: rankFromStart(events) }).wrapped.getPlayerWrapped("a", 2026).twin;

    expect(twin?.twin.playerId).toBe("c");
    expect(twin?.you.games).toBe(12);
    expect(twin?.you.winRate).toBe(0.5);
    expect(twin?.you.averageHour).toBe(12);
  });

  it("finds the rarest achievement of the year", () => {
    const events = [...players];
    for (let d = 1; d <= 28; d++) {
      events.push(gameEvent("a", "b", new Date(2026, 2, d, 9)));
      events.push(gameEvent(d % 3 ? "b" : "a", d % 3 ? "c" : "c", new Date(2026, 2, d, 15)));
    }
    const tt = new TennisTable({ events: rankFromStart(events) });
    const wrapped = tt.wrapped.getPlayerWrapped("a", 2026);
    const holders = (type: string) =>
      [...tt.achievements.achievementMap.values()].filter((list) => list.some((x) => x.type === type)).length;

    expect(wrapped.achievements!.total).toBeGreaterThan(0);
    const rarest = wrapped.achievements!.rarest!;
    expect(rarest.holders).toBe(holders(rarest.type));
    for (const { type } of wrapped.achievements!.types) expect(holders(type)).toBeGreaterThanOrEqual(rarest.holders);
  });

  it("calculates the Hall of Fame score on 1 January and at the end of the year", () => {
    const events = [...players];
    for (let d = 1; d <= 6; d++) events.push(gameEvent("a", "b", new Date(2026, 2, d, 12)));
    const hallOfFame = new TennisTable({ events: rankFromStart(events) }).wrapped.computeHallOfFame(
      "a",
      2026,
      new Date(2027, 0, 5).getTime(),
    );

    expect(hallOfFame?.start).toBe(0);
    expect(hallOfFame?.end).toBeGreaterThan(0);
    expect(hallOfFame?.factors.find((factor) => factor.key === "experience")?.end).toBeGreaterThan(0);
    expect(hallOfFame?.endRank).toBeGreaterThanOrEqual(1);
    expect(hallOfFame?.endRank).toBeLessThanOrEqual(hallOfFame?.rankedPlayers ?? 0);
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
    const tt = new TennisTable({ events: rankFromStart(events) });
    const alice = tt.wrapped.getPlayerWrapped("a", 2026);
    const bob = tt.wrapped.getPlayerWrapped("b", 2026);

    expect(alice.scored).toEqual({ games: 1, setsWon: 2, setsLost: 1, pointsWon: 30, pointsLost: 25, comebacks: 1 });
    expect(bob.scored).toEqual({ games: 1, setsWon: 1, setsLost: 2, pointsWon: 25, pointsLost: 30, comebacks: 0 });
  });

  it("ranks the player by games played in the year", () => {
    const day = (d: number) => new Date(2026, 2, d, 12);
    const events = [...players, gameEvent("a", "b", day(1)), gameEvent("a", "b", day(2)), gameEvent("a", "c", day(3))];
    const tt = new TennisTable({ events: rankFromStart(events) });

    expect(tt.wrapped.getPlayerWrapped("a", 2026).gamesRank).toBe(1);
    expect(tt.wrapped.getPlayerWrapped("a", 2026).playedMoreThan).toBe(1);
    expect(tt.wrapped.getPlayerWrapped("c", 2026).gamesRank).toBe(3);
    expect(tt.wrapped.getPlayerWrapped("c", 2026).playedMoreThan).toBe(0);
  });

  it("knows if a player has a Wrapped for a year", () => {
    const events = [...players, gameEvent("a", "b", new Date(2026, 2, 1, 12))];
    const tt = new TennisTable({ events: rankFromStart(events) });

    expect(tt.wrapped.hasWrapped("a", 2026)).toBe(true);
    expect(tt.wrapped.hasWrapped("c", 2026)).toBe(false);
    expect(tt.wrapped.hasWrapped("a", 2025)).toBe(false);
  });

  it("gives an empty Wrapped to a player without games in the year", () => {
    const wrapped = new TennisTable({ events: rankFromStart(players) }).wrapped.getPlayerWrapped("a", 2026);
    expect(wrapped.games).toBe(0);
    expect(wrapped.biggestUpset).toBeUndefined();
    expect(wrapped.personality.id).toBe("all-rounder");
  });
});

describe("choosePersonality", () => {
  const base: Omit<PlayerWrapped, "personality"> = new TennisTable({
    events: rankFromStart(players),
  }).wrapped.getPlayerWrapped("a", 2026);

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

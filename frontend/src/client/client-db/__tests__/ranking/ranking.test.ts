import { EventType, EventTypeEnum, RANKING_RULES_STREAM } from "../../event-store/event-types";
import { eventsUpTo } from "../../event-store/events-up-to";
import { TennisTable } from "../../tennis-table";

const PLAYERS = ["a", "b", "c", "d", "e", "f"];

function created(id: string): EventType {
  return { time: 1, stream: id, type: EventTypeEnum.PLAYER_CREATED, data: { name: id.toUpperCase() } };
}

let clock = 100;
function game(winner: string, loser: string): EventType {
  clock++;
  return {
    time: clock,
    stream: `g${clock}`,
    type: EventTypeEnum.GAME_CREATED,
    data: { playedAt: clock, winner, loser },
  };
}

function rules(minOpponents: number, minGames: number): EventType {
  return {
    time: 10,
    stream: RANKING_RULES_STREAM,
    type: EventTypeEnum.RANKING_RULES_SET,
    data: { minOpponents, minGames, minGamesWithPoints: 0 },
  };
}

function ranked(id: string, time: number, rankedAt: number, startElo: number): EventType {
  return { time, stream: id, type: EventTypeEnum.PLAYER_RANKED, data: { rankedAt, startElo, source: "auto" } };
}

/** Every pair of the players plays once, so each player meets all the others */
function roundRobin(players = PLAYERS): EventType[] {
  const games: EventType[] = [];
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) games.push(game(players[i], players[j]));
  }
  return games;
}

beforeEach(() => {
  clock = 100;
});

describe("Ranking", () => {
  it("has no progress and no pending rankings without rules", () => {
    const tt = new TennisTable({ events: [...PLAYERS.map(created), ...roundRobin()] });

    expect(tt.ranking.getProgress("a")).toBeUndefined();
    expect(tt.ranking.getPendingRankings()).toEqual([]);
    expect(tt.ranking.isRanked("a")).toBe(false);
  });

  it("finds the players who meet the rules, but ranks only from the events", () => {
    const tt = new TennisTable({ events: [...PLAYERS.map(created), rules(3, 3), ...roundRobin()] });

    expect(
      tt.ranking
        .getPendingRankings()
        .map((ranking) => ranking.playerId)
        .sort(),
    ).toEqual(PLAYERS);
    expect(tt.ranking.getProgress("a")).toEqual({
      progress: { opponents: 5, games: 5, gamesWithPoints: 0 },
      requirements: { minOpponents: 3, minGames: 3, minGamesWithPoints: 0 },
    });
    expect(tt.leaderboard.getLeaderboard().rankedPlayers).toHaveLength(0);
  });

  it("caps the opponents requirement to the other players who have played", () => {
    const tt = new TennisTable({ events: [...PLAYERS.map(created), rules(10, 3), game("a", "b"), game("b", "c")] });

    expect(tt.ranking.getRequirements()?.minOpponents).toBe(2);
  });

  it("does not list a player with an event as pending", () => {
    const events = [...PLAYERS.map(created), rules(3, 3), ...roundRobin()];
    const pending = new TennisTable({ events }).ranking.getPendingRankings();
    const withEvents = [
      ...events,
      ...pending.map((ranking, i) => ranked(ranking.playerId, 1000 + i, ranking.rankedAt, ranking.startElo)),
    ];
    const tt = new TennisTable({ events: withEvents });

    expect(tt.ranking.getPendingRankings()).toEqual([]);
    expect(tt.leaderboard.getLeaderboard().rankedPlayers).toHaveLength(PLAYERS.length);
  });

  it("is ranked at a time from rankedAt on", () => {
    const tt = new TennisTable({ events: [...PLAYERS.map(created), ranked("a", 1000, 200, 900)] });

    expect(tt.ranking.isRankedAt("a", 199)).toBe(false);
    expect(tt.ranking.isRankedAt("a", 200)).toBe(true);
    expect(tt.ranking.startsAt(199).has("a")).toBe(false);
  });
});

describe("eventsUpTo with ranking events", () => {
  it("counts a ranking by rankedAt, not by the event time", () => {
    const events = [created("a"), ranked("a", 5000, 200, 900)];

    expect(eventsUpTo(events, 199)).toHaveLength(1);
    expect(eventsUpTo(events, 200)).toHaveLength(2);
  });
});

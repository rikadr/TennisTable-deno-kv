import { EventType, EventTypeEnum } from "../../client/client-db/event-store/event-types";
import { Game } from "../../client/client-db/event-store/projectors/games-projector";
import { Player } from "../../client/client-db/event-store/projectors/players-projector";
import { Elo } from "../../client/client-db/elo";
import {
  GapView,
  activityTrend,
  CLOSE_MATCHUP_GAP,
  closeMatchups,
  detailLevels,
  detailLevelTrend,
  forEachGameWithPreGameStanding,
  gameLevelStats,
  leaguePace,
  MIN_GAMES_PER_BUCKET,
  pairingCoverage,
  percent,
  PreGameStanding,
  rankedMix,
  rankMovement,
  pointLevelStats,
  ratingGapDistribution,
  setLevelStats,
  setWinChance,
  sideSwingByHour,
  tableSideStats,
  tableSidesByRating,
  timeOfDayShares,
  trackedLevelStats,
  upsetRate,
  weakerPlayer,
  weekdayShares,
} from "./statistics-aggregations";
import { everyoneRanked } from "../../client/client-db/test-utils/ranking-test-utils";
import { RankingStarts } from "../../client/client-db/elo";

/** Each player is ranked at the first game of the player, like a game limit of 1 */
function rankedAtFirstGame(played: Game[]): RankingStarts {
  const rankings = new Map<string, { rankedAt: number; startElo: number }>();
  for (const entry of [...played].sort((a, b) => a.playedAt - b.playedAt)) {
    for (const id of [entry.winner, entry.loser]) {
      if (!rankings.has(id)) rankings.set(id, { rankedAt: entry.playedAt, startElo: 1000 });
    }
  }
  return rankings;
}

// 2024-01-01 was a Monday, so a weekday index is easy to reason about.
const MONDAY = new Date(2024, 0, 1, 12, 0).getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

function player(id: string): Player {
  return { id, name: id, active: true, createdAt: 0, updatedAt: 0 };
}

let nextGame = 0;
function game(partial: Partial<Game> = {}): Game {
  nextGame++;
  return {
    id: `game-${nextGame}`,
    playedAt: MONDAY + nextGame * 1000,
    winner: "alice",
    loser: "bob",
    ...partial,
  };
}

function games(count: number, partial: Partial<Game> = {}): Game[] {
  return Array.from({ length: count }, () => game(partial));
}

beforeEach(() => {
  nextGame = 0;
});

describe("percent", () => {
  it("is exact, and leaves the precision of the printed value to fmtNum", () => {
    expect(percent(1, 3)).toBeCloseTo(33.333);
    // A tiny share must survive as a fraction. Rounding here would print 0%.
    expect(percent(1, 400)).toBeCloseTo(0.25);
  });

  it("is 0 for an empty group instead of NaN", () => {
    expect(percent(0, 0)).toBe(0);
  });
});

describe("weekdayShares", () => {
  it("gives the share of all games on each day", () => {
    const played = [...games(3, { playedAt: MONDAY }), ...games(1, { playedAt: MONDAY + DAY_MS })].map(
      (entry, index) => ({ ...entry, playedAt: entry.playedAt + index }),
    );

    const shares = weekdayShares(played);

    expect(shares).toHaveLength(7);
    expect(shares.reduce((sum, day) => sum + day.share, 0)).toBeCloseTo(100);
    expect(shares[0]).toMatchObject({ weekday: "Monday", share: 75 });
    expect(shares[1]).toMatchObject({ weekday: "Tuesday", share: 25 });
  });

  it("reports a share and never a count", () => {
    const shares = weekdayShares(games(4));
    expect(Object.keys(shares[0]).sort()).toEqual(["share", "short", "weekday"]);
  });

  it("adds up to 100 even when the counts do not divide evenly", () => {
    const played = games(3).map((entry, index) => ({ ...entry, playedAt: MONDAY + index * DAY_MS }));

    expect(weekdayShares(played).reduce((sum, day) => sum + day.share, 0)).toBeCloseTo(100);
  });
});

describe("timeOfDayShares", () => {
  it("covers the slots from the earliest game to the latest, gaps included", () => {
    const played = [
      game({ playedAt: new Date(2024, 0, 1, 8, 5).getTime() }),
      game({ playedAt: new Date(2024, 0, 1, 9, 0).getTime() }),
    ];

    const slots = timeOfDayShares(played);

    expect(slots[0].slot).toBe("08:00");
    expect(slots[slots.length - 1].slot).toBe("09:00");
    expect(slots).toHaveLength(5);
    expect(slots.filter((slot) => slot.share > 0)).toHaveLength(2);
  });

  it("measures each slot against the busiest one", () => {
    const played = [
      ...games(10, { playedAt: new Date(2024, 0, 1, 8, 5).getTime() }),
      ...games(5, { playedAt: new Date(2024, 0, 1, 8, 20).getTime() }),
    ].map((entry, index) => ({ ...entry, playedAt: entry.playedAt + index }));

    expect(timeOfDayShares(played).map((slot) => slot.share)).toEqual([100, 50]);
  });

  /**
   * A share of the total would round a slot holding a few percent of the games
   * down to 0, and the quiet parts of the day would vanish from the chart.
   */
  it("keeps a slot visible when it holds a tiny part of all the games", () => {
    const busy = games(400, { playedAt: new Date(2024, 0, 1, 12, 0).getTime() });
    const quiet = games(8, { playedAt: new Date(2024, 0, 1, 12, 15).getTime() });
    const played = [...busy, ...quiet].map((entry, index) => ({ ...entry, playedAt: entry.playedAt + index }));

    const slots = timeOfDayShares(played);

    expect(slots[0].share).toBe(100);
    expect(slots[1].share).toBe(2);
  });

  it("returns nothing for no games", () => {
    expect(timeOfDayShares([])).toEqual([]);
  });
});

describe("activityTrend", () => {
  it("indexes every period against the busiest one, which reads 100", () => {
    const played = [
      ...games(4, { playedAt: new Date(2024, 0, 10).getTime() }),
      ...games(2, { playedAt: new Date(2024, 2, 10).getTime() }),
    ].map((entry, index) => ({ ...entry, playedAt: entry.playedAt + index }));

    const trend = activityTrend(played, "month");

    // January, the empty February, and March.
    expect(trend.map((point) => point.share)).toEqual([100, 0, 50]);
    expect(trend.map((point) => point.period)).toEqual(["2024-01", "2024-02", "2024-03"]);
  });

  it("steps a month at a time even when the first game is on the 31st", () => {
    const played = [
      game({ playedAt: new Date(2024, 0, 31).getTime() }),
      game({ playedAt: new Date(2024, 2, 5).getTime() }),
    ];

    expect(activityTrend(played, "month").map((point) => point.period)).toEqual(["2024-01", "2024-02", "2024-03"]);
  });

  it("returns nothing for no games", () => {
    expect(activityTrend([], "month")).toEqual([]);
  });
});

describe("detailLevels", () => {
  const withSets = { setsWon: { gameWinner: 2, gameLoser: 0 } };
  const withPoints = { ...withSets, setPoints: [{ gameWinner: 11, gameLoser: 5 }] };
  const tracked = {
    ...withPoints,
    pointSequences: ["WWWWWWWWWWWLLLLL"],
    tracking: {
      version: 1 as const,
      source: "live-game" as const,
      startedAt: 1,
      pointDeltas: [new Array(16).fill(10)],
      endedAfter: 10,
      firstServers: "W",
      corrections: 0,
    },
  };

  it("stays silent for a period that holds no game", () => {
    expect(detailLevels([])).toBeUndefined();
  });

  it("gives the shares of a single game", () => {
    const levels = detailLevels([game({ score: tracked })])!;

    expect(levels.withSets).toBe(100);
    expect(levels.withPoints).toBe(100);
    expect(levels.tracked).toBe(100);
  });

  it("nests strictly: tracked is inside points, which is inside sets", () => {
    const played = [
      ...games(4, { score: tracked }),
      ...games(3, { score: withPoints }),
      ...games(2, { score: withSets }),
      ...games(1),
    ].map((entry, index) => ({ ...entry, playedAt: MONDAY + index }));

    const levels = detailLevels(played)!;

    expect(levels.withSets).toBe(90);
    expect(levels.withPoints).toBe(70);
    expect(levels.tracked).toBe(40);
  });
});

describe("detailLevelTrend", () => {
  const sets = { setsWon: { gameWinner: 2, gameLoser: 0 } };
  const points = { ...sets, setPoints: [{ gameWinner: 11, gameLoser: 5 }] };
  const tracked = {
    ...points,
    pointSequences: ["WWWWWWWWWWWLLLLL"],
    tracking: {
      version: 1 as const,
      source: "track-game" as const,
      startedAt: 1,
      pointDeltas: [new Array(16).fill(10)],
      endedAfter: 10,
      firstServers: "W",
      corrections: 0,
    },
  };

  it("splits every month four ways, and the four shares add up to 100", () => {
    const played = [
      game({ playedAt: MONDAY, score: tracked }),
      game({ playedAt: MONDAY + DAY_MS, score: points }),
      game({ playedAt: MONDAY + 2 * DAY_MS, score: sets }),
      game({ playedAt: MONDAY + 3 * DAY_MS }),
    ];

    const trend = detailLevelTrend(played);

    expect(trend).toHaveLength(1);
    expect(trend[0]).toMatchObject({ tracked: 25, points: 25, sets: 25, noScore: 25 });
    expect(trend[0].tracked + trend[0].points + trend[0].sets + trend[0].noScore).toBe(100);
  });

  it("plots every month that holds a game, oldest first", () => {
    const played = [
      game({ playedAt: new Date(2024, 0, 10).getTime(), score: tracked }),
      game({ playedAt: new Date(2024, 2, 10).getTime() }),
    ];

    const trend = detailLevelTrend(played);

    expect(trend.map((point) => point.period)).toEqual(["2024-01", "2024-03"]);
    expect(trend[0].tracked).toBe(100);
    expect(trend[1].noScore).toBe(100);
  });
});

describe("gameLevelStats", () => {
  const players = [player("alice"), player("bob"), player("carol")];

  it("stays silent when the period holds no game", () => {
    expect(gameLevelStats([], players, everyoneRanked(players), 0)).toBeUndefined();
    expect(gameLevelStats(games(2), players, everyoneRanked(players), MONDAY + DAY_MS)).toBeUndefined();
  });

  it("reads the rating gap of the games of the period only", () => {
    // Alice beats bob twice before the period, so the two are apart when the
    // period starts and the gap of the third game is the widest.
    const played = [
      game({ winner: "alice", loser: "bob", playedAt: MONDAY }),
      game({ winner: "alice", loser: "bob", playedAt: MONDAY + DAY_MS }),
      game({ winner: "alice", loser: "bob", playedAt: MONDAY + 2 * DAY_MS }),
    ];

    const all = gameLevelStats(played, players, everyoneRanked(players), 0)!;
    const last = gameLevelStats(played, players, everyoneRanked(players), MONDAY + 2 * DAY_MS)!;

    expect(all.medianRatingGap).toBeGreaterThan(0);
    expect(last.medianRatingGap).toBeGreaterThan(all.medianRatingGap);
  });

  it("counts a first meeting over the whole history, not over the period", () => {
    const played = [
      game({ winner: "alice", loser: "bob", playedAt: MONDAY }),
      game({ winner: "alice", loser: "bob", playedAt: MONDAY + 2 * DAY_MS }),
      game({ winner: "alice", loser: "carol", playedAt: MONDAY + 3 * DAY_MS }),
    ];

    // The period holds the last two games. One of them repeats a pair that met
    // before the period, so it is not a first meeting.
    const stats = gameLevelStats(played, players, everyoneRanked(players), MONDAY + DAY_MS)!;

    expect(stats.firstMeeting).toBe(50);
    expect(stats.medianDaysSinceThePairPlayed).toBe(2);
  });

  it("leaves out the days since the pair played when every game is a first meeting", () => {
    const stats = gameLevelStats([game({ winner: "alice", loser: "bob" })], players, everyoneRanked(players), 0)!;

    expect(stats.firstMeeting).toBe(100);
    expect(stats.medianDaysSinceThePairPlayed).toBeUndefined();
  });

  it("splits the games by how many players were ranked on the day", () => {
    // Alice and bob are ranked at their second game, so from their third game on.
    const played = [
      game({ winner: "alice", loser: "bob", playedAt: MONDAY }),
      game({ winner: "alice", loser: "bob", playedAt: MONDAY + DAY_MS }),
      game({ winner: "alice", loser: "carol", playedAt: MONDAY + 2 * DAY_MS }),
      game({ winner: "alice", loser: "bob", playedAt: MONDAY + 3 * DAY_MS }),
    ];

    const rankings = new Map([
      ["alice", { rankedAt: MONDAY + DAY_MS, startElo: 1000 }],
      ["bob", { rankedAt: MONDAY + DAY_MS, startElo: 1000 }],
    ]);
    const stats = gameLevelStats(played, players, rankings, 0)!;

    // Game 1: neither. Game 2: neither, because a player is ranked after the game
    // at the ranking time. Game 3: alice only. Game 4: alice and bob.
    expect(stats.rankedMix.neitherRanked).toBe(50);
    expect(stats.rankedMix.oneRanked).toBe(25);
    expect(stats.rankedMix.bothRanked).toBe(25);
    const mix = stats.rankedMix;
    expect(mix.bothRanked + mix.oneRanked + mix.neitherRanked).toBe(100);
  });
});

describe("leaguePace", () => {
  const HOUR_MS = 60 * 60 * 1000;

  it("says nothing when the period holds no game", () => {
    expect(leaguePace([], 0, MONDAY)).toBeUndefined();
  });

  it("gives the rate over the period, not over the games", () => {
    const played = games(20).map((entry, index) => ({ ...entry, playedAt: MONDAY + index * HOUR_MS }));

    const pace = leaguePace(played, MONDAY, MONDAY + 10 * DAY_MS)!;

    expect(pace.perDay).toBe(2);
    expect(pace.perWeek).toBe(14);
    expect(pace.perMonth).toBeCloseTo(2 * (365.25 / 12));
  });

  it("starts at the first game when the period starts before it", () => {
    // The period is 10 days, but the first game is on day 5, so the rate is
    // over the 5 days the league has existed.
    const played = games(10).map((entry, index) => ({
      ...entry,
      playedAt: MONDAY + 5 * DAY_MS + index * HOUR_MS,
    }));

    const pace = leaguePace(played, MONDAY, MONDAY + 10 * DAY_MS)!;

    expect(pace.perDay).toBe(2);
  });

  it("counts a period shorter than a day as one day", () => {
    const played = games(4).map((entry, index) => ({ ...entry, playedAt: MONDAY + index * HOUR_MS }));

    expect(leaguePace(played, MONDAY, MONDAY + 4 * HOUR_MS)!.perDay).toBe(4);
  });
});

describe("setLevelStats", () => {
  it("stays silent when no game records a set", () => {
    expect(setLevelStats(games(50))).toBeUndefined();
  });

  it("gives the share of the sets that the game winners won", () => {
    const played = [
      ...games(1, { score: { setsWon: { gameWinner: 2, gameLoser: 0 } } }),
      ...games(1, { score: { setsWon: { gameWinner: 2, gameLoser: 1 } } }),
    ];

    const stats = setLevelStats(played)!;

    // The winners took 4 of the 5 sets played: 2 of 2, then 2 of 3.
    expect(stats.setsWonByTheWinner).toBe(80);
  });

  it("groups the games by the number of sets they hold", () => {
    const played = [
      ...games(6, { score: { setsWon: { gameWinner: 2, gameLoser: 0 } } }),
      ...games(2, { score: { setsWon: { gameWinner: 2, gameLoser: 1 } } }),
      ...games(2, { score: { setsWon: { gameWinner: 1, gameLoser: 0 } } }),
    ];

    const stats = setLevelStats(played)!;

    expect(stats.bySetsPlayed).toEqual([
      { setsPlayed: 1, share: 20 },
      { setsPlayed: 2, share: 60 },
      { setsPlayed: 3, share: 20 },
    ]);
    expect(stats.bySetsPlayed.reduce((sum, entry) => sum + entry.share, 0)).toBe(100);
  });

  it("reads the score from the winner, so 2-1 and 1-2 are one score", () => {
    const played = [
      ...games(3, { score: { setsWon: { gameWinner: 2, gameLoser: 1 } } }),
      ...games(1, { score: { setsWon: { gameWinner: 3, gameLoser: 0 } } }),
    ];

    const stats = setLevelStats(played)!;

    expect(stats.byScore).toEqual([
      { score: "2-1", setsPlayed: 3, share: 75 },
      { score: "3-0", setsPlayed: 3, share: 25 },
    ]);
    expect(stats.byScore.reduce((sum, slice) => sum + slice.share, 0)).toBe(100);
  });
});

describe("pointLevelStats", () => {
  it("stays silent when no game records the points", () => {
    expect(pointLevelStats(games(50, { score: { setsWon: { gameWinner: 2, gameLoser: 0 } } }))).toBeUndefined();
  });

  it("counts a set as a deuce set when both players reach 10", () => {
    const played = games(10, {
      score: {
        setsWon: { gameWinner: 2, gameLoser: 0 },
        setPoints: [
          { gameWinner: 12, gameLoser: 10 },
          { gameWinner: 11, gameLoser: 4 },
        ],
      },
    });

    const stats = pointLevelStats(played)!;

    expect(stats.setsToDeuce).toBe(50);
    expect(stats.medianPointsPerSet).toBe(18.5);
    expect(stats.medianSetMargin).toBe(4.5);
    expect(stats.medianPointsPerGame).toBe(37);
    expect(stats.pointsWonByTheWinner).toBeCloseTo((23 / 37) * 100);
    expect(stats.lessIsMore).toBe(0);
  });

  it("finds the games the winner won with fewer points than the loser", () => {
    const played = games(1, {
      score: {
        setsWon: { gameWinner: 2, gameLoser: 1 },
        setPoints: [
          { gameWinner: 11, gameLoser: 9 },
          { gameWinner: 2, gameLoser: 11 },
          { gameWinner: 11, gameLoser: 9 },
        ],
      },
    });

    const stats = pointLevelStats(played)!;

    expect(stats.lessIsMore).toBe(100);
    expect(stats.pointsWonByTheWinner).toBeCloseTo((24 / 53) * 100);
    // The winner lost the second set, so the first set went to the winner.
    expect(stats.firstSetWinnerWins).toBe(100);
  });

  it("counts a game that the loser of the first set won", () => {
    const played = games(1, {
      score: {
        setsWon: { gameWinner: 2, gameLoser: 1 },
        setPoints: [
          { gameWinner: 5, gameLoser: 11 },
          { gameWinner: 11, gameLoser: 5 },
          { gameWinner: 11, gameLoser: 5 },
        ],
      },
    });

    expect(pointLevelStats(played)!.firstSetWinnerWins).toBe(0);
  });

  it("measures a match deciding set against the sets that decide nothing", () => {
    // The last set of a 2-1 game decides the match. Here it reaches deuce every
    // time, and no other set does.
    const played = games(4, {
      score: {
        setsWon: { gameWinner: 2, gameLoser: 1 },
        setPoints: [
          { gameWinner: 11, gameLoser: 2 },
          { gameWinner: 2, gameLoser: 11 },
          { gameWinner: 12, gameLoser: 10 },
        ],
      },
    });

    const stats = pointLevelStats(played)!;

    // A deciding set reaches deuce 100% of the time, the rest 0%, so there is
    // nothing to divide by and the ratio is left out.
    expect(stats.deuceRatioOfDecidingSets).toBeUndefined();

    const mixed = pointLevelStats([
      ...played,
      ...games(4, {
        score: {
          setsWon: { gameWinner: 2, gameLoser: 1 },
          setPoints: [
            { gameWinner: 12, gameLoser: 10 },
            { gameWinner: 2, gameLoser: 11 },
            { gameWinner: 11, gameLoser: 2 },
          ],
        },
      }),
    ])!;

    // Deciding sets reach deuce half the time, the other sets a quarter.
    expect(mixed.deuceRatioOfDecidingSets).toBeCloseTo(2);
  });

  it("gives the distribution of the points of a game and of the losing set score", () => {
    const played = [
      ...games(3, {
        score: { setsWon: { gameWinner: 1, gameLoser: 0 }, setPoints: [{ gameWinner: 11, gameLoser: 5 }] },
      }),
      ...games(1, {
        score: { setsWon: { gameWinner: 1, gameLoser: 0 }, setPoints: [{ gameWinner: 12, gameLoser: 10 }] },
      }),
    ];

    const stats = pointLevelStats(played)!;

    expect(stats.pointsPerGame).toEqual([
      { points: 16, share: 75 },
      { points: 22, share: 25 },
    ]);
    // 11 buckets: the scores 0 to 9, and one for a set that reached deuce.
    expect(stats.losingSetScores).toHaveLength(11);
    expect(stats.losingSetScores.find((entry) => entry.label === "5")!.share).toBe(75);
    expect(stats.losingSetScores.find((entry) => entry.label === "deuce")!.share).toBe(25);
    expect(stats.losingSetScores.reduce((sum, entry) => sum + entry.share, 0)).toBe(100);
  });

  it("gives the median of the total points for the 2 set counts with the most games", () => {
    const played = [
      ...games(3, {
        score: { setsWon: { gameWinner: 1, gameLoser: 0 }, setPoints: [{ gameWinner: 11, gameLoser: 5 }] },
      }),
      ...games(1, {
        score: {
          setsWon: { gameWinner: 2, gameLoser: 0 },
          setPoints: [
            { gameWinner: 11, gameLoser: 5 },
            { gameWinner: 11, gameLoser: 7 },
          ],
        },
      }),
      ...games(1, {
        score: {
          setsWon: { gameWinner: 2, gameLoser: 0 },
          setPoints: [
            { gameWinner: 11, gameLoser: 9 },
            { gameWinner: 11, gameLoser: 9 },
          ],
        },
      }),
      ...games(1, {
        score: {
          setsWon: { gameWinner: 2, gameLoser: 1 },
          setPoints: [
            { gameWinner: 11, gameLoser: 9 },
            { gameWinner: 2, gameLoser: 11 },
            { gameWinner: 11, gameLoser: 9 },
          ],
        },
      }),
    ];

    const stats = pointLevelStats(played)!;

    // The single 3-set game is not among the 2 most common set counts.
    expect(stats.medianPointsPerGameBySets).toEqual([
      { setsPlayed: 1, median: 16 },
      { setsPlayed: 2, median: 37 },
    ]);
  });
});

describe("pairingCoverage", () => {
  const created = (id: string, time: number): EventType => ({
    time,
    stream: id,
    type: EventTypeEnum.PLAYER_CREATED,
    data: { name: id },
  });
  const deactivated = (id: string, time: number): EventType => ({
    time,
    stream: id,
    type: EventTypeEnum.PLAYER_DEACTIVATED,
    data: null,
  });
  const threePlayers = [created("alice", 1), created("bob", 2), created("carol", 3)];

  it("reports the active players and the ranked players as two series", () => {
    const played = [game({ winner: "alice", loser: "bob" })];

    const coverage = pairingCoverage(played, threePlayers, rankedAtFirstGame(played))!;

    // Three active players make three pairs, and one of them has met. The two
    // players with a game make the one ranked pair, and it has met.
    expect(coverage.now.all).toBeCloseTo(33.333);
    expect(coverage.now.ranked).toBe(100);
  });

  it("carries both values on every point of the trend", () => {
    const played = [
      game({ playedAt: new Date(2024, 0, 5).getTime(), winner: "alice", loser: "carol" }),
      game({ playedAt: new Date(2024, 1, 5).getTime(), winner: "alice", loser: "bob" }),
    ];

    const { trend } = pairingCoverage(played, threePlayers, rankedAtFirstGame(played))!;

    expect(trend.map((point) => point.period)).toEqual(["2024-01", "2024-02"]);
    // In January only alice and carol have a game, so they are the ranked pair.
    expect(trend[0].all).toBeCloseTo(33.333);
    expect(trend[0].ranked).toBe(100);
    // In February all three are ranked, and two of their three pairs have met.
    expect(trend[1].all).toBeCloseTo(66.667);
    expect(trend[1].ranked).toBeCloseTo(66.667);
  });

  it("measures every month against the players of that month", () => {
    const played = [
      game({ playedAt: new Date(2024, 0, 5).getTime(), winner: "alice", loser: "bob" }),
      game({ playedAt: new Date(2024, 1, 5).getTime(), winner: "alice", loser: "carol" }),
    ];
    // Dave joins in February, so he adds pairs to February and not to January.
    const events = [...threePlayers, created("dave", new Date(2024, 1, 1).getTime())];

    const { trend } = pairingCoverage(played, events, rankedAtFirstGame(played))!;

    // January: three players, three pairs, one met.
    expect(trend[0].all).toBeCloseTo(33.333);
    // February: four players, six pairs, two met.
    expect(trend[1].all).toBeCloseTo(33.333);
    expect(trend[1].timestamp).toBe(new Date(2024, 1, 1).getTime());
  });

  it("plots a month that holds no game", () => {
    const played = [
      game({ playedAt: new Date(2024, 0, 5).getTime(), winner: "alice", loser: "bob" }),
      game({ playedAt: new Date(2024, 2, 5).getTime(), winner: "alice", loser: "carol" }),
    ];

    const { trend } = pairingCoverage(played, threePlayers, rankedAtFirstGame(played))!;

    expect(trend.map((point) => point.period)).toEqual(["2024-01", "2024-02", "2024-03"]);
    expect(trend[1].all).toBeCloseTo(33.333);
  });

  it("counts a pair once, whichever way round it played", () => {
    const played = [game({ winner: "alice", loser: "bob" }), game({ winner: "bob", loser: "alice" })];

    expect(pairingCoverage(played, threePlayers, rankedAtFirstGame(played))!.now.all).toBeCloseTo(33.333);
  });

  it("leaves out a player who is no longer active", () => {
    const played = [game({ winner: "alice", loser: "bob" })];
    const events = [...threePlayers, deactivated("bob", new Date(2024, 5, 1).getTime())];

    // Bob is out, so the pair he played is gone and alice and carol have not met.
    expect(pairingCoverage(played, events, rankedAtFirstGame(played))!.now.all).toBe(0);
  });

  it("says nothing when there is no game to measure", () => {
    expect(pairingCoverage([], threePlayers, rankedAtFirstGame([]))).toBeUndefined();
  });
});

describe("rankedMix", () => {
  it("splits every game three ways, and the shares add up to 100", () => {
    const ranked = new Set(["alice", "bob"]);
    const played = [...games(2, { winner: "alice", loser: "bob" }), ...games(14, { winner: "alice", loser: "carol" })];

    const mix = rankedMix(played, ranked)!;

    expect(mix.bothRanked + mix.oneRanked + mix.neitherRanked).toBe(100);
    expect(mix.neitherRanked).toBeGreaterThanOrEqual(0);
  });
});

describe("trackedLevelStats", () => {
  /** A tracked game, with one entry per set of the point sequences. */
  function trackedGame(pointSequences: string[], options?: { deltas?: number[][]; corrections?: number }): Game {
    const setPoints = pointSequences.map((sequence) => {
      const winner = sequence.split("").filter((point) => point === "W").length;
      return { gameWinner: winner, gameLoser: sequence.length - winner };
    });
    const setsWon = setPoints.reduce(
      (sets, set) =>
        set.gameWinner > set.gameLoser
          ? { gameWinner: sets.gameWinner + 1, gameLoser: sets.gameLoser }
          : { gameWinner: sets.gameWinner, gameLoser: sets.gameLoser + 1 },
      { gameWinner: 0, gameLoser: 0 },
    );
    return game({
      score: {
        setsWon,
        setPoints,
        pointSequences,
        tracking: {
          version: 1,
          source: "track-game",
          startedAt: 1,
          pointDeltas: options?.deltas ?? pointSequences.map((sequence) => new Array(sequence.length).fill(100)),
          endedAfter: 10,
          firstServers: "W".repeat(pointSequences.length),
          corrections: options?.corrections ?? 0,
        },
      },
    });
  }

  /** 11-2 to the game winner, with no set point for the loser. */
  const CLEAN_SET = "WWWWWWWWWWWLL";
  /** 11-2 to the game loser. */
  const CLEAN_SET_TO_THE_LOSER = "LLLLLLLLLLLWW";

  it("stays silent when no game is tracked", () => {
    expect(trackedLevelStats(games(50))).toBeUndefined();
  });

  it("reports medians and the ratio of the points won on serve", () => {
    const played = games(1, {
      score: {
        setsWon: { gameWinner: 1, gameLoser: 0 },
        setPoints: [{ gameWinner: 2, gameLoser: 2 }],
        // The server keeps serving for two points, so W served points 1 and 2.
        pointSequences: ["WLWL"],
        tracking: {
          version: 1,
          source: "track-game",
          startedAt: 1,
          pointDeltas: [[50, 100, 100, 100]],
          endedAfter: 10,
          firstServers: "W",
          corrections: 2,
        },
      },
    });

    const stats = trackedLevelStats(played)!;

    expect(stats.medianGameDurationMs).toBe(35_000);
    expect(stats.medianPointGapMs).toBe(10_000);
    // Each player won one of the two points they served.
    expect(stats.serveRatio).toBe(1);
    expect(stats.averageCorrections).toBe(2);
    // The players take every point from each other, so the longest run is 1.
    expect(stats.medianLongestRun).toBe(1);
  });

  it("reads the first point of every set", () => {
    // Set 1 and set 3 go to the player who scored first, set 2 does not.
    const played = [trackedGame([CLEAN_SET, "WLLLLLLLLLLL", CLEAN_SET_TO_THE_LOSER])];

    expect(trackedLevelStats(played)!.firstPointWinsTheSet).toBeCloseTo((2 / 3) * 100);
  });

  it("counts the set points each side held and how often they went in", () => {
    // The winner reaches 10-0, then lets 5 points go before closing at 11-5.
    // Every point played from 10-0 on is a set point, so there are 6 of them.
    const played = [trackedGame(["WWWWWWWWWWLLLLLW"])];

    const stats = trackedLevelStats(played)!;

    expect(stats.setPointsToClose).toBe(6);
    // The loser never reached 10, so no set point of theirs was blown.
    expect(stats.setPointForTheSetLoser).toBe(0);
    // 6 set points, 1 of them converted.
    expect(stats.setPointConversion).toBeCloseTo(100 / 6);
  });

  it("finds the set the loser of it held a set point in", () => {
    // The loser of the set reaches 10-9 and holds a set point, then loses.
    const played = [trackedGame(["WWWWWWWWWLLLLLLLLLLWWW"])];

    const stats = trackedLevelStats(played)!;

    expect(stats.setPointForTheSetLoser).toBe(100);
  });

  it("counts a set point as a match point only when the player is one set from the match", () => {
    // A best of 3: the winner takes set 1, loses set 2, and closes set 3. Only
    // the set points of set 3 are match points for them.
    const played = [trackedGame([CLEAN_SET, CLEAN_SET_TO_THE_LOSER, "WWWWWWWWWWLLLLLW"])];

    const stats = trackedLevelStats(played)!;

    expect(stats.matchPointsToClose).toBe(6);
    expect(stats.matchPointConversion).toBeCloseTo(100 / 6);
    // The loser of the game held one set in hand, but never a match point.
    expect(stats.matchPointForTheLoser).toBe(0);
  });

  it("finds the games where the loser held a match point", () => {
    // 1-1 in sets, so both players are one set from the match in set 3. The
    // loser leads 10-9 there and lets it go.
    const played = [trackedGame([CLEAN_SET, CLEAN_SET_TO_THE_LOSER, "WWWWWWWWWLLLLLLLLLLWWW"])];

    const stats = trackedLevelStats(played)!;

    expect(stats.matchPointForTheLoser).toBe(100);
  });

  it("leaves out a set that was marked won at a score the rule does not accept", () => {
    // The set stops at 8-5, so nobody ever held a set point in it.
    const played = [trackedGame(["WWWWWWWWLLLLL"])];

    const stats = trackedLevelStats(played)!;

    expect(stats.setPointsToClose).toBeUndefined();
    expect(stats.setPointConversion).toBeUndefined();
    expect(stats.matchPointsToClose).toBeUndefined();
    expect(stats.matchPointForTheLoser).toBeUndefined();
  });

  it("measures the pace at deuce against the pace outside it", () => {
    // Every point of the set takes 1 second, except the points played from
    // 10-10 on, which take 3 seconds each.
    const sequence = "WWWWWWWWWWLLLLLLLLLLWW";
    const deltas = sequence.split("").map((_, index) => (index >= 20 ? 30 : 10));
    const played = [trackedGame([sequence], { deltas: [deltas] })];

    const stats = trackedLevelStats(played)!;

    expect(stats.deucePaceRatio).toBeCloseTo(3);
  });
});

describe("tableSideStats", () => {
  /**
   * A game with per-set points and a recorded side per set — one char of
   * `winnerSides` per set, or a null where the string ends. The game has no
   * tracking data, the way a game entered by hand records its sides.
   */
  function sidedGame(pointSequences: string[], winnerSides?: string): Game {
    const setPoints = pointSequences.map((sequence) => {
      const winner = sequence.split("").filter((point) => point === "W").length;
      return { gameWinner: winner, gameLoser: sequence.length - winner };
    });
    const setsWon = setPoints.reduce(
      (sets, set) =>
        set.gameWinner > set.gameLoser
          ? { gameWinner: sets.gameWinner + 1, gameLoser: sets.gameLoser }
          : { gameWinner: sets.gameWinner, gameLoser: sets.gameLoser + 1 },
      { gameWinner: 0, gameLoser: 0 },
    );
    const gameWinnerSides = pointSequences.map(
      (_, index) => (winnerSides?.[index] as "G" | "B" | "N" | undefined) ?? null,
    );
    return game({
      score: {
        setsWon,
        setPoints,
        gameWinnerSides: winnerSides === undefined ? undefined : gameWinnerSides,
      },
    });
  }

  /** `tableSideStats` with every game as a close matchup. */
  function sideStats(played: Game[]) {
    return tableSideStats(played, played);
  }

  /** 11-2 to the game winner. */
  const SET_TO_THE_WINNER = "WWWWWWWWWWWLL";
  /** 11-2 to the game loser. */
  const SET_TO_THE_LOSER = "LLLLLLLLLLLWW";
  /** 11-9 to the game winner. */
  const CLOSE_TO_THE_WINNER = "WWWWWWWWWLLLLLLLLLWW";

  it("stays silent when no game records the sides", () => {
    expect(sideStats([...games(10), sidedGame([SET_TO_THE_WINNER])])).toBeUndefined();
  });

  it("compares the bad side of sets 1 and 2 with the good side of the same game", () => {
    // Set 1 on the bad side: 11 of 20 points. Set 2 on the good side: 11 of
    // 13 points. The player wins a smaller share on the bad side.
    const stats = sideStats([sidedGame([CLOSE_TO_THE_WINNER, SET_TO_THE_WINNER], "BG")])!;

    expect(stats.pointsPerSet).toBeCloseTo((11 / 20 - 11 / 13) * 16.5);
    expect(stats.evenMatchupSetsWon).toBeLessThan(50);
  });

  it("gives the same points per set from the view of either player", () => {
    // The same 2 sets, with the game loser on the bad side in set 1 instead.
    const fromTheWinner = sideStats([sidedGame([CLOSE_TO_THE_WINNER, SET_TO_THE_WINNER], "BG")])!;
    const fromTheLoser = sideStats([sidedGame([SET_TO_THE_WINNER, CLOSE_TO_THE_WINNER], "GB")])!;

    expect(fromTheLoser.pointsPerSet).toBeCloseTo(fromTheWinner.pointsPerSet!);
  });

  it("reads 0 when a player wins the same share on both sides, whatever the gap in level", () => {
    const stats = sideStats([sidedGame([SET_TO_THE_WINNER, SET_TO_THE_WINNER], "BG")])!;

    expect(stats.pointsPerSet).toBeCloseTo(0);
    expect(stats.evenMatchupSetsWon).toBeCloseTo(50);
  });

  it("leaves out the deciding set, and the games that keep the same side", () => {
    // Sets 1 and 2 decide it. The deciding set is left out.
    const decider = sidedGame([SET_TO_THE_WINNER, SET_TO_THE_LOSER, CLOSE_TO_THE_WINNER], "BGB");
    const sameSide = sidedGame([CLOSE_TO_THE_WINNER, SET_TO_THE_WINNER], "BB");
    const neutral = sidedGame([CLOSE_TO_THE_WINNER, SET_TO_THE_WINNER], "NB");

    // Set 1: 11 of 13 on the bad side. Set 2: 2 of 13 on the good side.
    expect(sideStats([decider])!.pointsPerSet).toBeCloseTo((11 / 13 - 2 / 13) * 13);
    expect(sideStats([sameSide, neutral])!.pointsPerSet).toBeUndefined();
  });

  it("counts the neutral sets, and measures the coverage over the games with a score only", () => {
    const played = [
      sidedGame([SET_TO_THE_WINNER, SET_TO_THE_LOSER], "NB"),
      sidedGame([SET_TO_THE_WINNER]),
      ...games(10),
    ];

    const stats = sideStats(played)!;

    expect(stats.neutralSets).toBe(50);
    expect(stats.sidesRecorded).toBe(50);
  });

  it("counts a game that records the sides without the set points", () => {
    const noPoints = game({
      score: { setsWon: { gameWinner: 2, gameLoser: 1 }, gameWinnerSides: ["B", "G", "B"] },
    });

    const stats = sideStats([noPoints])!;

    expect(stats.sidesRecorded).toBe(100);
    expect(stats.pointsPerSet).toBeUndefined();
  });
});

describe("setWinChance", () => {
  it("is 50% for an even point and grows with the chance to win a point", () => {
    expect(setWinChance(0.5)).toBeCloseTo(0.5);
    expect(setWinChance(0.55)).toBeGreaterThan(0.6);
    expect(setWinChance(0.45)).toBeCloseTo(1 - setWinChance(0.55));
    expect(setWinChance(1)).toBeCloseTo(1);
    expect(setWinChance(0)).toBeCloseTo(0);
  });
});

describe("sideSwingByHour", () => {
  function swingGame(hour: number): Game {
    return game({
      playedAt: new Date(2024, 0, 1, hour, 30).getTime(),
      score: {
        setsWon: { gameWinner: 2, gameLoser: 0 },
        setPoints: [
          { gameWinner: 11, gameLoser: 9 },
          { gameWinner: 11, gameLoser: 2 },
        ],
        gameWinnerSides: ["B", "G"],
      },
    });
  }

  it("gives the points per set by the hour the game starts in, and leaves out a small hour", () => {
    const played = [
      ...Array.from({ length: MIN_GAMES_PER_BUCKET }, () => swingGame(8)),
      ...Array.from({ length: MIN_GAMES_PER_BUCKET }, () => swingGame(9)),
      ...Array.from({ length: MIN_GAMES_PER_BUCKET - 1 }, () => swingGame(14)),
    ];

    const hours = sideSwingByHour(played);

    expect(hours.map((slot) => slot.hour)).toEqual([8, 9]);
    expect(hours[0].pointsPerSet).toBeCloseTo((11 / 20 - 11 / 13) * 16.5);
  });
});

describe("closeMatchups", () => {
  const players = [player("alice"), player("bob")];

  it("keeps the games from the cutoff with a rating gap below the close matchup limit", () => {
    // Alice wins every game, so the gap grows past the close matchup limit.
    const played = games(30);

    const close = closeMatchups(played, players, everyoneRanked(players), played[1].playedAt);

    expect(close[0]).toBe(played[1]);
    expect(close.length).toBeGreaterThan(1);
    expect(close.length).toBeLessThan(played.length - 1);
  });

  it("feeds the points per set of the close matchups only", () => {
    const sides = { setsWon: { gameWinner: 2, gameLoser: 0 }, gameWinnerSides: ["B" as const, "G" as const] };
    // A close game where the bad side costs points, then a far one where it does not.
    const close = game({
      score: {
        ...sides,
        setPoints: [
          { gameWinner: 11, gameLoser: 9 },
          { gameWinner: 11, gameLoser: 2 },
        ],
      },
    });
    const far = game({
      score: {
        ...sides,
        setPoints: [
          { gameWinner: 11, gameLoser: 0 },
          { gameWinner: 11, gameLoser: 0 },
        ],
      },
    });

    const stats = tableSideStats([close, far], [close])!;

    expect(stats.pointsPerSet).toBeCloseTo((11 / 20 - 11 / 13) * 16.5);
    // The far game reads 0, and all games take the average of the 2.
    expect(stats.pointsPerSetAllGames).toBeCloseTo(((11 / 20 - 11 / 13) * 16.5) / 2);
    expect(stats.sidesRecorded).toBe(100);
  });
});

describe("tableSidesByRating", () => {
  const players = [player("alice"), player("bob")];

  function sided(partial: Partial<Game>, gameWinnerSides: ("B" | "G" | "N")[]): Game {
    return game({
      ...partial,
      score: {
        setsWon: { gameWinner: 1, gameLoser: 0 },
        setPoints: [{ gameWinner: 11, gameLoser: 5 }],
        gameWinnerSides,
      },
    });
  }

  it("finds how often the stronger player takes the bad side in set 1", () => {
    // Game 1 is even, so it has no stronger player. Alice is stronger after it.
    const played = [
      sided({ winner: "alice", loser: "bob" }, ["B"]),
      sided({ winner: "alice", loser: "bob" }, ["B"]),
      sided({ winner: "bob", loser: "alice" }, ["G"]),
      sided({ winner: "alice", loser: "bob" }, ["G"]),
    ];

    // Games 2 and 3 put alice on the bad side. Game 4 puts bob on it.
    expect(tableSidesByRating(played, players, everyoneRanked(players), 0)!.strongerTakesTheBadSide).toBeCloseTo(
      (2 / 3) * 100,
    );
  });

  it("gives the games won with more sets on the bad side in a close matchup, against the ratings", () => {
    const played = [
      // Even ratings: the game winner had the bad side in 2 of 3 sets.
      sided({ winner: "alice", loser: "bob" }, ["B", "G", "B"]),
      // Alice is 32 points ahead. Bob had the bad side in 2 of 3 sets, and lost.
      sided({ winner: "alice", loser: "bob" }, ["G", "B", "G"]),
      // 1 bad side each: left out.
      sided({ winner: "bob", loser: "alice" }, ["B", "G"]),
    ];

    const { moreBadSideSets } = tableSidesByRating(played, players, everyoneRanked(players), 0)!;

    expect(moreBadSideSets!.won).toBe(50);
    const bobExpected = Elo.expectedResult(Elo.INITIAL_ELO - Elo.K / 2, Elo.INITIAL_ELO + Elo.K / 2);
    expect(moreBadSideSets!.expected).toBeCloseTo(((0.5 + bobExpected) / 2) * 100);
  });

  it("leaves out the matchups with a large rating gap", () => {
    // Alice wins every game, so the gap grows past the close matchup limit.
    const played = Array.from({ length: 30 }, () => sided({ winner: "alice", loser: "bob" }, ["B"]));

    const close = tableSidesByRating(played.slice(0, 2), players, everyoneRanked(players), 0)!.moreBadSideSets!;
    const stats = tableSidesByRating(played, players, everyoneRanked(players), 0)!;
    const all = stats.moreBadSideSets!;
    const limit = Elo.expectedResult(Elo.INITIAL_ELO + CLOSE_MATCHUP_GAP, Elo.INITIAL_ELO) * 100;

    expect(close.won).toBe(100);
    // The far matchups do not count, so the expected share stays near even.
    expect(all.expected).toBeLessThan(limit);
    // Without the limit the far matchups count too.
    expect(stats.moreBadSideSetsAllGames!.won).toBe(100);
    expect(stats.moreBadSideSetsAllGames!.expected).toBeGreaterThan(limit);
  });

  it("aggregates only the games from the cutoff, and stays silent without sides", () => {
    const played = [sided({ playedAt: MONDAY - DAY_MS }, ["B"]), game()];

    expect(tableSidesByRating(played, players, everyoneRanked(players), MONDAY)).toBeUndefined();
  });
});

describe("forEachGameWithPreGameStanding", () => {
  it("reports the rating each player held before the game, not after", () => {
    const players = [player("alice"), player("bob")];
    const played = [
      game({ winner: "alice", loser: "bob", playedAt: MONDAY }),
      game({ winner: "alice", loser: "bob", playedAt: MONDAY + 1 }),
    ];

    const seen: PreGameStanding[] = [];
    forEachGameWithPreGameStanding(played, players, everyoneRanked(players), (_, standing) => seen.push(standing));

    // Both start at the initial rating and the first game is an even matchup,
    // so the winner takes half of K and the loser gives up the same.
    expect(seen[0].elo.winner).toBeCloseTo(Elo.INITIAL_ELO);
    expect(seen[0].elo.loser).toBeCloseTo(Elo.INITIAL_ELO);
    expect(seen[1].elo.winner).toBeCloseTo(Elo.INITIAL_ELO + Elo.K / 2);
    expect(seen[1].elo.loser).toBeCloseTo(Elo.INITIAL_ELO - Elo.K / 2);
  });

  it("reports the games each player had played before the game", () => {
    const players = [player("alice"), player("bob")];
    const played = [game({ winner: "alice", loser: "bob" }), game({ winner: "alice", loser: "bob" })];

    const seen: PreGameStanding[] = [];
    forEachGameWithPreGameStanding(played, players, everyoneRanked(players), (_, standing) => seen.push(standing));

    expect(seen[0].played).toEqual({ winner: 0, loser: 0 });
    expect(seen[1].played).toEqual({ winner: 1, loser: 1 });
  });
});

describe("ratingGapDistribution", () => {
  const players = [player("alice"), player("bob")];
  const played = games(20, { winner: "alice", loser: "bob" });

  it("gives the wins view and the losses view opposite averages", () => {
    const wins = ratingGapDistribution(played, players, everyoneRanked(players), "wins")!;
    const losses = ratingGapDistribution(played, players, everyoneRanked(players), "losses")!;

    expect(wins.averageGap).toBeCloseTo(-losses.averageGap);
  });

  it("averages to zero over all games, because each game counts from both sides", () => {
    const all = ratingGapDistribution(played, players, everyoneRanked(players), "all")!;

    expect(all.averageGap).toBeCloseTo(0);
  });

  it("measures each group against the most common one", () => {
    const all = ratingGapDistribution(played, players, everyoneRanked(players), "all")!;

    expect(Math.max(...all.buckets.map((bucket) => bucket.share))).toBe(100);
  });

  it("keeps zero as the middle group", () => {
    for (const view of ["all", "wins", "losses"] as const) {
      const { buckets } = ratingGapDistribution(played, players, everyoneRanked(players), view)!;

      expect(buckets).toHaveLength(buckets.length | 1);
      expect(buckets[Math.floor(buckets.length / 2)].gapGroup).toBe(0);
      expect(buckets[0].gapGroup).toBe(-buckets[buckets.length - 1].gapGroup);
    }
  });

  it("gives the three views the same groups, so a toggle only changes the heights", () => {
    const groupsOf = (view: GapView) =>
      ratingGapDistribution(played, players, everyoneRanked(players), view)!.buckets.map((bucket) => bucket.gapGroup);

    expect(groupsOf("wins")).toEqual(groupsOf("all"));
    expect(groupsOf("losses")).toEqual(groupsOf("all"));
  });

  it("makes the wins view and the losses view mirror images", () => {
    const wins = ratingGapDistribution(played, players, everyoneRanked(players), "wins")!.buckets;
    const losses = ratingGapDistribution(played, players, everyoneRanked(players), "losses")!.buckets;

    expect(wins.map((bucket) => bucket.share)).toEqual([...losses].reverse().map((bucket) => bucket.share));
  });

  it("gives every view on a single game, and nothing on none", () => {
    const one = games(1, { winner: "alice", loser: "bob" });

    expect(ratingGapDistribution(one, players, everyoneRanked(players), "all")).toBeDefined();
    expect(ratingGapDistribution(one, players, everyoneRanked(players), "wins")).toBeDefined();
    expect(ratingGapDistribution([], players, everyoneRanked(players), "all")).toBeUndefined();
  });

  it("reports a share per group and never a count", () => {
    const all = ratingGapDistribution(played, players, everyoneRanked(players), "all")!;

    expect(Object.keys(all.buckets[0]).sort()).toEqual(["gapGroup", "share"]);
  });
});

describe("upsetRate", () => {
  const players = [player("alice"), player("bob")];

  /**
   * Alternating winners keeps the two ratings within about 32 points of each
   * other, so every game after the first lands in the group nearest zero. The
   * very first game is an exact tie and drops out.
   */
  const alternating = (count: number): Game[] =>
    Array.from({ length: count }, (_, index) =>
      game(index % 2 === 0 ? { winner: "alice", loser: "bob" } : { winner: "bob", loser: "alice" }),
    );

  it("leaves out a rating gap group that holds too few games", () => {
    // The straight wins at the end open a wider gap, but only for a few games.
    const played = [...alternating(MIN_GAMES_PER_BUCKET + 10), ...games(6, { winner: "alice", loser: "bob" })];

    const rate = upsetRate(played, players, everyoneRanked(players))!;

    expect(rate.points.map((point) => point.gapGroup)).toEqual([0]);
  });

  it("expects close to a coin flip when the two ratings are near each other", () => {
    const rate = upsetRate(alternating(MIN_GAMES_PER_BUCKET + 10), players, everyoneRanked(players))!;
    const evenGroup = rate.points.find((point) => point.gapGroup === 0)!;

    expect(evenGroup.expected).toBeGreaterThan(40);
    expect(evenGroup.expected).toBeLessThan(50);
  });

  it("counts a win by the lower rated player as an upset", () => {
    // Alternating winners means the player who won the previous game is ahead,
    // so every game is won by the lower rated of the two.
    const rate = upsetRate(alternating(MIN_GAMES_PER_BUCKET + 10), players, everyoneRanked(players))!;

    expect(rate.points.find((point) => point.gapGroup === 0)!.actual).toBe(100);
    expect(rate.favouriteWinRate).toBe(0);
  });

  it("ignores a game where the two players are equal on rating and on experience", () => {
    // Every pair debuts against each other, so the two are equal on both.
    const debuts = Array.from({ length: 30 }, (_, index) =>
      game({ winner: `winner-${index}`, loser: `loser-${index}` }),
    );
    const debutPlayers = debuts.flatMap((entry) => [player(entry.winner), player(entry.loser)]);

    expect(upsetRate(debuts, debutPlayers, everyoneRanked(debutPlayers))).toBeUndefined();
  });
});

describe("weakerPlayer", () => {
  const standing = (
    elo: { winner: number; loser: number },
    played: { winner: number; loser: number },
    ranked = { winner: true, loser: true },
  ): PreGameStanding => ({ elo, played, ranked });

  it("picks the lower rated player", () => {
    expect(weakerPlayer(standing({ winner: 900, loser: 1100 }, { winner: 5, loser: 5 }))).toBe("winner");
    expect(weakerPlayer(standing({ winner: 1100, loser: 900 }, { winner: 5, loser: 5 }))).toBe("loser");
  });

  it("falls back to the experience when the two ratings are exactly equal", () => {
    expect(weakerPlayer(standing({ winner: 1000, loser: 1000 }, { winner: 0, loser: 40 }))).toBe("winner");
    expect(weakerPlayer(standing({ winner: 1000, loser: 1000 }, { winner: 40, loser: 0 }))).toBe("loser");
  });

  it("reports no weaker player when the two are equal on both", () => {
    expect(weakerPlayer(standing({ winner: 1000, loser: 1000 }, { winner: 0, loser: 0 }))).toBeUndefined();
  });

  it("reports no weaker player when a player is not ranked", () => {
    expect(
      weakerPlayer(standing({ winner: 900, loser: 1100 }, { winner: 5, loser: 5 }, { winner: false, loser: true })),
    ).toBeUndefined();
  });

  it("lets the rating decide even when the experience points the other way", () => {
    expect(weakerPlayer(standing({ winner: 900, loser: 1100 }, { winner: 99, loser: 1 }))).toBe("winner");
  });
});

describe("rankMovement", () => {
  const summary = (id: string, elo: number, history: { time: number; eloAfterGame: number }[]) => ({
    id,
    elo,
    games: history.map((entry) => ({ ...entry, ranked: true, result: "win" as const })),
  });
  const rankedAt = (entries: [string, number][]) =>
    new Map(entries.map(([id, time]) => [id, { rankedAt: time, startElo: 1000 }]));

  it("compares only the players who were ranked at both moments", () => {
    const cutoff = 100;
    const movement = rankMovement(
      [
        // Alice fell behind Bob after the cutoff.
        summary("alice", 1000, [
          { time: 50, eloAfterGame: 1100 },
          { time: 150, eloAfterGame: 1000 },
        ]),
        summary("bob", 1100, [
          { time: 50, eloAfterGame: 1000 },
          { time: 150, eloAfterGame: 1100 },
        ]),
        // Carol only became ranked after the cutoff, so she has no earlier place.
        summary("carol", 1050, [{ time: 150, eloAfterGame: 1050 }]),
      ],
      cutoff,
      rankedAt([
        ["alice", 0],
        ["bob", 0],
        ["carol", 150],
      ]),
    );

    expect(movement).toEqual({ moved: 100, climbed: 50, fell: 50 });
  });

  it("stays silent when there is nothing to compare", () => {
    expect(
      rankMovement([summary("alice", 1000, [{ time: 50, eloAfterGame: 1000 }])], 100, rankedAt([["alice", 0]])),
    ).toBeUndefined();
  });
});

describe("the privacy rule", () => {
  const players = [player("alice"), player("bob")];
  const played = games(MIN_GAMES_PER_BUCKET + 10, { winner: "alice", loser: "bob" });

  it("never names a count in anything an aggregation returns", () => {
    const results: unknown[] = [
      weekdayShares(played),
      timeOfDayShares(played),
      activityTrend(played, "month"),
      detailLevels(played),
      detailLevelTrend(played),
      gameLevelStats(played, players, everyoneRanked(players), 0),
      // `leaguePace` is left out on purpose: it is the documented exception and
      // carries the games of the whole league. See the header of the file.
      setLevelStats(games(10, { score: { setsWon: { gameWinner: 2, gameLoser: 0 } } })),
      pointLevelStats(
        games(10, {
          score: { setsWon: { gameWinner: 1, gameLoser: 0 }, setPoints: [{ gameWinner: 11, gameLoser: 5 }] },
        }),
      ),
      ratingGapDistribution(played, players, everyoneRanked(players), "all"),
      upsetRate(played, players, everyoneRanked(players)),
    ];

    const forbidden = /count|total|games|players|number/i;
    const keys = new Set<string>();
    const collect = (value: unknown): void => {
      if (Array.isArray(value)) return value.forEach(collect);
      if (value === null || typeof value !== "object") return;
      Object.entries(value).forEach(([key, child]) => {
        keys.add(key);
        collect(child);
      });
    };
    results.forEach(collect);

    expect(keys.size).toBeGreaterThan(0);
    expect(Array.from(keys).filter((key) => forbidden.test(key))).toEqual([]);
  });
});

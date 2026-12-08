import { rankAtGameCount, rankFromStart } from "../../test-utils/ranking-test-utils";
import { TennisTable } from "../../tennis-table";
import { EventType, EventTypeEnum, RANKING_RULES_STREAM } from "../../event-store/event-types";

// The "ranked" achievement is awarded on the first game of the player at or
// after the rankedAt of the PLAYER_RANKED event. Progress is the sum over the
// 3 ranking rules (opponents, games, games with all points) of the current
// count, capped at each requirement. A ranked player shows the full target,
// so the progress never shows the total games count.

describe("Ranked Achievement", () => {
  const game = (id: string, time: number, winner: string, loser: string): EventType => ({
    time,
    stream: id,
    type: EventTypeEnum.GAME_CREATED,
    data: { playedAt: time, winner, loser },
  });

  const players = (): EventType[] => [
    { time: 1, stream: "alice", type: EventTypeEnum.PLAYER_CREATED, data: { name: "Alice" } },
    { time: 2, stream: "bob", type: EventTypeEnum.PLAYER_CREATED, data: { name: "Bob" } },
  ];

  const rankingRules = (minOpponents: number, minGames: number, minGamesWithPoints: number): EventType => ({
    time: 0,
    stream: RANKING_RULES_STREAM,
    type: EventTypeEnum.RANKING_RULES_SET,
    data: { minOpponents, minGames, minGamesWithPoints },
  });

  it("awards ranked on the game at the rankedAt time", () => {
    // Each player is ranked at the 3rd game (rankedAt = 300).
    const events: EventType[] = [
      ...players(),
      game("g1", 100, "alice", "bob"),
      game("g2", 200, "alice", "bob"),
      game("g3", 300, "bob", "alice"),
    ];

    const tt = new TennisTable({ events: rankAtGameCount(events, 3) });
    tt.achievements.calculateAchievements();

    const aliceRanked = tt.achievements.getAchievements("alice").filter((a) => a.type === "ranked");
    expect(aliceRanked).toHaveLength(1);
    // Earned on the 3rd game, the first game at or after rankedAt.
    expect(aliceRanked[0].earnedAt).toBe(300);
    expect(aliceRanked[0].data).toEqual({ gameId: "g3", opponent: "bob" });

    const bobRanked = tt.achievements.getAchievements("bob").filter((a) => a.type === "ranked");
    expect(bobRanked).toHaveLength(1);
    expect(bobRanked[0].earnedAt).toBe(300);
  });

  it("does NOT award to a player who is not ranked", () => {
    // Each player is ranked at the 3rd game, but they play only 2 games.
    const events: EventType[] = [...players(), game("g1", 100, "alice", "bob"), game("g2", 200, "alice", "bob")];

    const tt = new TennisTable({ events: rankAtGameCount(events, 3) });
    tt.achievements.calculateAchievements();

    expect(tt.achievements.getAchievements("alice").filter((a) => a.type === "ranked")).toHaveLength(0);
    expect(tt.achievements.getAchievements("bob").filter((a) => a.type === "ranked")).toHaveLength(0);
  });

  it("is only awarded once even after many more games", () => {
    const events: EventType[] = [
      ...players(),
      game("g1", 100, "alice", "bob"),
      game("g2", 200, "alice", "bob"),
      game("g3", 300, "alice", "bob"),
      game("g4", 400, "alice", "bob"),
      game("g5", 500, "alice", "bob"),
    ];

    const tt = new TennisTable({ events: rankFromStart(events) });
    tt.achievements.calculateAchievements();

    expect(tt.achievements.getAchievements("alice").filter((a) => a.type === "ranked")).toHaveLength(1);
  });

  it("reports progress toward the ranking rules before becoming ranked", () => {
    // Rules: 1 opponent, 5 games, 2 games with all points → target 8.
    // Alice has 1 opponent, 2 games and no games with points → current 3.
    const events: EventType[] = [
      rankingRules(1, 5, 2),
      ...players(),
      game("g1", 100, "alice", "bob"),
      game("g2", 200, "alice", "bob"),
    ];

    const tt = new TennisTable({ events });
    tt.achievements.calculateAchievements();

    const prog = tt.achievements.getPlayerProgression("alice")["ranked"];
    expect(prog).toEqual({ current: 3, target: 8, earned: 0 });
  });

  it("reports 0 of 1 without ranking rules, and 1 of 1 when ranked", () => {
    const events: EventType[] = [...players(), game("g1", 100, "alice", "bob"), game("g2", 200, "alice", "bob")];

    const unranked = new TennisTable({ events });
    unranked.achievements.calculateAchievements();
    expect(unranked.achievements.getPlayerProgression("alice")["ranked"]).toEqual({ current: 0, target: 1, earned: 0 });

    const ranked = new TennisTable({ events: rankFromStart(events) });
    ranked.achievements.calculateAchievements();
    expect(ranked.achievements.getPlayerProgression("alice")["ranked"]).toEqual({ current: 1, target: 1, earned: 1 });
  });

  it("caps progress at the target once ranked, never exposing total games", () => {
    // Rules: 1 opponent, 3 games, 0 games with all points → target 4.
    // Alice is ranked at the 3rd game and plays 8 games. Progress must read
    // 4/4 (100%) and must not count all 8 games.
    const events: EventType[] = [rankingRules(1, 3, 0), ...players()];
    let t = 100;
    for (let i = 0; i < 8; i++) {
      events.push(game(`g${i}`, t++, i % 2 === 0 ? "alice" : "bob", i % 2 === 0 ? "bob" : "alice"));
    }

    const tt = new TennisTable({ events: rankAtGameCount(events, 3) });
    tt.achievements.calculateAchievements();

    const prog = tt.achievements.getPlayerProgression("alice")["ranked"];
    expect(prog.current).toBe(4);
    expect(prog.target).toBe(4);
    expect(prog.earned).toBe(1);
  });
});

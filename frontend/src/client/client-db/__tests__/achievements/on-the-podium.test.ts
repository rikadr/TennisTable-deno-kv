import { rankFromStart } from "../../test-utils/ranking-test-utils";
import { TennisTable } from "../../tennis-table";
import { EventType, EventTypeEnum } from "../../event-store/event-types";

describe("On the Podium Achievement", () => {
  const game = (id: string, time: number, winner: string, loser: string): EventType => ({
    time,
    stream: id,
    type: EventTypeEnum.GAME_CREATED,
    data: { playedAt: time, winner, loser },
  });

  const ranked = (playerId: string, rankedAt: number, startElo = 1000): EventType => ({
    time: rankedAt,
    stream: playerId,
    type: EventTypeEnum.PLAYER_RANKED,
    data: { rankedAt, startElo, source: "admin" },
  });

  // A, B, C and D are ranked before the games. E is ranked at 113 with a low
  // start Elo, so 5 players are ranked from 113.
  const fiveRanked = (): EventType[] => [
    ranked("a", 50),
    ranked("b", 50),
    ranked("c", 50),
    ranked("d", 50),
    ranked("e", 113, 900),
  ];

  // Six players: A, B, C and D are ranked before the games. E and F are
  // ranked at 114 with low start Elos, so 5 or more players are ranked from 114.
  const sixRanked = (): EventType[] => [
    ranked("a", 50),
    ranked("b", 50),
    ranked("c", 50),
    ranked("d", 50),
    ranked("e", 114, 900),
    ranked("f", 114, 850),
  ];

  // 5-player double round-robin (20 games, times 100..119) without rankings.
  // With fiveRanked() the standings are A=1, B=2, C=3, D=4, E=5.
  const fivePlayerGames = (): EventType[] => {
    const events: EventType[] = [
      { time: 1, stream: "a", type: EventTypeEnum.PLAYER_CREATED, data: { name: "A" } },
      { time: 2, stream: "b", type: EventTypeEnum.PLAYER_CREATED, data: { name: "B" } },
      { time: 3, stream: "c", type: EventTypeEnum.PLAYER_CREATED, data: { name: "C" } },
      { time: 4, stream: "d", type: EventTypeEnum.PLAYER_CREATED, data: { name: "D" } },
      { time: 5, stream: "e", type: EventTypeEnum.PLAYER_CREATED, data: { name: "E" } },
    ];
    const pairs: [string, string][] = [
      ["a", "b"],
      ["a", "c"],
      ["a", "d"],
      ["a", "e"],
      ["b", "c"],
      ["b", "d"],
      ["b", "e"],
      ["c", "d"],
      ["c", "e"],
      ["d", "e"],
    ];
    let t = 100;
    for (let round = 0; round < 2; round++) {
      for (const [winner, loser] of pairs) {
        events.push(game(`g-${round}-${winner}-${loser}`, t++, winner, loser));
      }
    }
    return events;
  };

  const fivePlayerSetup = (): EventType[] => [...fivePlayerGames(), ...fiveRanked()];

  it("awards the achievement to ranked players in top 3 with ≥5 ranked", () => {
    const tt = new TennisTable({ events: fivePlayerSetup() });
    tt.achievements.calculateAchievements();

    // A, B and C are in the top 3 when E is ranked at 113. The ranking gives
    // the awards.
    expect(tt.achievements.getAchievements("a").filter((x) => x.type === "on-the-podium")).toHaveLength(1);
    expect(tt.achievements.getAchievements("b").filter((x) => x.type === "on-the-podium")).toHaveLength(1);
    expect(tt.achievements.getAchievements("c").filter((x) => x.type === "on-the-podium")).toHaveLength(1);
    for (const id of ["a", "b", "c"]) {
      expect(tt.achievements.getAchievements(id).find((x) => x.type === "on-the-podium")?.earnedAt).toBe(113);
    }
    // D and E never end in top 3 — no podium.
    expect(tt.achievements.getAchievements("d").filter((x) => x.type === "on-the-podium")).toHaveLength(0);
    expect(tt.achievements.getAchievements("e").filter((x) => x.type === "on-the-podium")).toHaveLength(0);
  });

  it("reports the best rank ever held in the podium and throne progression", () => {
    const tt = new TennisTable({ events: fivePlayerSetup() });
    tt.achievements.calculateAchievements();

    // A holds rank #1 and E rank #5 throughout the ≥5-ranked stretch.
    expect(tt.achievements.getPlayerProgression("a")["on-the-podium"].best).toBe(1);
    expect(tt.achievements.getPlayerProgression("a")["touched-the-throne"].best).toBe(1);
    expect(tt.achievements.getPlayerProgression("e")["on-the-podium"].best).toBe(5);
    expect(tt.achievements.getPlayerProgression("e")["touched-the-throne"].best).toBe(5);
  });

  it("does NOT record a best rank while fewer than 5 players are ranked", () => {
    // 4-player double round-robin: everyone is ranked but the cohort never
    // reaches 5, matching the gate on the award itself.
    const events: EventType[] = [
      { time: 1, stream: "a", type: EventTypeEnum.PLAYER_CREATED, data: { name: "A" } },
      { time: 2, stream: "b", type: EventTypeEnum.PLAYER_CREATED, data: { name: "B" } },
      { time: 3, stream: "c", type: EventTypeEnum.PLAYER_CREATED, data: { name: "C" } },
      { time: 4, stream: "d", type: EventTypeEnum.PLAYER_CREATED, data: { name: "D" } },
    ];
    const pairs: [string, string][] = [
      ["a", "b"],
      ["a", "c"],
      ["a", "d"],
      ["b", "c"],
      ["b", "d"],
      ["c", "d"],
    ];
    let t = 100;
    for (let round = 0; round < 2; round++) {
      for (const [winner, loser] of pairs) {
        events.push(game(`g-${round}-${winner}-${loser}`, t++, winner, loser));
      }
    }

    const tt = new TennisTable({ events: rankFromStart(events) });
    tt.achievements.calculateAchievements();

    expect(tt.achievements.getPlayerProgression("a")["on-the-podium"].best).toBeUndefined();
    expect(tt.achievements.getPlayerProgression("a")["touched-the-throne"].best).toBeUndefined();
  });

  it("does NOT award when fewer than 5 players are ranked", () => {
    // 4-player double round-robin (12 games). All 4 ranked but
    // rankedCount = 4 < 5, so no badge is awarded.
    const events: EventType[] = [
      { time: 1, stream: "a", type: EventTypeEnum.PLAYER_CREATED, data: { name: "A" } },
      { time: 2, stream: "b", type: EventTypeEnum.PLAYER_CREATED, data: { name: "B" } },
      { time: 3, stream: "c", type: EventTypeEnum.PLAYER_CREATED, data: { name: "C" } },
      { time: 4, stream: "d", type: EventTypeEnum.PLAYER_CREATED, data: { name: "D" } },
    ];
    const pairs: [string, string][] = [
      ["a", "b"],
      ["a", "c"],
      ["a", "d"],
      ["b", "c"],
      ["b", "d"],
      ["c", "d"],
    ];
    let t = 100;
    for (let round = 0; round < 2; round++) {
      for (const [winner, loser] of pairs) {
        events.push(game(`g-${round}-${winner}-${loser}`, t++, winner, loser));
      }
    }
    const tt = new TennisTable({ events: rankFromStart(events) });
    tt.achievements.calculateAchievements();

    for (const id of ["a", "b", "c", "d"]) {
      expect(tt.achievements.getAchievements(id).filter((x) => x.type === "on-the-podium")).toHaveLength(0);
    }
  });

  it("awards on the ranking, not on the game at the same time", () => {
    // After the 20-game setup all 5 are ranked. F joins and beats E five
    // times, but F is unranked, so the games move no points. F is ranked at
    // the time of the 5th game. The ranking comes after that game, so the
    // game does not give the podium. The ranking puts F at rank #3 and gives it.
    const events: EventType[] = [
      ...fivePlayerSetup(),
      { time: 6, stream: "f", type: EventTypeEnum.PLAYER_CREATED, data: { name: "F" } },
      game("fe-1", 200, "f", "e"),
      game("fe-2", 201, "f", "e"),
      game("fe-3", 202, "f", "e"),
      game("fe-4", 203, "f", "e"),
      game("fe-5", 204, "f", "e"),
      ranked("f", 204),
    ];

    const tt = new TennisTable({ events });
    tt.achievements.calculateAchievements();

    const fPodium = tt.achievements.getAchievements("f").filter((x) => x.type === "on-the-podium");
    expect(fPodium).toHaveLength(1);
    expect(fPodium[0].earnedAt).toBe(204);
    expect(fPodium[0].earnedByGame).toBeUndefined();
    // The start Elo, because the game at the time of the ranking moves no points.
    expect(fPodium[0].data.elo).toBe(1000);
  });

  it("does NOT award when no player is ranked", () => {
    // The 5-player games without ranking events.
    const tt = new TennisTable({ events: fivePlayerGames() });
    tt.achievements.calculateAchievements();

    for (const id of ["a", "b", "c", "d", "e"]) {
      expect(tt.achievements.getAchievements(id).filter((x) => x.type === "on-the-podium")).toHaveLength(0);
    }
  });

  it("is only awarded once per player", () => {
    // After the setup A/B/C have podium. Adding more games where they
    // stay in top 3 does not produce extra badges.
    const events = [
      ...fivePlayerSetup(),
      game("more-1", 200, "b", "d"),
      game("more-2", 201, "c", "d"),
      game("more-3", 202, "a", "b"),
    ];

    const tt = new TennisTable({ events });
    tt.achievements.calculateAchievements();

    expect(tt.achievements.getAchievements("a").filter((x) => x.type === "on-the-podium")).toHaveLength(1);
    expect(tt.achievements.getAchievements("b").filter((x) => x.type === "on-the-podium")).toHaveLength(1);
    expect(tt.achievements.getAchievements("c").filter((x) => x.type === "on-the-podium")).toHaveLength(1);
  });

  it("is NOT awarded to an unranked player who beats the #1", () => {
    // Five players are ranked through the standard setup. Then Alice plays
    // her first game and beats A. Alice has no PLAYER_RANKED event, so she
    // is not on the leaderboard and gets no podium.
    const events: EventType[] = [
      ...fivePlayerSetup(),
      { time: 6, stream: "alice", type: EventTypeEnum.PLAYER_CREATED, data: { name: "Alice" } },
      game("alice-upset", 1000, "alice", "a"),
    ];

    const tt = new TennisTable({ events });
    tt.achievements.calculateAchievements();

    expect(tt.achievements.getAchievements("alice").filter((x) => x.type === "on-the-podium")).toHaveLength(0);
  });

  it("promotes a non-participant to top 3 when the loser of a game drops out", () => {
    // 6-player double round-robin with sixRanked(): A=1, B=2, C=3, D=4, E=5, F=6. After
    // the setup A, B and C have earned podium; D has not. Then F (the
    // weakest) upsets C three times — C's Elo drops below D's, so D is
    // now rank 3 even though D never played in those upsets. With the
    // per-game recheck D should earn podium at the moment of the third
    // upset (the game that finally tips C below D).
    const events: EventType[] = [
      { time: 1, stream: "a", type: EventTypeEnum.PLAYER_CREATED, data: { name: "A" } },
      { time: 2, stream: "b", type: EventTypeEnum.PLAYER_CREATED, data: { name: "B" } },
      { time: 3, stream: "c", type: EventTypeEnum.PLAYER_CREATED, data: { name: "C" } },
      { time: 4, stream: "d", type: EventTypeEnum.PLAYER_CREATED, data: { name: "D" } },
      { time: 5, stream: "e", type: EventTypeEnum.PLAYER_CREATED, data: { name: "E" } },
      { time: 6, stream: "f", type: EventTypeEnum.PLAYER_CREATED, data: { name: "F" } },
    ];
    const pairs: [string, string][] = [
      ["a", "b"],
      ["a", "c"],
      ["a", "d"],
      ["a", "e"],
      ["a", "f"],
      ["b", "c"],
      ["b", "d"],
      ["b", "e"],
      ["b", "f"],
      ["c", "d"],
      ["c", "e"],
      ["c", "f"],
      ["d", "e"],
      ["d", "f"],
      ["e", "f"],
    ];
    let t = 100;
    for (let round = 0; round < 2; round++) {
      for (const [winner, loser] of pairs) {
        events.push(game(`g-${round}-${winner}-${loser}`, t++, winner, loser));
      }
    }
    // F upsets C three times.
    events.push(game("upset-1", 1000, "f", "c"));
    events.push(game("upset-2", 1001, "f", "c"));
    events.push(game("upset-3", 1002, "f", "c"));
    events.push(...sixRanked());

    const tt = new TennisTable({ events });
    tt.achievements.calculateAchievements();

    const dPodium = tt.achievements.getAchievements("d").filter((x) => x.type === "on-the-podium");
    expect(dPodium).toHaveLength(1);
    expect(dPodium[0].earnedAt).toBe(1002);
    // A, B and C already had podium before the upset.
    expect(tt.achievements.getAchievements("a").filter((x) => x.type === "on-the-podium")).toHaveLength(1);
    expect(tt.achievements.getAchievements("b").filter((x) => x.type === "on-the-podium")).toHaveLength(1);
    expect(tt.achievements.getAchievements("c").filter((x) => x.type === "on-the-podium")).toHaveLength(1);
    // E and F never reach top 3.
    expect(tt.achievements.getAchievements("e").filter((x) => x.type === "on-the-podium")).toHaveLength(0);
    expect(tt.achievements.getAchievements("f").filter((x) => x.type === "on-the-podium")).toHaveLength(0);
  });

  it("promotes a player to top 3 when a top-3 player is deactivated", () => {
    // 6 players in a double round-robin (30 games) with sixRanked().
    // Standings: A=1, B=2, C=3, D=4, E=5, F=6.
    // A, B, C earn podium during the setup. C is then deactivated —
    // leaving 5 ranked active players and shifting D into rank 3. D
    // should earn the podium at the time of the deactivation event.
    const events: EventType[] = [
      { time: 1, stream: "a", type: EventTypeEnum.PLAYER_CREATED, data: { name: "A" } },
      { time: 2, stream: "b", type: EventTypeEnum.PLAYER_CREATED, data: { name: "B" } },
      { time: 3, stream: "c", type: EventTypeEnum.PLAYER_CREATED, data: { name: "C" } },
      { time: 4, stream: "d", type: EventTypeEnum.PLAYER_CREATED, data: { name: "D" } },
      { time: 5, stream: "e", type: EventTypeEnum.PLAYER_CREATED, data: { name: "E" } },
      { time: 6, stream: "f", type: EventTypeEnum.PLAYER_CREATED, data: { name: "F" } },
    ];
    const pairs: [string, string][] = [
      ["a", "b"],
      ["a", "c"],
      ["a", "d"],
      ["a", "e"],
      ["a", "f"],
      ["b", "c"],
      ["b", "d"],
      ["b", "e"],
      ["b", "f"],
      ["c", "d"],
      ["c", "e"],
      ["c", "f"],
      ["d", "e"],
      ["d", "f"],
      ["e", "f"],
    ];
    let t = 100;
    for (let round = 0; round < 2; round++) {
      for (const [winner, loser] of pairs) {
        events.push(game(`g-${round}-${winner}-${loser}`, t++, winner, loser));
      }
    }
    events.push({
      time: 1000,
      stream: "c",
      type: EventTypeEnum.PLAYER_DEACTIVATED,
      data: null,
    });
    events.push(...sixRanked());

    const tt = new TennisTable({ events });
    tt.achievements.calculateAchievements();

    // A, B, C earned the podium during the setup.
    expect(tt.achievements.getAchievements("a").filter((x) => x.type === "on-the-podium")).toHaveLength(1);
    expect(tt.achievements.getAchievements("b").filter((x) => x.type === "on-the-podium")).toHaveLength(1);
    expect(tt.achievements.getAchievements("c").filter((x) => x.type === "on-the-podium")).toHaveLength(1);
    // D was promoted to rank 3 by the deactivation and earns the badge.
    const dPodium = tt.achievements.getAchievements("d").filter((x) => x.type === "on-the-podium");
    expect(dPodium).toHaveLength(1);
    expect(dPodium[0].earnedAt).toBe(1000);
    // E and F never end in top 3.
    expect(tt.achievements.getAchievements("e").filter((x) => x.type === "on-the-podium")).toHaveLength(0);
    expect(tt.achievements.getAchievements("f").filter((x) => x.type === "on-the-podium")).toHaveLength(0);
  });

  it("excludes deactivated players from the ranked count", () => {
    // Same 5-player setup but E is deactivated before any games are
    // played. E has a PLAYER_RANKED event but is not active, so only 4
    // ranked players are active. 4 < 5, so nobody earns the badge.
    const deactivateE: EventType = {
      time: 50,
      stream: "e",
      type: EventTypeEnum.PLAYER_DEACTIVATED,
      data: null,
    };

    const tt = new TennisTable({
      events: [...fivePlayerSetup(), deactivateE].sort((a, b) => a.time - b.time),
    });
    tt.achievements.calculateAchievements();

    for (const id of ["a", "b", "c", "d", "e"]) {
      expect(tt.achievements.getAchievements(id).filter((x) => x.type === "on-the-podium")).toHaveLength(0);
    }
  });
});

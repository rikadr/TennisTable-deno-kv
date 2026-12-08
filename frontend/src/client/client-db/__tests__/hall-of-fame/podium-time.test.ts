import { TennisTable } from "../../tennis-table";
import { EventType, EventTypeEnum } from "../../event-store/event-types";

const ONE_DAY = 24 * 60 * 60 * 1000;

describe("Hall of Fame podium time", () => {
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

  // 5-player double round-robin (20 games). Times 100..119. A, B, C and D are
  // ranked before the games. E is ranked at 113 with a low start Elo, so 5
  // players are ranked from 113. The final standings are A=1, B=2, C=3, D=4, E=5.
  const fivePlayerSetup = (): EventType[] => {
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
    events.push(ranked("a", 50), ranked("b", 50), ranked("c", 50), ranked("d", 50), ranked("e", 113, 900));
    return events;
  };

  it("gives no podium time when no player is ranked", () => {
    const events: EventType[] = [
      { time: 1, stream: "a", type: EventTypeEnum.PLAYER_CREATED, data: { name: "A" } },
      { time: 2, stream: "b", type: EventTypeEnum.PLAYER_CREATED, data: { name: "B" } },
      game("g1", 100, "a", "b"),
      game("g2", 100 + 30 * ONE_DAY, "a", "b"),
    ];

    const tt = new TennisTable({ events });
    const a = tt.hallOfFame.getScoreForAnyPlayer("a")?.score.podiumTime;
    expect(a?.score).toBe(0);
    expect(a?.rank1Days).toBe(0);
    expect(a?.rank2to3Days).toBe(0);
    expect(a?.rank4to5Days).toBe(0);
  });

  it("counts a ranking that is earlier than the creation of the player", () => {
    // The players are created at times 1 to 5, and E is ranked at time 0
    const setup = fivePlayerSetup().map((event) =>
      event.type === EventTypeEnum.PLAYER_RANKED && event.stream === "e"
        ? { ...event, data: { ...event.data, rankedAt: 0 } }
        : event,
    );
    const events = [...setup, game("ping", 119 + 10 * ONE_DAY, "d", "e")];

    const tt = new TennisTable({ events });

    expect(tt.hallOfFame.getScoreForAnyPlayer("a")?.score.podiumTime.rank1Days).toBeGreaterThan(0);
  });

  it("scores 1.5 pt per day at #1, 1 pt per day at #2-3 and 0.5 pt per day at #4-5", () => {
    const setup = fivePlayerSetup();
    const lastSetupTime = 119; // last game time in the round-robin
    const futureTime = lastSetupTime + 10 * ONE_DAY;
    // A pings-the-clock game between D and E far in the future. This
    // doesn't change the top 5 order (A, B, C, D, E) but advances time by
    // 10 days.
    const events = [...setup, game("ping", futureTime, "d", "e")];

    const tt = new TennisTable({ events });
    const a = tt.hallOfFame.getScoreForAnyPlayer("a")?.score.podiumTime;
    const b = tt.hallOfFame.getScoreForAnyPlayer("b")?.score.podiumTime;
    const c = tt.hallOfFame.getScoreForAnyPlayer("c")?.score.podiumTime;
    const d = tt.hallOfFame.getScoreForAnyPlayer("d")?.score.podiumTime;
    const e = tt.hallOfFame.getScoreForAnyPlayer("e")?.score.podiumTime;

    // The podium activates at t=113 (when E becomes ranked, all in day 0)
    // and runs until the ping at day 10 + tiny offset, so days [0..10] = 11.
    expect(a?.rank1Days).toBe(11);
    expect(a?.score).toBe(16.5);
    expect(b?.rank2to3Days).toBe(11);
    expect(b?.score).toBe(11);
    expect(c?.rank2to3Days).toBe(11);
    expect(c?.score).toBe(11);
    expect(d?.rank4to5Days).toBe(11);
    expect(d?.score).toBe(5.5);
    expect(e?.rank4to5Days).toBe(11);
    expect(e?.score).toBe(5.5);
  });

  it("freezes the podium clock when a deactivation drops the ranked count below 5", () => {
    const setup = fivePlayerSetup();
    const lastSetupTime = 119;
    // C retires 5 days after setup ends. After C is gone only 4 players
    // are ranked, so the podium clock should stop until the count is back
    // up to 5 (which never happens in this test).
    const retireTime = lastSetupTime + 5 * ONE_DAY;
    const futureTime = lastSetupTime + 15 * ONE_DAY;
    const events: EventType[] = [
      ...setup,
      { time: retireTime, stream: "c", type: EventTypeEnum.PLAYER_DEACTIVATED, data: null },
      game("ping", futureTime, "a", "d"),
    ];

    const tt = new TennisTable({ events });
    const a = tt.hallOfFame.getScoreForAnyPlayer("a")?.score.podiumTime;
    const b = tt.hallOfFame.getScoreForAnyPlayer("b")?.score.podiumTime;
    const c = tt.hallOfFame.getScoreForAnyPlayer("c")?.score.podiumTime;
    const d = tt.hallOfFame.getScoreForAnyPlayer("d")?.score.podiumTime;

    // Podium runs from t=113 (day 0) until C's retirement at day 5 + tiny,
    // so days [0..5] = 6 calendar days each at their respective ranks.
    expect(a?.rank1Days).toBe(6);
    expect(a?.score).toBe(9);
    expect(b?.rank2to3Days).toBe(6);
    expect(b?.score).toBe(6);
    expect(c?.rank2to3Days).toBe(6);
    expect(c?.score).toBe(6);
    // D earns only the 6 days at #4 before C retires — the ranked count
    // drops to 4 the moment C retires, which stops the clock.
    expect(d?.rank4to5Days).toBe(6);
    expect(d?.score).toBe(3);
  });

  it("does not accumulate podium time until 5 players are ranked", () => {
    // Only A and B are ranked and play. The league has fewer than 5 ranked
    // players, so no podium time is earned.
    const events: EventType[] = [
      { time: 1, stream: "a", type: EventTypeEnum.PLAYER_CREATED, data: { name: "A" } },
      { time: 2, stream: "b", type: EventTypeEnum.PLAYER_CREATED, data: { name: "B" } },
      ranked("a", 50),
      ranked("b", 50),
    ];
    for (let i = 0; i < 5; i++) {
      events.push(game(`g${i}`, 100 + i, "a", "b"));
    }
    const lastTime = 104;
    events.push(game("ping", lastTime + 10 * ONE_DAY, "a", "b"));

    const tt = new TennisTable({ events });
    expect(tt.hallOfFame.getScoreForAnyPlayer("a")?.score.podiumTime.score).toBe(0);
    expect(tt.hallOfFame.getScoreForAnyPlayer("b")?.score.podiumTime.score).toBe(0);
  });

  it("does not credit podium time earned before the 5th player became ranked", () => {
    // A, B, C and D are ranked and play a round-robin. Then a 10-day gap
    // with no games. E joins late, plays 5 games and is ranked at the time
    // of the 5th game. The podium clock starts only when E is ranked.
    const events: EventType[] = [
      { time: 1, stream: "a", type: EventTypeEnum.PLAYER_CREATED, data: { name: "A" } },
      { time: 2, stream: "b", type: EventTypeEnum.PLAYER_CREATED, data: { name: "B" } },
      { time: 3, stream: "c", type: EventTypeEnum.PLAYER_CREATED, data: { name: "C" } },
      { time: 4, stream: "d", type: EventTypeEnum.PLAYER_CREATED, data: { name: "D" } },
      { time: 5, stream: "e", type: EventTypeEnum.PLAYER_CREATED, data: { name: "E" } },
      ranked("a", 50),
      ranked("b", 50),
      ranked("c", 50),
      ranked("d", 50),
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
        events.push(game(`rr-${round}-${winner}-${loser}`, t++, winner, loser));
      }
    }
    // A 10-day idle stretch: A, B, C, D are all ranked but only 4 of them,
    // so no podium time should accrue.
    const idleGap = 10 * ONE_DAY;
    let tE = t + idleGap;
    // E plays 5 games against A and is ranked at the time of the 5th game.
    for (let i = 0; i < 5; i++) {
      events.push(game(`e-${i}`, tE++, "a", "e"));
    }
    events.push(ranked("e", tE - 1));
    // Ping the clock 10 days after E is ranked.
    events.push(game("ping", tE + 10 * ONE_DAY, "a", "b"));

    const tt = new TennisTable({ events });
    const a = tt.hallOfFame.getScoreForAnyPlayer("a")?.score.podiumTime;
    // Podium starts at day 10 (when E becomes ranked) and runs to day 20
    // + tiny (the ping) = days [10..20] = 11 calendar days at rank 1.
    // No credit for the 10-day idle stretch where only 4 players ranked.
    expect(a?.rank1Days).toBe(11);
  });

  it("re-opens the podium when a deactivated player is brought back", () => {
    // After the 5-player setup, all 5 are ranked and A,B,C are on the podium.
    // C retires after 5 days, dropping the ranked count to 4 and freezing
    // the podium. 5 days later C is reactivated, restoring 5 ranked players
    // and re-opening the podium. Another 5 days pass before a ping.
    const setup = fivePlayerSetup();
    const lastSetupTime = 119;
    const retireTime = lastSetupTime + 5 * ONE_DAY;
    const reactivateTime = lastSetupTime + 10 * ONE_DAY;
    const futureTime = lastSetupTime + 15 * ONE_DAY;
    const events: EventType[] = [
      ...setup,
      { time: retireTime, stream: "c", type: EventTypeEnum.PLAYER_DEACTIVATED, data: null },
      { time: reactivateTime, stream: "c", type: EventTypeEnum.PLAYER_REACTIVATED, data: null },
      game("ping", futureTime, "a", "d"),
    ];

    const tt = new TennisTable({ events });
    const a = tt.hallOfFame.getScoreForAnyPlayer("a")?.score.podiumTime;
    const c = tt.hallOfFame.getScoreForAnyPlayer("c")?.score.podiumTime;

    // A is on the podium across days [0..5] (before retire) and
    // [10..15] (after reactivate) = 12 unique days.
    expect(a?.rank1Days).toBe(12);
    // C is back at #3 across days [10..15] after reactivation = 6 days,
    // plus the 6 days [0..5] before retirement = 12 unique days.
    expect(c?.rank2to3Days).toBe(12);
  });
});

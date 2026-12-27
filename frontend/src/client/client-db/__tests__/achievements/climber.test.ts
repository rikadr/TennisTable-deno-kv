import { rankAtGameCount, rankFromStart } from "../../test-utils/ranking-test-utils";
import { TennisTable } from "../../tennis-table";
import { EventType, EventTypeEnum } from "../../event-store/event-types";

// Climber fires once when a ranked player's current Elo is at least 300
// above their all-time low. The low starts at the start Elo when the
// player becomes ranked (PLAYER_RANKED) and only moves down.

describe("Climber Achievement", () => {
  const createPlayer = (id: string, time: number): EventType => ({
    time,
    stream: id,
    type: EventTypeEnum.PLAYER_CREATED,
    data: { name: id },
  });

  const game = (id: string, time: number, winner: string, loser: string): EventType => ({
    time,
    stream: id,
    type: EventTypeEnum.GAME_CREATED,
    data: { playedAt: time, winner, loser },
  });

  // With rankFromStart, A starts at 1000 and loses 5 games against new
  // opponents (low ~927). Then A wins `winCount` games against more new
  // opponents. With 30 wins, A gets to ~1257 Elo (~+330 from the low).
  const buildClimb = (winCount: number): EventType[] => {
    const events: EventType[] = [createPlayer("a", 1)];
    let t = 100;
    for (let i = 0; i < 5; i++) {
      events.push(createPlayer(`L${i}`, 10 + i));
      events.push(game(`gL${i}`, t++, `L${i}`, "a"));
    }
    for (let i = 0; i < winCount; i++) {
      events.push(createPlayer(`W${i}`, 1000 + i));
      events.push(game(`gW${i}`, t++, "a", `W${i}`));
    }
    return events;
  };

  it("awards Climber after climbing 300 Elo from the all-time low", () => {
    const tt = new TennisTable({ events: rankFromStart(buildClimb(30)) });
    tt.achievements.calculateAchievements();

    const climber = tt.achievements.getAchievements("a").filter((x) => x.type === "climber");
    expect(climber).toHaveLength(1);
  });

  it("does NOT fire when the climb is less than 300 Elo", () => {
    const tt = new TennisTable({ events: rankFromStart(buildClimb(10)) });
    tt.achievements.calculateAchievements();

    expect(tt.achievements.getAchievements("a").filter((x) => x.type === "climber")).toHaveLength(0);
  });

  it("does NOT fire for players who never became ranked", () => {
    // Only 4 games. A player is ranked at the 5th game, so A is never ranked.
    const events: EventType[] = [createPlayer("a", 1), createPlayer("b", 2)];
    for (let i = 0; i < 4; i++) {
      events.push(game(`g${i}`, 100 + i, "a", "b"));
    }

    const tt = new TennisTable({ events: rankAtGameCount(events, 5) });
    tt.achievements.calculateAchievements();

    expect(tt.achievements.getAchievements("a").filter((x) => x.type === "climber")).toHaveLength(0);
  });

  it("tracks current progression as (current Elo − all-time low)", () => {
    const tt = new TennisTable({ events: rankFromStart(buildClimb(10)) });
    tt.achievements.calculateAchievements();

    const progression = tt.achievements.getPlayerProgression("a");
    expect(progression.climber.target).toBe(300);
    expect(progression.climber.current).toBeGreaterThan(0);
    expect(progression.climber.current).toBeLessThan(300);
    expect(progression.climber.earned).toBe(0);
  });

  it("progression is 0 for a player who is never ranked", () => {
    // Only 4 games. A player is ranked at the 5th game, so A is never ranked and has no low.
    const events: EventType[] = [createPlayer("a", 1), createPlayer("b", 2)];
    for (let i = 0; i < 4; i++) {
      events.push(game(`g${i}`, 100 + i, "a", "b"));
    }

    const tt = new TennisTable({ events: rankAtGameCount(events, 5) });
    tt.achievements.calculateAchievements();

    expect(tt.achievements.getPlayerProgression("a").climber.current).toBe(0);
  });

  it("all-time low updates downward when a ranked player drops below it", () => {
    // A is ranked from the start at 1000. A wins 5 games (~1073), then
    // loses 5 games and drops below 1000. The low must be the Elo after
    // the losses, not the start Elo.
    const events: EventType[] = [createPlayer("a", 1)];
    let t = 100;
    for (let i = 0; i < 5; i++) {
      events.push(createPlayer(`W${i}`, 10 + i));
      events.push(game(`gW${i}`, t++, "a", `W${i}`));
    }
    for (let i = 0; i < 5; i++) {
      events.push(createPlayer(`L${i}`, 200 + i));
      events.push(game(`gL${i}`, t++, `L${i}`, "a"));
    }
    // After this, A should be roughly back near 1000.

    const tt = new TennisTable({ events: rankFromStart(events) });
    tt.achievements.calculateAchievements();

    const summary = tt.achievements.getPlayerProgression("a");
    // The low moved down below the start Elo, so the difference between
    // the current Elo and the low is small.
    expect(summary.climber.current).toBeLessThan(20);
  });

  it("is only awarded once even if the player drops and climbs again", () => {
    // 30 wins → award. Then A loses many games (drops below) and wins
    // back up. The single award persists.
    const events: EventType[] = [...buildClimb(30)];
    let t = 10_000;
    for (let i = 0; i < 20; i++) {
      events.push(createPlayer(`drop-${i}`, 5000 + i));
      events.push(game(`gd${i}`, t++, `drop-${i}`, "a"));
    }
    for (let i = 0; i < 20; i++) {
      events.push(createPlayer(`climb-${i}`, 6000 + i));
      events.push(game(`gc${i}`, t++, "a", `climb-${i}`));
    }

    const tt = new TennisTable({ events: rankFromStart(events) });
    tt.achievements.calculateAchievements();

    expect(tt.achievements.getAchievements("a").filter((x) => x.type === "climber")).toHaveLength(1);
  });

  it("progression persists for a deactivated player who earned the achievement", () => {
    const events: EventType[] = [
      ...buildClimb(30),
      {
        time: 50_000,
        stream: "a",
        type: EventTypeEnum.PLAYER_DEACTIVATED,
        data: null,
      },
    ];

    const tt = new TennisTable({ events: rankFromStart(events) });
    tt.achievements.calculateAchievements();

    const progression = tt.achievements.getPlayerProgression("a");
    expect(progression.climber.earned).toBe(1);
    expect(progression.climber.current).toBeGreaterThanOrEqual(300);
  });
});

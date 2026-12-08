import { EventTypeEnum, PlayerRanked, RANKING_RULES_STREAM, RankingRulesSet } from "../../event-store/event-types";
import { RankingProjector } from "../../event-store/projectors/ranking-projector";
import { expectInvalid } from "../../event-store/projectors/validator-test-utils";

function ranked(time: number, stream: string, data: Partial<PlayerRanked["data"]> = {}): PlayerRanked {
  return {
    time,
    stream,
    type: EventTypeEnum.PLAYER_RANKED,
    data: { rankedAt: 100, startElo: 900, source: "auto", ...data },
  };
}

function rules(time: number, data: Partial<RankingRulesSet["data"]> = {}): RankingRulesSet {
  return {
    time,
    stream: RANKING_RULES_STREAM,
    type: EventTypeEnum.RANKING_RULES_SET,
    data: { minOpponents: 5, minGames: 10, minGamesWithPoints: 5, ...data },
  };
}

describe("RankingProjector rankings", () => {
  it("keeps the first auto event of a player", () => {
    const projector = new RankingProjector();
    projector.rankPlayer(ranked(1, "a", { startElo: 900 }));
    projector.rankPlayer(ranked(2, "a", { startElo: 1100 }));
    expect(projector.getRanking("a")?.startElo).toBe(900);
  });

  it("lets the latest admin event replace an auto event and an earlier admin event", () => {
    const projector = new RankingProjector();
    projector.rankPlayer(ranked(1, "a", { startElo: 900 }));
    projector.rankPlayer(ranked(2, "a", { startElo: 1100, source: "admin" }));
    projector.rankPlayer(ranked(3, "a", { startElo: 700, rankedAt: 50, source: "admin" }));
    projector.rankPlayer(ranked(4, "a", { startElo: 1500 }));
    expect(projector.getRanking("a")).toEqual({
      playerId: "a",
      rankedAt: 50,
      startElo: 700,
      source: "admin",
      setAt: 3,
    });
  });

  it("rejects an auto event for a ranked player, but accepts an admin event", () => {
    const projector = new RankingProjector();
    projector.rankPlayer(ranked(1, "a"));
    expectInvalid(projector.validateRankPlayer(ranked(2, "a"), true));
    expect(projector.validateRankPlayer(ranked(2, "a", { source: "admin" }), true)).toEqual({ valid: true });
  });

  it("rejects an event for a missing player, a start Elo that is not whole and a missing time", () => {
    const projector = new RankingProjector();
    expectInvalid(projector.validateRankPlayer(ranked(1, "a"), false));
    expectInvalid(projector.validateRankPlayer(ranked(1, "a", { startElo: 900.5 }), true));
    expectInvalid(projector.validateRankPlayer(ranked(1, "a", { rankedAt: 0 }), true));
  });

  it("accepts a negative start Elo", () => {
    const projector = new RankingProjector();
    expect(projector.validateRankPlayer(ranked(1, "a", { startElo: -350 }), true)).toEqual({ valid: true });
  });
});

describe("RankingProjector rules", () => {
  it("has no rules before the first event, then keeps the latest", () => {
    const projector = new RankingProjector();
    expect(projector.rules).toBeUndefined();
    projector.setRules(rules(1));
    projector.setRules(rules(2, { minGames: 20 }));
    expect(projector.rules).toEqual({ minOpponents: 5, minGames: 20, minGamesWithPoints: 5, setAt: 2 });
  });

  it("validates the values", () => {
    const projector = new RankingProjector();
    expect(projector.validateSetRules(rules(1))).toEqual({ valid: true });
    expect(projector.validateSetRules(rules(1, { minGamesWithPoints: 0 }))).toEqual({ valid: true });
    expectInvalid(projector.validateSetRules(rules(1, { minOpponents: 0 })));
    expectInvalid(projector.validateSetRules(rules(1, { minGames: 2.5 })));
    expectInvalid(projector.validateSetRules(rules(1, { minGamesWithPoints: 11 })));
    expectInvalid(projector.validateSetRules(rules(1, { minOpponents: 11 })));
    expectInvalid(projector.validateSetRules({ ...rules(1), stream: "other" }));
  });
});

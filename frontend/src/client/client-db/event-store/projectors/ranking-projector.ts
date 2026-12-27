import { PlayerRanked, RANKING_RULES_STREAM, RankingRulesSet } from "../event-types";
import { ValidatorResponse } from "./validator-types";

export type PlayerRanking = {
  playerId: string;
  rankedAt: number;
  startElo: number;
  source: "auto" | "admin";
  /** The time of the event that set these values */
  setAt: number;
};

export type RankingRules = RankingRulesSet["data"] & {
  /** The time of the event that set these rules */
  setAt: number;
};

export class RankingProjector {
  #rankings = new Map<string, PlayerRanking>();
  #rules: RankingRules | undefined;

  /** The ranking that counts for each player: the latest admin event, else the first auto event */
  get rankings(): PlayerRanking[] {
    return Array.from(this.#rankings.values());
  }

  getRanking(playerId: string): PlayerRanking | undefined {
    return this.#rankings.get(playerId);
  }

  /** The latest rules, or undefined when no rules are set */
  get rules(): RankingRules | undefined {
    return this.#rules;
  }

  rankPlayer(event: PlayerRanked) {
    const existing = this.#rankings.get(event.stream);
    if (event.data.source === "auto" && existing !== undefined) return;
    this.#rankings.set(event.stream, {
      playerId: event.stream,
      rankedAt: event.data.rankedAt,
      startElo: event.data.startElo,
      source: event.data.source,
      setAt: event.time,
    });
  }

  validateRankPlayer(event: PlayerRanked, playerExists: boolean): ValidatorResponse {
    if (!playerExists) {
      return { valid: false, message: "Player does not exist" };
    }
    if (event.data.source !== "auto" && event.data.source !== "admin") {
      return { valid: false, message: "Source must be auto or admin" };
    }
    if (event.data.source === "auto" && this.#rankings.has(event.stream)) {
      return { valid: false, message: "Player is already ranked" };
    }
    if (!Number.isFinite(event.data.rankedAt) || event.data.rankedAt <= 0) {
      return { valid: false, message: "Ranked at must be a time" };
    }
    if (!Number.isInteger(event.data.startElo)) {
      return { valid: false, message: "Start Elo must be a whole number" };
    }
    return { valid: true };
  }

  setRules(event: RankingRulesSet) {
    this.#rules = { ...event.data, setAt: event.time };
  }

  validateSetRules(event: RankingRulesSet): ValidatorResponse {
    if (event.stream !== RANKING_RULES_STREAM) {
      return { valid: false, message: `Stream must be ${RANKING_RULES_STREAM}` };
    }
    const { minOpponents, minGames, minGamesWithPoints } = event.data;
    for (const [name, value] of [
      ["Opponents", minOpponents],
      ["Games", minGames],
      ["Games with points", minGamesWithPoints],
    ] as const) {
      if (!Number.isInteger(value) || value < 0) {
        return { valid: false, message: `${name} must be a whole number of 0 or more` };
      }
    }
    if (minOpponents < 1) {
      return { valid: false, message: "Opponents must be 1 or more" };
    }
    if (minGamesWithPoints > minGames) {
      return { valid: false, message: "Games with points cannot be more than games" };
    }
    if (minOpponents > minGames) {
      return { valid: false, message: "Opponents cannot be more than games" };
    }
    return { valid: true };
  }
}

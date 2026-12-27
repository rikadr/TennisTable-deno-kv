import { RankingStarts } from "../elo";
import { RankingRules } from "../event-store/projectors/ranking-projector";
import { TennisTable } from "../tennis-table";
import {
  ComputedRanking,
  computeRankings,
  effectiveMinOpponents,
  RankingProgress,
  RankingRequirements,
  RankingResult,
} from "./ranking-engine";

export type PlayerRankingProgress = {
  progress: RankingProgress;
  /** The rules for the player, with the opponents requirement capped to the other players who have played */
  requirements: RankingRequirements;
};

/** The ranked state of the players, from the PLAYER_RANKED and RANKING_RULES_SET events */
export class Ranking {
  #parent: TennisTable;
  #starts: RankingStarts | undefined;
  #withRules: RankingResult | undefined;

  constructor(parent: TennisTable) {
    this.#parent = parent;
  }

  /** The rankedAt and startElo of each player with a PLAYER_RANKED event. The Elo calculation uses only these */
  get starts(): RankingStarts {
    if (this.#starts === undefined) {
      this.#starts = new Map(
        this.#parent.eventStore.rankingProjector.rankings.map((ranking) => [
          ranking.playerId,
          { rankedAt: ranking.rankedAt, startElo: ranking.startElo },
        ]),
      );
    }
    return this.#starts;
  }

  get rules(): RankingRules | undefined {
    return this.#parent.eventStore.rankingProjector.rules;
  }

  /** A player is ranked when the player has a PLAYER_RANKED event. A ranked player stays ranked */
  isRanked(playerId: string): boolean {
    return this.starts.has(playerId);
  }

  /** True when the player is ranked in the state after all games at the time */
  isRankedAt(playerId: string, time: number): boolean {
    const start = this.starts.get(playerId);
    return start !== undefined && start.rankedAt <= time;
  }

  /** The starts of the players who are ranked at the time */
  startsAt(time: number): RankingStarts {
    return new Map([...this.starts].filter(([, start]) => start.rankedAt <= time));
  }

  rankedAt(playerId: string): number | undefined {
    return this.starts.get(playerId)?.rankedAt;
  }

  /** The latest rules, with the opponents requirement capped to the other players who have played */
  getRequirements(): RankingRequirements | undefined {
    const rules = this.rules;
    if (!rules) return undefined;
    return {
      minOpponents: effectiveMinOpponents(rules, this.#resultWithRules().progress.size),
      minGames: rules.minGames,
      minGamesWithPoints: rules.minGamesWithPoints,
    };
  }

  /** The progress of a player toward the latest rules, or undefined when no rules are set */
  getProgress(playerId: string): PlayerRankingProgress | undefined {
    const requirements = this.getRequirements();
    if (!requirements) return undefined;
    return {
      progress: this.#resultWithRules().progress.get(playerId) ?? { opponents: 0, games: 0, gamesWithPoints: 0 },
      requirements,
    };
  }

  /** The players who meet the latest rules but have no PLAYER_RANKED event, with the values for an auto event */
  getPendingRankings(): ComputedRanking[] {
    if (!this.rules) return [];
    return [...this.#resultWithRules().rankings.values()].filter((ranking) => ranking.origin === "calculated");
  }

  #resultWithRules(): RankingResult {
    if (this.#withRules === undefined) {
      this.#withRules = computeRankings({
        games: this.#parent.games,
        rankingEvents: this.#parent.eventStore.rankingProjector.rankings,
        rules: this.rules,
      });
    }
    return this.#withRules;
  }
}

import { GameScore } from "./event-store/event-types";

export type PlayerSummary = {
  id: string;
  name: string;
  elo: number;
  wins: number;
  loss: number;
  games: {
    time: number;
    result?: "win" | "loss";
    oponent?: string;
    /** INITIAL_ELO with no meaning while `ranked` is false */
    eloAfterGame: number;
    /** True when the player is ranked at the game. A game moves points only when both players are ranked */
    ranked: boolean;
    pointsDiff: number;
    score?: GameScore["data"];
  }[];
};

export type LeaderboardDTO = {
  rankedPlayers: (PlayerSummary & { rank: number })[];
  unrankedPlayers: PlayerSummary[];
};

export type PlayerComparison = {
  allPlayers: string[];
  graphData: Record<string, number>[];
};

import { AchievementsSnapshot } from "../achievements";
import { EventType } from "../event-store/event-types";
import {
  ExpectedScoreChange,
  expectedScoreChangeAroundGame,
  HallOfFameChange,
  hallOfFameChangeAroundGame,
  statesAroundGame,
} from "../game-standings";
import { HallOfFameHistoryResult } from "../hall-of-fame-history";
import { PredictionHistoryEntry } from "../predictions-history";
import { ExpectedLeaderboard } from "../simulations";
import { TennisTable } from "../tennis-table";
import { TournamentPredictionResult } from "../tournaments/prediction";
import { TournamentStagePredictionResult } from "../tournaments/stage-prediction";
import { WhrConfig, WhrResult } from "../whr";
import { WrappedHallOfFame } from "../wrapped";
import { setTenant, TenantConfig } from "../../tenant/tenant";

export type WorkerMessage =
  | { type: "set-tenant"; data: { tenant: TenantConfig | undefined } }
  | {
      type: "start-expected-leaderboard";
      data: {
        events: EventType[];
        referenceTime?: number;
        includePlayerId?: string;
      };
    }
  | { type: "expected-leaderboard-result"; data: { result: ExpectedLeaderboard } }
  | { type: "start-simulating-elo-over-time"; data: { playerId: string; events: EventType[] } }
  | { type: "simulated-elo-delivery"; data: { elements: { elo: number; time: number }[]; progress: number } }
  | { type: "done-with-simulation" }
  | {
      type: "start-tournament-prediction";
      data: { tournamentId: string; events: EventType[]; numSimulations?: number };
    }
  | { type: "tournament-prediction-times"; data: { times: number[]; progress: number } }
  | { type: "tournament-prediction-data"; data: { result: TournamentPredictionResult; progress: number } }
  | { type: "tournament-prediction-complete" }
  | {
      type: "start-tournament-stage-prediction";
      data: { tournamentId: string; events: EventType[]; numSimulations?: number };
    }
  | { type: "tournament-stage-prediction-data"; data: { result: TournamentStagePredictionResult; done: boolean } }
  | { type: "start-predictions-history"; data: { playerId: string; events: EventType[] } }
  | { type: "predictions-history-times"; data: { times: number[] } }
  | { type: "predictions-history-entries"; data: { entries: PredictionHistoryEntry[]; done: boolean } }
  | { type: "start-whr"; data: { events: EventType[]; config?: Partial<WhrConfig> } }
  | { type: "whr-progress"; data: { progress: number } }
  | { type: "whr-result"; data: { result: WhrResult } }
  | {
      type: "start-hall-of-fame-history";
      data: { playerId: string; events: EventType[]; now: number };
    }
  | { type: "hall-of-fame-history-progress"; data: { progress: number } }
  | { type: "hall-of-fame-history-result"; data: { result: HallOfFameHistoryResult } }
  | {
      type: "start-game-score-changes";
      data: { events: EventType[]; playedAt: number; playerIds: string[] };
    }
  | { type: "game-expected-score-change-result"; data: { playedAt: number; changes: ExpectedScoreChange[] } }
  | { type: "game-hall-of-fame-change-result"; data: { playedAt: number; changes: HallOfFameChange[] } }
  | { type: "start-achievements"; data: { events: EventType[]; referenceTime?: number } }
  | { type: "achievements-result"; data: { snapshot: AchievementsSnapshot } }
  | { type: "start-wrapped"; data: { events: EventType[]; playerId: string; year: number; now: number } }
  | {
      type: "wrapped-result";
      data: {
        playerId: string;
        year: number;
        winChances: [playedAt: number, winChance: number][];
        hallOfFame: WrappedHallOfFame | undefined;
      };
    };

// eslint-disable-next-line no-restricted-globals
const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.addEventListener("message", (event) => {
  handleWorkerMessage(event.data as WorkerMessage);
});

function handleWorkerMessage(message: WorkerMessage) {
  switch (message.type) {
    case "set-tenant":
      setTenant(message.data.tenant);
      break;
    case "start-achievements": {
      const { events, referenceTime } = message.data;
      const snapshot = new TennisTable({ events, referenceTime }).achievements.toSnapshot();
      postWorkerMessage({ type: "achievements-result", data: { snapshot } });
      break;
    }
    case "start-expected-leaderboard": {
      const tennisTableForLeaderboard = new TennisTable({
        events: message.data.events,
        referenceTime: message.data.referenceTime,
      });
      const result = tennisTableForLeaderboard.simulations.expectedLeaderBoard(message.data.includePlayerId);
      postWorkerMessage({ type: "expected-leaderboard-result", data: { result } });
      break;
    }

    case "start-simulating-elo-over-time": {
      const tennisTable = new TennisTable({ events: message.data.events });
      tennisTable.simulations.expectedPlayerEloOverTime(message.data.playerId, (data) =>
        postWorkerMessage({ type: "simulated-elo-delivery", data }),
      );
      // The simulation is synchronous and messages arrive in order, so all deliveries come before this
      postWorkerMessage({ type: "done-with-simulation" });
      break;
    }

    case "start-tournament-prediction":
      const tennisTableForTournament = new TennisTable({ events: message.data.events });
      tennisTableForTournament.tournaments.tournamentPrediction.predictTournament(
        message.data.tournamentId,
        (data) => {
          if (data.simulationTimes) {
            postWorkerMessage({
              type: "tournament-prediction-times",
              data: { times: data.simulationTimes, progress: data.progress },
            });
          } else if (data.data) {
            postWorkerMessage({
              type: "tournament-prediction-data",
              data: { result: data.data, progress: data.progress },
            });
          }
        },
        message.data.numSimulations,
      );
      setTimeout(() => postWorkerMessage({ type: "tournament-prediction-complete" }), 1000);
      break;

    case "start-tournament-stage-prediction": {
      const tennisTableForStages = new TennisTable({ events: message.data.events });
      const result = tennisTableForStages.tournaments.stagePrediction.predictStages(
        message.data.tournamentId,
        message.data.numSimulations,
        (partial) =>
          postWorkerMessage({ type: "tournament-stage-prediction-data", data: { result: partial, done: false } }),
      );
      postWorkerMessage({ type: "tournament-stage-prediction-data", data: { result, done: true } });
      break;
    }

    case "start-predictions-history": {
      const tennisTableForHistory = new TennisTable({ events: message.data.events });
      // Send the entries in batches, so the chart fills in progressively without a render for each entry.
      // The first entry goes at once, so the page shows the current prediction as soon as possible
      let batch: PredictionHistoryEntry[] = [];
      let lastSent = 0;
      tennisTableForHistory.predictionsHistory.computeHistoryForPlayer(message.data.playerId, {
        onTimes: (times) => postWorkerMessage({ type: "predictions-history-times", data: { times } }),
        onEntry: (entry) => {
          batch.push(entry);
          if (Date.now() - lastSent < HISTORY_BATCH_MS) return;
          postWorkerMessage({ type: "predictions-history-entries", data: { entries: batch, done: false } });
          batch = [];
          lastSent = Date.now();
        },
      });
      postWorkerMessage({ type: "predictions-history-entries", data: { entries: batch, done: true } });
      break;
    }

    case "start-hall-of-fame-history": {
      const tennisTableForHallOfFame = new TennisTable({ events: message.data.events });
      const result = tennisTableForHallOfFame.hallOfFameHistory.computeForPlayer(
        message.data.playerId,
        message.data.now,
        (progress) => postWorkerMessage({ type: "hall-of-fame-history-progress", data: { progress } }),
      );
      postWorkerMessage({ type: "hall-of-fame-history-result", data: { result } });
      break;
    }

    case "start-game-score-changes": {
      const { events, playedAt, playerIds } = message.data;
      const states = statesAroundGame(events, playedAt);
      // The expected scores take less time, so they go first.
      postWorkerMessage({
        type: "game-expected-score-change-result",
        data: { playedAt, changes: expectedScoreChangeAroundGame(states, playerIds) },
      });
      postWorkerMessage({
        type: "game-hall-of-fame-change-result",
        data: { playedAt, changes: hallOfFameChangeAroundGame(states, playerIds) },
      });
      break;
    }

    case "start-wrapped": {
      const { events, playerId, year, now } = message.data;
      const { winChances, hallOfFame } = new TennisTable({ events }).wrapped.computeWorkerData(playerId, year, now);
      postWorkerMessage({
        type: "wrapped-result",
        data: { playerId, year, winChances: [...winChances.entries()], hallOfFame },
      });
      break;
    }

    case "start-whr": {
      const tennisTableForWhr = new TennisTable({ events: message.data.events });
      const result = tennisTableForWhr.whr.compute(message.data.config, (progress) =>
        postWorkerMessage({ type: "whr-progress", data: { progress } }),
      );
      postWorkerMessage({ type: "whr-result", data: { result } });
      break;
    }
  }
}

/** The time between 2 batches of prediction history entries */
const HISTORY_BATCH_MS = 30;

function postWorkerMessage(message: WorkerMessage): void {
  scope.postMessage(message);
}

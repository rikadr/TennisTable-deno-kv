import { Leaderboard } from "./leaderboard";
import { PVP } from "./pvp";
import { Simulations } from "./simulations";
import { Tournaments } from "./tournaments/tournaments";
import { getClientConfig } from "../client-config/get-client-config";
import { EventType } from "./event-store/event-types";
import { EventStore } from "./event-store/event-store";
import { IndividualPoints } from "./individual-points";
import { LeaderboardChanges } from "./leaderboard-changes";
import { PlayerOponentDistribution } from "./playerOponentDistribution";
import { PlayerPairings } from "./player-pairings";
import { Achievements, AchievementsSource } from "./achievements";
import { Seasons } from "./seasons/seasons";
import { PredictionsHistory } from "./predictions-history";
import { Predictions } from "./predictions";
import { HallOfFame } from "./hall-of-fame";
import { HallOfFameHistory } from "./hall-of-fame-history";
import { Whr } from "./whr";
import { GameTags } from "./game-tags";
import { Wrapped } from "./wrapped";

export class TennisTable {
  // --------------------------------------------------------------------------
  // Data from db
  // --------------------------------------------------------------------------
  readonly events: EventType[];

  /** The moment this projection represents, or undefined for the live state.
   * Set when the app state is projected at a point in the past, so logic that
   * asks "has this happened yet" compares against that moment and not the
   * real clock. */
  readonly referenceTime: number | undefined;

  // --------------------------------------------------------------------------
  // Client configuration
  // --------------------------------------------------------------------------
  client = getClientConfig();

  // --------------------------------------------------------------------------
  // Event store logic
  // --------------------------------------------------------------------------

  eventStore: EventStore;

  // --------------------------------------------------------------------------
  // Business logic
  // --------------------------------------------------------------------------
  leaderboard: Leaderboard;
  leaderboardChanges: LeaderboardChanges;
  pvp: PVP;
  tournaments: Tournaments;
  simulations: Simulations;
  individualPoints: IndividualPoints;
  playerOponentDistribution: PlayerOponentDistribution;
  playerPairings: PlayerPairings;
  achievements: Achievements;
  seasons: Seasons;
  predictions: Predictions;
  predictionsHistory: PredictionsHistory;
  hallOfFame: HallOfFame;
  hallOfFameHistory: HallOfFameHistory;
  whr: Whr;
  gameTags: GameTags;
  wrapped: Wrapped;

  constructor(data: {
    events: EventType[];
    gameLimitForRankedOverride?: number;
    referenceTime?: number;
    achievements?: AchievementsSource;
  }) {
    this.events = data.events;
    this.referenceTime = data.referenceTime;
    if (data.gameLimitForRankedOverride !== undefined) {
      this.client.gameLimitForRanked = data.gameLimitForRankedOverride;
    }
    this.eventStore = new EventStore(this);

    this.leaderboard = new Leaderboard(this);
    this.leaderboardChanges = new LeaderboardChanges(this);
    this.pvp = new PVP(this);
    this.tournaments = new Tournaments(this);
    this.simulations = new Simulations(this);
    this.individualPoints = new IndividualPoints(this);
    this.playerOponentDistribution = new PlayerOponentDistribution(this);
    this.playerPairings = new PlayerPairings(this);
    this.achievements = new Achievements(this, data.achievements);
    this.seasons = new Seasons(this);
    this.predictions = new Predictions(this, data.referenceTime);
    this.predictionsHistory = new PredictionsHistory(this);
    this.hallOfFame = new HallOfFame(this);
    this.hallOfFameHistory = new HallOfFameHistory(this);
    this.whr = new Whr(this);
    this.gameTags = new GameTags(this);
    this.wrapped = new Wrapped(this);
  }

  /** Returns list of only active players */
  get players() {
    return this.eventStore.playersProjector.activePlayers;
  }
  /** Returns every player ever created, active and deactivated. Used for scoring
   * so deactivating a player does not retroactively change anyone's Elo. */
  get allPlayers() {
    return [...this.eventStore.playersProjector.activePlayers, ...this.eventStore.playersProjector.inactivePlayers];
  }
  get games() {
    return this.eventStore.gamesProjector.games;
  }

  playerName(id: string | undefined | null) {
    if (!id) return "⛔️No id⛔️";
    return this.eventStore.playersProjector.getPlayer(id)?.name ?? `⛔️${id}⛔️`;
  }
}

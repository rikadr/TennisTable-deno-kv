import { Elo } from "./elo";
import { compareRankOrder, RankTiebreaks } from "./ranking/rank-order";
import { MIN_RANKED_PLAYERS } from "./ranking/ranking-engine";
import { EventTypeEnum } from "./event-store/event-types";
import { TennisTable } from "./tennis-table";
import { TournamentBracket } from "./tournaments/bracket";

type PodiumRank = 1 | 2 | 3 | 4 | 5;

export type SeasonDetail = { rank: number; points: number };
export type TournamentDetail = { name: string; placement: string; points: number };

export type HallOfFameScoreBreakdown = {
  seasonPerformance: { score: number; seasons: SeasonDetail[] };
  achievementsEarned: { score: number; count: number };
  socialDiversity: { score: number; uniqueOpponents: number };
  tournamentProgression: { score: number; tournaments: TournamentDetail[] };
  longevity: { score: number; activeDays: number };
  experience: { score: number; gamesWon: number; gamesLost: number };
  dataVolume: {
    score: number;
    gamesWithSets: number;
    gamesWithPoints: number;
    liveTrackedGames: number;
    gamesWithBadSide: number;
  };
  peakElo: { score: number; peakElo: number };
  podiumTime: { score: number; rank1Days: number; rank2to3Days: number; rank4to5Days: number };
  total: number;
};

export type HallOfFameEntry = {
  playerId: string;
  playerName: string;
  score: HallOfFameScoreBreakdown;
};

export type HallOfFameFactorKey =
  | "seasonPerformance"
  | "achievementsEarned"
  | "socialDiversity"
  | "tournamentProgression"
  | "longevity"
  | "experience"
  | "dataVolume"
  | "peakElo"
  | "podiumTime";

export type HallOfFameSectionStats = Record<HallOfFameFactorKey, { max: number; rank: number }>;

const FACTOR_KEYS: HallOfFameFactorKey[] = [
  "seasonPerformance",
  "achievementsEarned",
  "socialDiversity",
  "tournamentProgression",
  "longevity",
  "experience",
  "dataVolume",
  "peakElo",
  "podiumTime",
];

export class HallOfFame {
  private parent: TennisTable;
  private cache: HallOfFameEntry[] | undefined;
  private playerCache = new Map<string, HallOfFameEntry>();
  private sectionMaxes: Record<HallOfFameFactorKey, number> | undefined;
  private sectionRanks: Record<HallOfFameFactorKey, Map<string, number>> | undefined;
  private totalRanks: Map<string, number> | undefined;
  private peakEloCache: Map<string, number> | undefined;
  private podiumMsCache: Map<string, { rank1Days: number; rank2to3Days: number; rank4to5Days: number }> | undefined;

  constructor(parent: TennisTable) {
    this.parent = parent;
  }

  getHallOfFame(): HallOfFameEntry[] {
    if (this.cache !== undefined) return this.cache;
    const entries = this.#calculateAll();
    this.cache = entries;
    return entries;
  }

  getPlayerScore(playerId: string): HallOfFameEntry | undefined {
    return this.getHallOfFame().find((e) => e.playerId === playerId);
  }

  getFullHypotheticalLeaderboard(): HallOfFameEntry[] {
    const allPlayers = [
      ...this.parent.eventStore.playersProjector.activePlayers,
      ...this.parent.eventStore.playersProjector.inactivePlayers,
    ];
    const entries: HallOfFameEntry[] = [];
    for (const player of allPlayers) {
      const entry = this.getScoreForAnyPlayer(player.id);
      if (entry) entries.push(entry);
    }
    return entries.sort((a, b) => b.score.total - a.score.total);
  }

  getScoreForAnyPlayer(playerId: string): HallOfFameEntry | undefined {
    const cached = this.playerCache.get(playerId);
    if (cached) return cached;
    const player = this.parent.eventStore.playersProjector.getPlayer(playerId);
    if (!player) return undefined;
    const score = this.#calculatePlayerScore(playerId);
    const entry = { playerId, playerName: player.name, score };
    this.playerCache.set(playerId, entry);
    return entry;
  }

  getSectionStats(playerId: string): HallOfFameSectionStats | undefined {
    this.#ensureCrossPlayerStats();
    if (!this.sectionMaxes || !this.sectionRanks) return undefined;
    const stats = {} as HallOfFameSectionStats;
    for (const key of FACTOR_KEYS) {
      stats[key] = {
        max: this.sectionMaxes[key],
        rank: this.sectionRanks[key].get(playerId) ?? 0,
      };
    }
    return stats;
  }

  getTotalRank(playerId: string): number {
    this.#ensureCrossPlayerStats();
    return this.totalRanks?.get(playerId) ?? 0;
  }

  getRankedPlayerCount(): number {
    this.#ensureCrossPlayerStats();
    return this.totalRanks?.size ?? 0;
  }

  clearCache() {
    this.cache = undefined;
    this.playerCache.clear();
    this.sectionMaxes = undefined;
    this.sectionRanks = undefined;
    this.totalRanks = undefined;
    this.peakEloCache = undefined;
    this.podiumMsCache = undefined;
  }

  #ensureCrossPlayerStats() {
    if (this.sectionMaxes && this.sectionRanks && this.totalRanks) return;

    const allPlayers = [
      ...this.parent.eventStore.playersProjector.activePlayers,
      ...this.parent.eventStore.playersProjector.inactivePlayers,
    ];

    const scoresByFactor: Record<HallOfFameFactorKey, { playerId: string; score: number }[]> = {
      seasonPerformance: [],
      achievementsEarned: [],
      socialDiversity: [],
      tournamentProgression: [],
      longevity: [],
      experience: [],
      dataVolume: [],
      peakElo: [],
      podiumTime: [],
    };
    const totals: { playerId: string; total: number }[] = [];

    for (const player of allPlayers) {
      const breakdown = this.#calculatePlayerScore(player.id);
      for (const key of FACTOR_KEYS) {
        scoresByFactor[key].push({ playerId: player.id, score: breakdown[key].score });
      }
      totals.push({ playerId: player.id, total: breakdown.total });
    }

    const maxes = {} as Record<HallOfFameFactorKey, number>;
    const ranks = {} as Record<HallOfFameFactorKey, Map<string, number>>;

    for (const key of FACTOR_KEYS) {
      const sorted = scoresByFactor[key].sort((a, b) => b.score - a.score);
      maxes[key] = sorted[0]?.score ?? 0;

      const rankMap = new Map<string, number>();
      let currentRank = 0;
      let lastScore = Number.POSITIVE_INFINITY;
      for (let i = 0; i < sorted.length; i++) {
        if (sorted[i].score !== lastScore) {
          currentRank = i + 1;
          lastScore = sorted[i].score;
        }
        rankMap.set(sorted[i].playerId, currentRank);
      }
      ranks[key] = rankMap;
    }

    this.sectionMaxes = maxes;
    this.sectionRanks = ranks;

    const sortedTotals = totals.sort((a, b) => b.total - a.total);
    const totalRankMap = new Map<string, number>();
    let currentTotalRank = 0;
    let lastTotal = Number.POSITIVE_INFINITY;
    for (let i = 0; i < sortedTotals.length; i++) {
      if (sortedTotals[i].total !== lastTotal) {
        currentTotalRank = i + 1;
        lastTotal = sortedTotals[i].total;
      }
      totalRankMap.set(sortedTotals[i].playerId, currentTotalRank);
    }
    this.totalRanks = totalRankMap;
  }

  #calculateAll(): HallOfFameEntry[] {
    const inactivePlayers = this.parent.eventStore.playersProjector.inactivePlayers;

    const entries: HallOfFameEntry[] = inactivePlayers.map((player) => {
      const score = this.#calculatePlayerScore(player.id);
      return {
        playerId: player.id,
        playerName: player.name,
        score,
      };
    });

    return entries.sort((a, b) => b.score.total - a.score.total);
  }

  #calculatePlayerScore(playerId: string): HallOfFameScoreBreakdown {
    const seasonPerformance = this.#calcSeasonPerformance(playerId);
    const achievementsEarned = this.#calcAchievements(playerId);
    const socialDiversity = this.#calcSocialDiversity(playerId);
    const tournamentProgression = this.#calcTournamentProgression(playerId);
    const longevity = this.#calcLongevity(playerId);
    const experience = this.#calcExperience(playerId);
    const dataVolume = this.#calcDataVolume(playerId);
    const peakElo = this.#calcPeakElo(playerId);
    const podiumTime = this.#calcPodiumTime(playerId);

    const total =
      seasonPerformance.score +
      achievementsEarned.score +
      socialDiversity.score +
      tournamentProgression.score +
      longevity.score +
      experience.score +
      dataVolume.score +
      peakElo.score +
      podiumTime.score;

    return {
      seasonPerformance,
      achievementsEarned,
      socialDiversity,
      tournamentProgression,
      longevity,
      experience,
      dataVolume,
      peakElo,
      podiumTime,
      total: Math.round(total),
    };
  }

  #calcSeasonPerformance(playerId: string): HallOfFameScoreBreakdown["seasonPerformance"] {
    const seasons = this.parent.seasons.getSeasons();
    let score = 0;
    const seasonDetails: SeasonDetail[] = [];

    for (const season of seasons) {
      const leaderboard = season.getLeaderboard();
      const playerIndex = leaderboard.findIndex((p) => p.playerId === playerId);
      if (playerIndex === -1) continue;

      const rank = playerIndex + 1;
      let points: number;
      if (rank === 1) points = 100;
      else if (rank <= 3) points = 75;
      else if (rank <= 5) points = 50;
      else if (rank <= 10) points = 30;
      else points = 15;

      score += points;
      seasonDetails.push({ rank, points });
    }

    return { score, seasons: seasonDetails };
  }

  #calcAchievements(playerId: string): HallOfFameScoreBreakdown["achievementsEarned"] {
    this.parent.achievements.calculateAchievements();
    const achievements = this.parent.achievements.achievementMap.get(playerId);
    const count = achievements?.length ?? 0;
    return { score: count * 15, count };
  }

  #calcSocialDiversity(playerId: string): HallOfFameScoreBreakdown["socialDiversity"] {
    const opponents = new Set<string>();
    for (const game of this.parent.games) {
      if (game.winner === playerId) opponents.add(game.loser);
      else if (game.loser === playerId) opponents.add(game.winner);
    }
    return { score: opponents.size * 20, uniqueOpponents: opponents.size };
  }

  #calcTournamentProgression(playerId: string): HallOfFameScoreBreakdown["tournamentProgression"] {
    const tournaments = this.parent.tournaments.getTournaments();
    let score = 0;
    const tournamentDetails: TournamentDetail[] = [];

    for (const tournament of tournaments) {
      // A tournament that has not started has neither group play nor a bracket: nothing achieved yet
      if (!tournament.groupPlay && !tournament.bracket) continue;
      // Same participant source as the bracket and group play: an explicitly set player order,
      // otherwise everyone who signed up
      const participants = tournament.tournamentConfig.playerOrder ?? tournament.signedUp.map((s) => s.player);
      if (!participants.includes(playerId)) continue;

      if (tournament.winner === playerId) {
        score += 300;
        tournamentDetails.push({ name: tournament.name, placement: "Winner", points: 300 });
        continue;
      }

      if (tournament.bracket) {
        const { points, placement } = this.#getBracketResult(tournament.bracket, playerId);
        score += points;
        tournamentDetails.push({ name: tournament.name, placement, points });
      } else {
        score += 25;
        tournamentDetails.push({ name: tournament.name, placement: "Participated", points: 25 });
      }
    }

    return { score, tournaments: tournamentDetails };
  }

  #getBracketResult(bracket: TournamentBracket, playerId: string): { points: number; placement: string } {
    if (bracket.doubleElimination) {
      // Reaching the final means finishing 1st or 2nd regardless of the path taken
      const grandFinal = bracket.grandFinal;
      if (grandFinal && (grandFinal.player1 === playerId || grandFinal.player2 === playerId)) {
        return { points: 200, placement: "Final" };
      }
      // Everyone else is eliminated in (or drops into) the losers bracket, so how deep they got
      // there is the real placement — the winners bracket depth alone undervalues losers runs
      let bestLosersLayer = -1;
      bracket.losersBracket?.forEach((layer, layerIndex) => {
        if (bestLosersLayer !== -1) return;
        if (layer.some((game) => game.player1 === playerId || game.player2 === playerId)) {
          bestLosersLayer = layerIndex;
        }
      });
      if (bestLosersLayer === 0) return { points: 100, placement: "Second Chance Semi Final" };
      if (bestLosersLayer !== -1) {
        return { points: bestLosersLayer <= 2 ? 75 : 50, placement: "Second Chance Bracket" };
      }
      // Not in the second chance bracket (e.g. tournament still in progress): fall back to first
      // chance bracket depth
    }

    let bestLayer = -1;

    for (let layerIndex = 0; layerIndex < bracket.bracket.length; layerIndex++) {
      for (const match of bracket.bracket[layerIndex]) {
        if (match.player1 === playerId || match.player2 === playerId) {
          if (bestLayer === -1 || layerIndex < bestLayer) {
            bestLayer = layerIndex;
          }
        }
      }
    }

    if (bestLayer === -1) return { points: 25, placement: "Participated" };

    if (bracket.doubleElimination) {
      // First chance rounds sit one level below the same-depth single elimination rounds: the
      // last first chance game is a semi final, because the real final is the grand final
      switch (bestLayer) {
        case 0:
          return { points: 100, placement: "Semi Final" };
        case 1:
          return { points: 75, placement: "Quarter Finals" };
        default:
          return { points: 50, placement: "First Chance Bracket" };
      }
    }

    switch (bestLayer) {
      case 0:
        return { points: 200, placement: "Final" };
      case 1:
        return { points: 100, placement: "Semi Finals" };
      case 2:
        return { points: 75, placement: "Quarter Finals" };
      default:
        return { points: 50, placement: "Bracket" };
    }
  }

  #calcLongevity(playerId: string): HallOfFameScoreBreakdown["longevity"] {
    const ONE_DAY = 24 * 60 * 60 * 1000;
    const THIRTY_DAYS = 30 * ONE_DAY;
    const gameTimes = this.parent.games
      .filter((g) => g.winner === playerId || g.loser === playerId)
      .map((g) => g.playedAt)
      .sort((a, b) => a - b);

    if (gameTimes.length === 0) return { score: 0, activeDays: 0 };
    if (gameTimes.length === 1) return { score: 1, activeDays: 1 };

    let totalMs = ONE_DAY; // Count the first game's day
    for (let i = 1; i < gameTimes.length; i++) {
      const gap = gameTimes[i] - gameTimes[i - 1];
      if (gap <= THIRTY_DAYS) {
        totalMs += gap;
      } else {
        totalMs += ONE_DAY; // Count the next game's day as a new starting day
      }
    }

    const activeDays = Math.floor(totalMs / ONE_DAY);
    return { score: activeDays, activeDays };
  }

  #calcExperience(playerId: string): HallOfFameScoreBreakdown["experience"] {
    let gamesWon = 0;
    let gamesLost = 0;
    for (const game of this.parent.games) {
      if (game.winner === playerId) gamesWon++;
      else if (game.loser === playerId) gamesLost++;
    }
    return { score: gamesWon * 3 + gamesLost * 1, gamesWon, gamesLost };
  }

  #calcDataVolume(playerId: string): HallOfFameScoreBreakdown["dataVolume"] {
    let gamesWithSets = 0;
    let gamesWithPoints = 0;
    let liveTrackedGames = 0;
    let gamesWithBadSide = 0;

    for (const game of this.parent.games) {
      if (game.winner !== playerId && game.loser !== playerId) continue;
      if (!game.score) continue;

      if (game.score.setsWon) {
        gamesWithSets++;
      }

      if (game.score.setPoints && game.score.setPoints.length > 0) {
        gamesWithPoints++;
      }

      if (game.score.pointSequences && game.score.pointSequences.length > 0) {
        liveTrackedGames++;
      }

      if (game.score.gameWinnerSides?.some((side) => side !== null)) {
        gamesWithBadSide++;
      }
    }

    return {
      score: gamesWithSets + gamesWithPoints + liveTrackedGames + gamesWithBadSide,
      gamesWithSets,
      gamesWithPoints,
      liveTrackedGames,
      gamesWithBadSide,
    };
  }

  #calcPeakElo(playerId: string): HallOfFameScoreBreakdown["peakElo"] {
    const summary = this.parent.leaderboard.getPlayerSummary(playerId);
    if (!summary.isRanked) {
      return { score: 0, peakElo: 0 };
    }
    const peakElo = this.#getPeakElos().get(playerId) ?? Elo.INITIAL_ELO;
    const score = Math.max(0, peakElo - Elo.INITIAL_ELO) * 2;
    return { score, peakElo };
  }

  #getPeakElos(): Map<string, number> {
    if (this.peakEloCache) return this.peakEloCache;
    const peaks = new Map<string, number>();
    const trackPeak = (player: { id: string; elo: number; ranked: boolean } | undefined) => {
      if (!player || !player.ranked) return;
      const current = peaks.get(player.id);
      if (current === undefined || player.elo > current) peaks.set(player.id, player.elo);
    };
    Elo.eloCalculator(this.parent.games, this.parent.allPlayers, this.parent.ranking.starts, (map, game) => {
      trackPeak(map.get(game.winner));
      trackPeak(map.get(game.loser));
    });
    this.peakEloCache = peaks;
    return peaks;
  }

  #calcPodiumTime(playerId: string): HallOfFameScoreBreakdown["podiumTime"] {
    const days = this.#getPodiumDaysByPlayer().get(playerId);
    const rank1Days = days?.rank1Days ?? 0;
    const rank2to3Days = days?.rank2to3Days ?? 0;
    const rank4to5Days = days?.rank4to5Days ?? 0;
    const score = rank1Days * 1.5 + rank2to3Days * 1 + rank4to5Days * 0.5;
    return { score, rank1Days, rank2to3Days, rank4to5Days };
  }

  #getPodiumDaysByPlayer(): Map<string, { rank1Days: number; rank2to3Days: number; rank4to5Days: number }> {
    if (this.podiumMsCache) return this.podiumMsCache;
    const ONE_DAY = 24 * 60 * 60 * 1000;
    const MIN_RANKED_FOR_PODIUM = MIN_RANKED_PLAYERS;
    const PODIUM_SIZE = 5;

    type Timeline =
      | { kind: "game"; time: number; winner: string; loser: string }
      | { kind: "activity"; time: number; playerId: string; active: boolean }
      | { kind: "ranked"; time: number; playerId: string; startElo: number };

    const timeline: Timeline[] = [];
    for (const event of this.parent.events) {
      switch (event.type) {
        case EventTypeEnum.PLAYER_CREATED:
          timeline.push({ kind: "activity", time: event.time, playerId: event.stream, active: true });
          break;
        case EventTypeEnum.PLAYER_DEACTIVATED:
          timeline.push({ kind: "activity", time: event.time, playerId: event.stream, active: false });
          break;
        case EventTypeEnum.PLAYER_REACTIVATED:
          timeline.push({ kind: "activity", time: event.time, playerId: event.stream, active: true });
          break;
      }
    }
    for (const game of this.parent.games) {
      timeline.push({ kind: "game", time: game.playedAt, winner: game.winner, loser: game.loser });
    }
    // Pushed after the games, so the stable sort puts a ranking after a game at the same time
    for (const [playerId, { rankedAt, startElo }] of this.parent.ranking.starts) {
      timeline.push({ kind: "ranked", time: rankedAt, playerId, startElo });
    }
    timeline.sort((a, b) => a.time - b.time);

    type State = { elo: number; totalGames: number; active: boolean; ranked: boolean };
    const playerState = new Map<string, State>();
    const rankedBeforeCreation = new Map<string, number>();
    let currentPodium: string[] = [];
    let lastTime: number | undefined;

    // Orders players with the same Elo, like the leaderboard
    const tiebreaks = new RankTiebreaks((id) => this.parent.eventStore.playersProjector.getPlayer(id)?.createdAt);

    const recomputePodium = (): string[] => {
      const ranked = Array.from(playerState.entries()).filter(([, s]) => s.active && s.ranked);
      if (ranked.length < MIN_RANKED_FOR_PODIUM) return [];
      return ranked
        .sort((a, b) => compareRankOrder(tiebreaks.stats(a[0], a[1].elo), tiebreaks.stats(b[0], b[1].elo)))
        .slice(0, PODIUM_SIZE)
        .map(([id]) => id);
    };

    // Per player: day index -> best (lowest) rank held on that day.
    const dayBestRank = new Map<string, Map<number, PodiumRank>>();

    const recordInterval = (playerId: string, rank: PodiumRank, tStart: number, tEnd: number) => {
      if (tEnd <= tStart) return;
      const dStart = Math.floor(tStart / ONE_DAY);
      const dEnd = Math.ceil(tEnd / ONE_DAY) - 1;
      let map = dayBestRank.get(playerId);
      if (!map) {
        map = new Map();
        dayBestRank.set(playerId, map);
      }
      for (let d = dStart; d <= dEnd; d++) {
        const existing = map.get(d);
        if (existing === undefined || rank < existing) map.set(d, rank);
      }
    };

    for (const entry of timeline) {
      if (lastTime !== undefined && currentPodium.length > 0) {
        for (let i = 0; i < currentPodium.length; i++) {
          const rank = (i + 1) as PodiumRank;
          recordInterval(currentPodium[i], rank, lastTime, entry.time);
        }
      }

      if (entry.kind === "game") {
        const winner = playerState.get(entry.winner);
        const loser = playerState.get(entry.loser);
        if (winner && loser) {
          winner.totalGames++;
          loser.totalGames++;
          tiebreaks.addGame({ winner: entry.winner, loser: entry.loser, playedAt: entry.time });
          if (winner.ranked && loser.ranked) {
            const { winnersNewElo, losersNewElo } = Elo.calculateELO(winner.elo, loser.elo);
            winner.elo = winnersNewElo;
            loser.elo = losersNewElo;
          }
        }
      } else if (entry.kind === "ranked") {
        const state = playerState.get(entry.playerId);
        if (state) {
          state.ranked = true;
          state.elo = entry.startElo;
        } else {
          // A ranking can be earlier than the creation of the player
          rankedBeforeCreation.set(entry.playerId, entry.startElo);
        }
      } else {
        const existing = playerState.get(entry.playerId);
        if (existing) {
          existing.active = entry.active;
        } else {
          const startElo = rankedBeforeCreation.get(entry.playerId);
          playerState.set(entry.playerId, {
            elo: startElo ?? Elo.INITIAL_ELO,
            totalGames: 0,
            active: entry.active,
            ranked: startElo !== undefined,
          });
        }
      }

      currentPodium = recomputePodium();
      lastTime = entry.time;
    }

    const result = new Map<string, { rank1Days: number; rank2to3Days: number; rank4to5Days: number }>();
    for (const [playerId, dayMap] of dayBestRank) {
      let rank1Days = 0;
      let rank2to3Days = 0;
      let rank4to5Days = 0;
      for (const rank of dayMap.values()) {
        if (rank === 1) rank1Days++;
        else if (rank <= 3) rank2to3Days++;
        else rank4to5Days++;
      }
      result.set(playerId, { rank1Days, rank2to3Days, rank4to5Days });
    }

    this.podiumMsCache = result;
    return result;
  }
}

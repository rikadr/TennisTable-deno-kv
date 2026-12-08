import { Achievement, AchievementType } from "./achievements";
import { Elo, PlayerWithElo } from "./elo";
import { eventsUpTo } from "./event-store/events-up-to";
import { HallOfFameFactorKey } from "./hall-of-fame";
import { PairStats } from "./pair-stats";
import { PlayerStrengths } from "./player-strengths";
import { Predictions } from "./predictions";
import { RankTiebreaks } from "./ranking/rank-order";
import { TennisTable } from "./tennis-table";

export type WrappedOpponent = { playerId: string; games: number; wins: number; losses: number };

export type WrappedPersonality = { id: string; icon: string; title: string; description: string };

/** A game with the predicted win chance of the player. */
export type WrappedOddsGame = {
  opponent: string;
  /** The predicted win chance the player had just before the game, 0 to 1. */
  winChance: number;
  /** The rating points the player won or lost in the game. */
  points: number;
  playedAt: number;
};

export type WrappedRank = {
  /** The rank on 1 January. Undefined when the player was not ranked. */
  start: number | undefined;
  /** The rank at the end of the year, or now for the current year. */
  end: number | undefined;
  /** The best rank at the end of a day of the year. */
  best: { rank: number; at: number } | undefined;
  /** The rank at the end of each day of the year with games. Undefined when the player was not ranked. */
  history: { time: number; rank: number | undefined }[];
  /** The time of the game that gave the player enough games to be ranked, when it was in the year. */
  becameRankedAt: number | undefined;
  /** The ranked players at the end of the year. */
  rankedPlayers: number;
};

export type WrappedTwinStats = {
  playerId: string;
  games: number;
  winRate: number;
  /** The average hour of the day of the games, local time. */
  averageHour: number;
  /** The rating at the end of the year. */
  rating: number;
};

export type WrappedHallOfFame = {
  /** The Hall of Fame score on 1 January. */
  start: number;
  /** The Hall of Fame score at the end of the year, or now for the current year. */
  end: number;
  /** The Hall of Fame rank among all players on 1 January. Undefined when the player did not exist then. */
  startRank?: number;
  /** The Hall of Fame rank among all players at the end of the year, or now for the current year. */
  endRank: number;
  /** The number of players in the Hall of Fame rank at the end of the year. */
  rankedPlayers: number;
  factors: { key: HallOfFameFactorKey; start: number; end: number }[];
};

/** The parts of a Wrapped that are expensive to calculate. Calculate them in a web worker. */
export type WrappedWorkerData = {
  winChances: WrappedWinChances;
  hallOfFame: WrappedHallOfFame | undefined;
};

export type PlayerWrapped = {
  playerId: string;
  year: number;
  games: number;
  wins: number;
  losses: number;
  winRate: number;
  daysPlayed: number;
  firstGame: { playedAt: number; opponent: string } | undefined;
  /** Players with 1 or more games in the year. */
  leaguePlayers: number;
  leagueGames: number;
  /** 1 = the player with the most games in the year. */
  gamesRank: number;
  /** The part of the league players that played fewer games than this player, 0 to 1. */
  playedMoreThan: number;
  opponentsFaced: number;
  /** Most played first, max 5. */
  topOpponents: WrappedOpponent[];
  /** The opponent the player lost to most, with more losses than wins. */
  nemesis: WrappedOpponent | undefined;
  /** The opponent the player won against most, with more wins than losses. */
  favoriteVictim: WrappedOpponent | undefined;
  rating: {
    start: number;
    end: number;
    change: number;
    peak: number;
    peakAt: number;
    /** The rating after each game of the year, the first value is the rating at the start of the year. */
    history: number[];
  };
  /** The win with the lowest predicted win chance, when it was below 50%. */
  biggestUpset: WrappedOddsGame | undefined;
  /** The loss with the highest predicted win chance, when it was above 50%. */
  painfulLoss: WrappedOddsGame | undefined;
  /** Wins with a win chance below UPSET_WIN_CHANCE. */
  upsetWins: number;
  rank: WrappedRank;
  /** Opponents the player played for the first time in the year, in the order of the first game. */
  newOpponents: { playerId: string; firstPlayedAt: number }[];
  /** The player with the most similar stats in the year. */
  twin: { you: WrappedTwinStats; twin: WrappedTwinStats } | undefined;
  hallOfFame: WrappedHallOfFame | undefined;
  longestWinStreak: number;
  busiestDay: { date: number; games: number } | undefined;
  /** Index 0 = January. */
  gamesPerMonth: number[];
  /** Index 0 = Monday. */
  gamesPerWeekday: number[];
  /** Index = hour of the day, local time. */
  gamesPerHour: number[];
  scored: {
    games: number;
    setsWon: number;
    setsLost: number;
    pointsWon: number;
    pointsLost: number;
    /** Wins after a loss of the first set. */
    comebacks: number;
  };
  achievements:
    | {
        total: number;
        types: { type: AchievementType; count: number }[];
        /** The type earned in the year that the fewest players have. `holders` counts all players with it. */
        rarest: { type: AchievementType; holders: number } | undefined;
      }
    | undefined;
  tournaments: { played: number; won: { id: string; name: string }[] };
  /** The best season rank of a season that started in the year. */
  bestSeason: { rank: number; players: number; start: number } | undefined;
  personality: WrappedPersonality;
};

/** A win with a win chance below this is an upset. */
export const UPSET_WIN_CHANCE = 0.35;

/** Fewest games each player must have before a game for its prediction to count. */
export const PREDICTION_MIN_GAMES = 5;
/** Lowest confidence of a prediction for it to count, 0 to 1. */
export const PREDICTION_MIN_CONFIDENCE = 0.1;

/** Fewest games in the year, for the player and for the twin. */
export const TWIN_MIN_GAMES = 10;

const HALL_OF_FAME_FACTOR_KEYS: HallOfFameFactorKey[] = [
  "peakElo",
  "podiumTime",
  "experience",
  "dataVolume",
  "longevity",
  "seasonPerformance",
  "tournamentProgression",
  "socialDiversity",
  "achievementsEarned",
];

/** Fewest games against an opponent to be a nemesis or a favorite victim. */
const RIVAL_MIN_GAMES = 3;

const PERSONALITIES = {
  giantSlayer: {
    id: "giant-slayer",
    icon: "🗡️",
    title: "The Giant Slayer",
    description: "You beat players with a higher rating again and again.",
  },
  machine: {
    id: "machine",
    icon: "🤖",
    title: "The Machine",
    description: "You win most of your games. Your opponents need a new plan.",
  },
  marathoner: {
    id: "marathoner",
    icon: "🏃",
    title: "The Marathoner",
    description: "You are at the table more than almost all other players.",
  },
  loyalRival: {
    id: "loyal-rival",
    icon: "🤝",
    title: "The Loyal Rival",
    description: "You play the same opponent again and again.",
  },
  socialite: {
    id: "socialite",
    icon: "🦋",
    title: "The Socialite",
    description: "You play against almost everybody in the league.",
  },
  comebackKid: {
    id: "comeback-kid",
    icon: "🔄",
    title: "The Comeback Kid",
    description: "You lose the first set and then win the game.",
  },
  earlyBird: {
    id: "early-bird",
    icon: "🌅",
    title: "The Early Bird",
    description: "You play most of your games in the morning.",
  },
  nightOwl: {
    id: "night-owl",
    icon: "🦉",
    title: "The Night Owl",
    description: "You play most of your games late in the day.",
  },
  fighter: {
    id: "fighter",
    icon: "🥊",
    title: "The Fighter",
    description: "You play against strong opponents and you keep coming back.",
  },
  allRounder: {
    id: "all-rounder",
    icon: "🎯",
    title: "The All-Rounder",
    description: "You play a bit of everything, against everyone, at any time.",
  },
} satisfies Record<string, WrappedPersonality>;

export const WRAPPED_PERSONALITIES: WrappedPersonality[] = Object.values(PERSONALITIES);

/** The year Wrapped shows at a time: the current year in December, else the previous year. */
export function wrappedYearAt(time: number): number {
  const date = new Date(time);
  return date.getMonth() === 11 ? date.getFullYear() : date.getFullYear() - 1;
}

function yearRange(year: number) {
  return { start: new Date(year, 0, 1).getTime(), end: new Date(year + 1, 0, 1).getTime() };
}

function dayKey(time: number): number {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** The index of the highest value, the first one on a tie. */
export function maxIndex(values: number[]): number {
  return values.reduce((best, value, index) => (value > values[best] ? index : best), 0);
}

/** The predicted win chance of the player before each win, keyed by the time of the game. */
export type WrappedWinChances = ReadonlyMap<number, number>;

export class Wrapped {
  private parent: TennisTable;

  constructor(parent: TennisTable) {
    this.parent = parent;
  }

  /** True when the player played 1 or more games in the year. */
  hasWrapped(playerId: string, year: number): boolean {
    const { start, end } = yearRange(year);
    return this.parent.games.some(
      (game) => (game.winner === playerId || game.loser === playerId) && game.playedAt >= start && game.playedAt < end,
    );
  }

  /**
   * The predicted win chance of the player just before each game of the year, from the prediction model (see
   * {@link Predictions.getPredictedFraction}). A game without a prediction, for example against a new player, is
   * left out. This is expensive: the model fits the strengths of all players again for each game. Run it in a web
   * worker.
   *
   * A prediction counts only when both players have {@link PREDICTION_MIN_GAMES} games before the game, and the
   * confidence is {@link PREDICTION_MIN_CONFIDENCE} or more. With less data the prediction is not reliable.
   */
  computeWinChances(playerId: string, year: number): WrappedWinChances {
    const { start, end } = yearRange(year);
    const allGames = this.parent.games;
    const games = allGames.filter(
      (game) => (game.winner === playerId || game.loser === playerId) && game.playedAt >= start && game.playedAt < end,
    );
    const winChances = new Map<number, number>();
    if (games.length === 0) return winChances;

    const pairStats = new PairStats(games[games.length - 1].playedAt, allGames);
    const strengths = new PlayerStrengths(pairStats);
    // Newest first, because the stats can only rewind. Each fit starts from the fit before
    for (let i = games.length - 1; i >= 0; i--) {
      const game = games[i];
      const opponent = game.winner === playerId ? game.loser : game.winner;
      const before = game.playedAt - 1;
      pairStats.rewindTo(before);
      const predictions = new Predictions(this.parent, before, strengths);
      if (predictions.getPlayerTotalGames(playerId) < PREDICTION_MIN_GAMES) continue;
      if (predictions.getPlayerTotalGames(opponent) < PREDICTION_MIN_GAMES) continue;
      const fraction = predictions.getPredictedFraction(playerId, opponent);
      if (fraction && fraction.confidence >= PREDICTION_MIN_CONFIDENCE) {
        winChances.set(game.playedAt, fraction.fraction);
      }
    }
    return winChances;
  }

  /**
   * The Hall of Fame score of the player on 1 January and at the end of the year, or now for the current year.
   * This is expensive: it projects the app state 2 times. Run it in a web worker.
   */
  computeHallOfFame(playerId: string, year: number, now: number): WrappedHallOfFame | undefined {
    const { start, end } = yearRange(year);
    const endTime = Math.min(now, end - 1);
    if (endTime < start) return undefined;
    const hallOfFameAt = (time: number) => {
      const { hallOfFame } = new TennisTable({
        events: eventsUpTo(this.parent.events, time),
        referenceTime: time,
      });
      const score = hallOfFame.getScoreForAnyPlayer(playerId)?.score;
      const rank = score ? hallOfFame.getTotalRank(playerId) : 0;
      return { score, rank: rank > 0 ? rank : undefined, players: hallOfFame.getRankedPlayerCount() };
    };
    const { score: before, rank: startRank } = hallOfFameAt(start - 1);
    const { score: after, rank: endRank, players: rankedPlayers } = hallOfFameAt(endTime);
    if (!after || endRank === undefined) return undefined;
    return {
      start: before?.total ?? 0,
      end: after.total,
      startRank,
      endRank,
      rankedPlayers,
      factors: HALL_OF_FAME_FACTOR_KEYS.map((key) => ({
        key,
        start: before?.[key].score ?? 0,
        end: after[key].score,
      })),
    };
  }

  /** The expensive parts of the Wrapped of the player. Run it in a web worker. */
  computeWorkerData(playerId: string, year: number, now: number): WrappedWorkerData {
    return {
      winChances: this.computeWinChances(playerId, year),
      hallOfFame: this.computeHallOfFame(playerId, year, now),
    };
  }

  /**
   * The Wrapped of the player. Give the result of {@link computeWorkerData}. Without it, the win chances are
   * calculated here, which is expensive, and the Wrapped has no Hall of Fame score.
   */
  getPlayerWrapped(playerId: string, year: number, workerData?: WrappedWorkerData): PlayerWrapped {
    return this.#calculate(
      playerId,
      year,
      workerData ?? { winChances: this.computeWinChances(playerId, year), hallOfFame: undefined },
    );
  }

  #calculate(playerId: string, year: number, workerData: WrappedWorkerData): PlayerWrapped {
    const { winChances, hallOfFame } = workerData;
    const { start, end } = yearRange(year);
    const inYear = (time: number) => time >= start && time < end;

    const summary = this.parent.leaderboard.getPlayerSummary(playerId);
    const allGames = summary.games;
    const games = allGames.filter((game) => inYear(game.time));

    // League
    const gamesPerPlayer = new Map<string, number>();
    let leagueGames = 0;
    for (const game of this.parent.games) {
      if (!inYear(game.playedAt)) continue;
      leagueGames++;
      gamesPerPlayer.set(game.winner, (gamesPerPlayer.get(game.winner) ?? 0) + 1);
      gamesPerPlayer.set(game.loser, (gamesPerPlayer.get(game.loser) ?? 0) + 1);
    }
    const leaguePlayers = gamesPerPlayer.size;
    const playersWithMoreGames = [...gamesPerPlayer.values()].filter((count) => count > games.length).length;
    const playersWithFewerGames = [...gamesPerPlayer.values()].filter((count) => count < games.length).length;
    const playedMoreThan = leaguePlayers > 1 ? playersWithFewerGames / (leaguePlayers - 1) : 0;

    // Results and opponents
    const wins = games.filter((game) => game.result === "win").length;
    const losses = games.length - wins;
    const opponents = new Map<string, WrappedOpponent>();
    for (const game of games) {
      const opponentId = game.oponent!;
      const opponent = opponents.get(opponentId) ?? { playerId: opponentId, games: 0, wins: 0, losses: 0 };
      opponent.games++;
      if (game.result === "win") opponent.wins++;
      else opponent.losses++;
      opponents.set(opponentId, opponent);
    }
    const opponentList = [...opponents.values()];
    const topOpponents = [...opponentList].sort((a, b) => b.games - a.games || b.wins - a.wins).slice(0, 5);
    const rivals = opponentList.filter((opponent) => opponent.games >= RIVAL_MIN_GAMES);
    const nemesis = rivals
      .filter((opponent) => opponent.losses > opponent.wins)
      .sort((a, b) => b.losses - a.losses || b.losses / b.games - a.losses / a.games)[0];
    const favoriteVictim = rivals
      .filter((opponent) => opponent.wins > opponent.losses)
      .sort((a, b) => b.wins - a.wins || b.wins / b.games - a.wins / a.games)[0];

    // Rating: only the games where the player is ranked have a rating
    const rankedGames = games.filter((game) => game.ranked);
    const gamesBefore = allGames.filter((game) => game.time < start && game.ranked);
    const startRating =
      gamesBefore.length > 0
        ? gamesBefore[gamesBefore.length - 1].eloAfterGame
        : (this.parent.ranking.starts.get(playerId)?.startElo ?? Elo.INITIAL_ELO);
    const history = [startRating, ...rankedGames.map((game) => game.eloAfterGame)];
    const endRating = history[history.length - 1];
    let peak = startRating;
    let peakAt = rankedGames[0]?.time ?? start;
    for (const game of rankedGames) {
      if (game.eloAfterGame > peak) {
        peak = game.eloAfterGame;
        peakAt = game.time;
      }
    }

    // Upsets and painful losses
    let biggestUpset: WrappedOddsGame | undefined;
    let painfulLoss: WrappedOddsGame | undefined;
    let upsetWins = 0;
    for (const game of games) {
      const winChance = winChances.get(game.time);
      if (winChance === undefined) continue;
      const oddsGame = { opponent: game.oponent!, winChance, points: game.pointsDiff, playedAt: game.time };
      if (game.result === "win") {
        if (winChance < UPSET_WIN_CHANCE) upsetWins++;
        if (winChance < 0.5 && (!biggestUpset || winChance < biggestUpset.winChance)) biggestUpset = oddsGame;
      } else if (winChance > 0.5 && (!painfulLoss || winChance > painfulLoss.winChance)) {
        painfulLoss = oddsGame;
      }
    }

    // New opponents: the first game against them ever is in the year
    const firstGameAgainst = new Map<string, number>();
    for (const game of allGames) {
      if (!firstGameAgainst.has(game.oponent!)) firstGameAgainst.set(game.oponent!, game.time);
    }
    const newOpponents = [...firstGameAgainst.entries()]
      .filter(([, firstPlayedAt]) => inYear(firstPlayedAt))
      .map(([opponentId, firstPlayedAt]) => ({ playerId: opponentId, firstPlayedAt }))
      .sort((a, b) => a.firstPlayedAt - b.firstPlayedAt);

    // Streak
    let longestWinStreak = 0;
    let streak = 0;
    for (const game of games) {
      streak = game.result === "win" ? streak + 1 : 0;
      longestWinStreak = Math.max(longestWinStreak, streak);
    }

    // Time
    const gamesPerMonth = new Array<number>(12).fill(0);
    const gamesPerWeekday = new Array<number>(7).fill(0);
    const gamesPerHour = new Array<number>(24).fill(0);
    const gamesPerDay = new Map<number, number>();
    for (const game of games) {
      const date = new Date(game.time);
      gamesPerMonth[date.getMonth()]++;
      gamesPerWeekday[(date.getDay() + 6) % 7]++;
      gamesPerHour[date.getHours()]++;
      const day = dayKey(game.time);
      gamesPerDay.set(day, (gamesPerDay.get(day) ?? 0) + 1);
    }
    let busiestDay: PlayerWrapped["busiestDay"];
    for (const [date, count] of gamesPerDay) {
      if (!busiestDay || count > busiestDay.games) busiestDay = { date, games: count };
    }

    // Sets and points, from the player's side
    const scored = { games: 0, setsWon: 0, setsLost: 0, pointsWon: 0, pointsLost: 0, comebacks: 0 };
    for (const game of games) {
      if (!game.score) continue;
      scored.games++;
      const won = game.result === "win";
      const sets = game.score.setsWon;
      scored.setsWon += won ? sets.gameWinner : sets.gameLoser;
      scored.setsLost += won ? sets.gameLoser : sets.gameWinner;
      const setPoints = game.score.setPoints ?? [];
      for (const set of setPoints) {
        scored.pointsWon += won ? set.gameWinner : set.gameLoser;
        scored.pointsLost += won ? set.gameLoser : set.gameWinner;
      }
      if (won && setPoints.length > 1 && setPoints[0].gameLoser > setPoints[0].gameWinner) scored.comebacks++;
    }

    // Achievements
    let achievements: PlayerWrapped["achievements"];
    if (this.parent.achievements.isReady) {
      // Does nothing when the achievements come from a snapshot
      this.parent.achievements.calculateAchievements();
      const earned: Achievement[] = this.parent.achievements
        .getAchievements(playerId)
        .filter((achievement) => inYear(achievement.earnedAt));
      const counts = new Map<AchievementType, number>();
      for (const achievement of earned) counts.set(achievement.type, (counts.get(achievement.type) ?? 0) + 1);
      const holders = new Map<AchievementType, Set<string>>();
      for (const [holder, list] of this.parent.achievements.achievementMap) {
        for (const achievement of list) {
          if (!counts.has(achievement.type)) continue;
          const set = holders.get(achievement.type) ?? new Set<string>();
          set.add(holder);
          holders.set(achievement.type, set);
        }
      }
      let rarest: { type: AchievementType; holders: number } | undefined;
      for (const type of counts.keys()) {
        const count = holders.get(type)?.size ?? 1;
        if (!rarest || count < rarest.holders) rarest = { type, holders: count };
      }
      achievements = {
        total: earned.length,
        types: [...counts.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count),
        rarest,
      };
    }

    // Tournaments
    const tournamentsInYear = this.parent.tournaments.getTournaments().filter((t) => inYear(t.startDate));
    const tournaments = {
      played: tournamentsInYear.filter((t) => t.signedUp.some((signUp) => signUp.player === playerId)).length,
      won: tournamentsInYear.filter((t) => t.winner === playerId).map((t) => ({ id: t.id, name: t.name })),
    };

    // Seasons
    let bestSeason: PlayerWrapped["bestSeason"];
    for (const season of this.parent.seasons.getSeasons()) {
      if (!inYear(season.start)) continue;
      const leaderboard = season.getLeaderboard();
      const index = leaderboard.findIndex((entry) => entry.playerId === playerId);
      if (index === -1) continue;
      if (!bestSeason || index + 1 < bestSeason.rank) {
        bestSeason = { rank: index + 1, players: leaderboard.length, start: season.start };
      }
    }

    const wrapped: Omit<PlayerWrapped, "personality"> = {
      playerId,
      year,
      games: games.length,
      wins,
      losses,
      winRate: games.length > 0 ? wins / games.length : 0,
      daysPlayed: gamesPerDay.size,
      firstGame: games[0] ? { playedAt: games[0].time, opponent: games[0].oponent! } : undefined,
      leaguePlayers,
      leagueGames,
      gamesRank: playersWithMoreGames + 1,
      playedMoreThan,
      opponentsFaced: opponents.size,
      topOpponents,
      nemesis,
      favoriteVictim,
      rating: { start: startRating, end: endRating, change: endRating - startRating, peak, peakAt, history },
      biggestUpset,
      painfulLoss,
      upsetWins,
      rank: this.#calculateRank(playerId, start, end),
      newOpponents,
      twin: this.#findTwin(playerId, start, end),
      hallOfFame,
      longestWinStreak,
      busiestDay,
      gamesPerMonth,
      gamesPerWeekday,
      gamesPerHour,
      scored,
      achievements,
      tournaments,
      bestSeason,
    };
    return { ...wrapped, personality: choosePersonality(wrapped) };
  }

  /** The overall rank of the player at the end of each day of the year with games. Ranks like the leaderboard. */
  #calculateRank(playerId: string, start: number, end: number): WrappedRank {
    const playersProjector = this.parent.eventStore.playersProjector;
    const isActive = (id: string) => playersProjector.getPlayer(id)?.active === true;
    const starts = this.parent.ranking.startsAt(end);
    // The state after all games at `time`. The calculator ranks a player after the game at `rankedAt`
    // only before the next game, so a player ranked at `time` gets the start Elo here
    const eloAt = (map: Map<string, PlayerWithElo>, id: string, time: number): number | undefined => {
      const player = map.get(id);
      if (player?.ranked) return player.elo;
      const start = starts.get(id);
      return start !== undefined && start.rankedAt <= time ? start.startElo : undefined;
    };
    // Orders players with the same Elo, like the leaderboard
    const tiebreaks = new RankTiebreaks((id) => playersProjector.getPlayer(id)?.createdAt);
    const rankNow = (map: Map<string, PlayerWithElo>, time: number): number | undefined => {
      const own = eloAt(map, playerId, time);
      if (own === undefined) return undefined;
      let higher = 0;
      for (const id of map.keys()) {
        if (id === playerId || !isActive(id)) continue;
        const elo = eloAt(map, id, time);
        if (elo !== undefined && tiebreaks.isAhead({ id, elo }, { id: playerId, elo: own })) higher++;
      }
      return higher + 1;
    };

    let startRank: number | undefined;
    const history: WrappedRank["history"] = [];
    let currentDay: number | undefined;
    let dayRank: number | undefined;

    const games = this.parent.games.filter((game) => game.playedAt < end);
    const final = Elo.eloCalculator(games, this.parent.allPlayers, starts, (map, game) => {
      tiebreaks.addGame(game);
      if (game.playedAt < start) {
        startRank = rankNow(map, game.playedAt);
        return;
      }
      const day = dayKey(game.playedAt);
      if (currentDay !== undefined && day !== currentDay) history.push({ time: currentDay, rank: dayRank });
      currentDay = day;
      dayRank = rankNow(map, game.playedAt);
    });
    if (currentDay !== undefined) history.push({ time: currentDay, rank: rankNow(final, end) });
    else startRank = rankNow(final, end);

    const rankedAt = this.parent.ranking.rankedAt(playerId);
    const becameRankedAt = rankedAt !== undefined && rankedAt >= start && rankedAt < end ? rankedAt : undefined;

    let best: WrappedRank["best"];
    for (const point of history) {
      if (point.rank !== undefined && (!best || point.rank < best.rank)) best = { rank: point.rank, at: point.time };
    }
    const rankedPlayers = [...final.values()].filter((player) => player.ranked && isActive(player.id)).length;
    const endRank = history.length > 0 ? history[history.length - 1].rank : startRank;
    return { start: startRank, end: endRank, best, history, becameRankedAt, rankedPlayers };
  }

  /** The player with the most similar year: win rate, games, time of day and rating. */
  #findTwin(playerId: string, start: number, end: number): PlayerWrapped["twin"] {
    const stats = new Map<string, { games: number; wins: number; hourSum: number }>();
    for (const game of this.parent.games) {
      if (game.playedAt < start || game.playedAt >= end) continue;
      const hour = new Date(game.playedAt).getHours() + new Date(game.playedAt).getMinutes() / 60;
      for (const id of [game.winner, game.loser]) {
        const entry = stats.get(id) ?? { games: 0, wins: 0, hourSum: 0 };
        entry.games++;
        entry.hourSum += hour;
        if (id === game.winner) entry.wins++;
        stats.set(id, entry);
      }
    }
    const toTwinStats = (id: string): WrappedTwinStats => {
      const entry = stats.get(id)!;
      const gamesInYear = this.parent.leaderboard
        .getPlayerSummary(id)
        .games.filter((game) => game.time < end && game.ranked);
      return {
        playerId: id,
        games: entry.games,
        winRate: entry.wins / entry.games,
        averageHour: entry.hourSum / entry.games,
        rating: gamesInYear[gamesInYear.length - 1]?.eloAfterGame ?? Elo.INITIAL_ELO,
      };
    };
    const candidates = [...stats.entries()].filter(([, entry]) => entry.games >= TWIN_MIN_GAMES).map(([id]) => id);
    if (!candidates.includes(playerId) || candidates.length < 2) return undefined;

    const all = candidates.map(toTwinStats);
    const features = (s: WrappedTwinStats) => [s.winRate, Math.log(s.games), s.averageHour, s.rating];
    const vectors = all.map(features);
    const spreads = vectors[0].map((_, i) => {
      const values = vectors.map((vector) => vector[i]);
      const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
      return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length) || 1;
    });
    const you = all.find((s) => s.playerId === playerId)!;
    const yourVector = features(you);
    let twin: WrappedTwinStats | undefined;
    let twinDistance = Infinity;
    for (const other of all) {
      if (other.playerId === playerId) continue;
      const distance = features(other).reduce((sum, value, i) => sum + ((value - yourVector[i]) / spreads[i]) ** 2, 0);
      if (distance < twinDistance) {
        twin = other;
        twinDistance = distance;
      }
    }
    return twin && { you, twin };
  }
}

/** The first personality whose rule the player meets. */
export function choosePersonality(wrapped: Omit<PlayerWrapped, "personality">): WrappedPersonality {
  const { games, wins, winRate } = wrapped;
  if (games === 0) return PERSONALITIES.allRounder;

  if (wrapped.upsetWins >= 3 && wrapped.upsetWins / Math.max(1, wins) >= 0.2) return PERSONALITIES.giantSlayer;
  if (games >= 20 && winRate >= 0.7) return PERSONALITIES.machine;
  if (games >= 30 && wrapped.playedMoreThan >= 0.9) return PERSONALITIES.marathoner;
  const topOpponent = wrapped.topOpponents[0];
  if (games >= 10 && topOpponent && topOpponent.games / games >= 0.4) return PERSONALITIES.loyalRival;
  if (wrapped.opponentsFaced >= 5 && wrapped.opponentsFaced >= 0.6 * (wrapped.leaguePlayers - 1)) {
    return PERSONALITIES.socialite;
  }
  if (wrapped.scored.comebacks >= 3) return PERSONALITIES.comebackKid;
  const morning = wrapped.gamesPerHour.slice(0, 11).reduce((sum, count) => sum + count, 0);
  const late = wrapped.gamesPerHour.slice(16).reduce((sum, count) => sum + count, 0);
  if (games >= 10 && morning / games >= 0.4) return PERSONALITIES.earlyBird;
  if (games >= 10 && late / games >= 0.4) return PERSONALITIES.nightOwl;
  if (games >= 10 && winRate < 0.4) return PERSONALITIES.fighter;
  return PERSONALITIES.allRounder;
}

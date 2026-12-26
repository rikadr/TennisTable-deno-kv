import { AchievementType } from "./achievements";
import { Elo } from "./elo";
import { Game } from "./event-store/projectors/games-projector";
import { TennisTable } from "./tennis-table";
import { dayKey, PREDICTION_MIN_GAMES, TWIN_MIN_GAMES, UPSET_WIN_CHANCE, yearRange } from "./wrapped";

export type LeaguePlayerValue = { playerId: string; value: number };

export type LeaguePair = {
  /** The 2 players, sorted by id. */
  players: [string, string];
  games: number;
  /** The wins of each player, in the order of `players`. */
  wins: [number, number];
};

export type LeagueRatingChange = { playerId: string; start: number; end: number; change: number };

export type LeagueUpset = {
  winner: string;
  loser: string;
  /** The win chance of the winner just before the game, from the ratings, 0 to 1. */
  winChance: number;
  playedAt: number;
};

export type LeagueNewPlayer = {
  playerId: string;
  firstPlayedAt: number;
  /** Games in the year. */
  games: number;
  /** Wins in the year. */
  wins: number;
  /** The rating at the end of the year, or now for the current year. */
  rating: number;
};

export type LeagueRetiredPlayer = {
  playerId: string;
  retiredAt: number;
  /** Undefined when the player played no games. */
  firstPlayedAt: number | undefined;
  lastPlayedAt: number | undefined;
  /** Games in the career. */
  games: number;
  /** Wins in the career. */
  wins: number;
  /** The highest rating in the career. */
  peakRating: number;
};

export type LeagueTableTime = {
  /** The estimated time of all games of the year, in milliseconds. */
  total: number;
  /** Games with a tracked time. Their time is measured, the time of the other games is estimated. */
  timedGames: number;
  /** The average time of a game, in milliseconds. */
  averageGame: number;
  /** The longest tracked game. */
  longestGame: { winner: string; loser: string; duration: number; playedAt: number } | undefined;
};

export type LeagueWrapped = {
  year: number;
  games: number;
  /** The games of the year before, to compare with. */
  previousYearGames: number;
  /** Players with 1 or more games in the year. */
  players: number;
  /** Players with their first game ever in the year, in the order of the first game. */
  newPlayers: LeagueNewPlayer[];
  /** Players deactivated in the year that are still inactive, in the order of the deactivation. */
  retiredPlayers: LeagueRetiredPlayer[];
  daysPlayed: number;
  /** Index 0 = January. */
  gamesPerMonth: number[];
  /** Index 0 = Monday. */
  gamesPerWeekday: number[];
  /** Index = hour of the day, local time. */
  gamesPerHour: number[];
  busiestDay: { date: number; games: number } | undefined;
  /** Most first, max 5. */
  mostGames: LeaguePlayerValue[];
  /** Most first, max 3. */
  mostWins: LeaguePlayerValue[];
  /** Highest first, max 3. Only players with {@link TWIN_MIN_GAMES} games or more in the year. */
  bestWinRate: (LeaguePlayerValue & { games: number })[];
  /** The most different opponents first, max 3. */
  mostOpponents: LeaguePlayerValue[];
  /** The pairs with the most games against each other first, max 5. */
  topPairs: LeaguePair[];
  /** The largest rating gain in the year first, max 3. */
  ratingClimbers: LeagueRatingChange[];
  longestWinStreak: { playerId: string; games: number } | undefined;
  /** The win with the lowest win chance. */
  biggestUpset: LeagueUpset | undefined;
  /** Wins with a win chance below {@link UPSET_WIN_CHANCE}. */
  upsets: number;
  /** The players at rank 1 at the end of a day with games, with the number of those days. Most days first. */
  leaders: LeaguePlayerValue[];
  /** The player at rank 1 at the end of the year, or now for the current year. */
  endLeader: string | undefined;
  scored: {
    /** Games with a score: the sets are known. */
    games: number;
    /** Games with the points of each set. */
    pointGames: number;
    /** The recorded sets. */
    sets: number;
    /** The recorded points. */
    points: number;
    /** The sets of all games. Games without a score count as the average of the games with one. */
    estimatedSets: number;
    /** The points of all games. Games without points count as the average of the games with points. */
    estimatedPoints: number;
    /** Wins after a loss of the first set. */
    comebacks: number;
    /** The set with the most points. */
    longestSet: { gameWinner: number; gameLoser: number; winner: string; loser: string; playedAt: number } | undefined;
  };
  tableTime: LeagueTableTime;
  achievements:
    | {
        total: number;
        /** Players that earned 1 or more achievements in the year. */
        earners: number;
        /** Most earned first, max 8. */
        types: { type: AchievementType; count: number }[];
        /** The type earned in the year by the fewest players. */
        rarest: { type: AchievementType; holders: number } | undefined;
        /** Most achievements in the year first, max 3. */
        topEarners: LeaguePlayerValue[];
      }
    | undefined;
  tournaments: { id: string; name: string; startDate: number; players: number; winner: string | undefined }[];
  seasons: { start: number; end: number; players: number; winner: string | undefined }[];
};

/** The time of a game when no game has a tracked time. */
export const DEFAULT_GAME_DURATION = 10 * 60 * 1_000;
/** Tracked games shorter or longer than this are left out, because the tracking was not stopped or not correct. */
const MIN_TRACKED_DURATION = 60 * 1_000;
const MAX_TRACKED_DURATION = 60 * 60 * 1_000;

/** The tracked time of the game in milliseconds, or undefined when the game has no usable tracked time. */
function trackedDuration(game: Game): number | undefined {
  const tracking = game.score?.tracking;
  if (!tracking) return undefined;
  const tenths = tracking.pointDeltas.flat().reduce((sum, delta) => sum + delta, 0) + tracking.endedAfter;
  const duration = tenths * 100;
  return duration >= MIN_TRACKED_DURATION && duration <= MAX_TRACKED_DURATION ? duration : undefined;
}

const pointsOf = (game: Game) =>
  (game.score?.setPoints ?? []).reduce((sum, set) => sum + set.gameWinner + set.gameLoser, 0);
const setsOf = (game: Game) => (game.score ? game.score.setsWon.gameWinner + game.score.setsWon.gameLoser : 0);

const top = <T>(items: T[], compare: (a: T, b: T) => number, count: number) => [...items].sort(compare).slice(0, count);

const increment = <K>(map: Map<K, number>, key: K, by = 1) => map.set(key, (map.get(key) ?? 0) + by);

/** The Wrapped of the whole league for the year. */
export function calculateLeagueWrapped(parent: TennisTable, year: number): LeagueWrapped {
  const { start, end } = yearRange(year);
  const inYear = (time: number) => time >= start && time < end;
  const allGames = parent.games;
  const games = allGames.filter((game) => inYear(game.playedAt));
  const previousYearGames = allGames.filter(
    (game) => game.playedAt >= yearRange(year - 1).start && game.playedAt < start,
  ).length;

  // Players, opponents and pairs
  const gamesPerPlayer = new Map<string, number>();
  const winsPerPlayer = new Map<string, number>();
  const opponents = new Map<string, Set<string>>();
  const pairs = new Map<string, LeaguePair>();
  for (const game of games) {
    increment(gamesPerPlayer, game.winner);
    increment(gamesPerPlayer, game.loser);
    increment(winsPerPlayer, game.winner);
    for (const [id, opponent] of [
      [game.winner, game.loser],
      [game.loser, game.winner],
    ]) {
      const set = opponents.get(id) ?? new Set<string>();
      set.add(opponent);
      opponents.set(id, set);
    }
    const players: [string, string] = game.winner < game.loser ? [game.winner, game.loser] : [game.loser, game.winner];
    const key = players.join("|");
    const pair = pairs.get(key) ?? { players, games: 0, wins: [0, 0] };
    pair.games++;
    pair.wins[players[0] === game.winner ? 0 : 1]++;
    pairs.set(key, pair);
  }
  const toValues = (map: Map<string, number>) => [...map].map(([playerId, value]) => ({ playerId, value }));
  const byValue = (a: LeaguePlayerValue, b: LeaguePlayerValue) => b.value - a.value;

  const career = new Map<string, { first: number; last: number; games: number; wins: number }>();
  for (const game of allGames) {
    for (const id of [game.winner, game.loser]) {
      const entry = career.get(id) ?? { first: game.playedAt, last: game.playedAt, games: 0, wins: 0 };
      entry.last = game.playedAt;
      entry.games++;
      if (id === game.winner) entry.wins++;
      career.set(id, entry);
    }
  }

  const bestWinRate = top(
    [...gamesPerPlayer]
      .filter(([, count]) => count >= TWIN_MIN_GAMES)
      .map(([playerId, count]) => ({ playerId, value: (winsPerPlayer.get(playerId) ?? 0) / count, games: count })),
    (a, b) => b.value - a.value || b.games - a.games,
    3,
  );

  // Time
  const gamesPerMonth = new Array<number>(12).fill(0);
  const gamesPerWeekday = new Array<number>(7).fill(0);
  const gamesPerHour = new Array<number>(24).fill(0);
  const gamesPerDay = new Map<number, number>();
  for (const game of games) {
    const date = new Date(game.playedAt);
    gamesPerMonth[date.getMonth()]++;
    gamesPerWeekday[(date.getDay() + 6) % 7]++;
    gamesPerHour[date.getHours()]++;
    increment(gamesPerDay, dayKey(game.playedAt));
  }
  let busiestDay: LeagueWrapped["busiestDay"];
  for (const [date, count] of gamesPerDay) {
    if (!busiestDay || count > busiestDay.games) busiestDay = { date, games: count };
  }

  // Win streaks in the year
  const streaks = new Map<string, number>();
  let longestWinStreak: LeagueWrapped["longestWinStreak"];
  for (const game of games) {
    const streak = (streaks.get(game.winner) ?? 0) + 1;
    streaks.set(game.winner, streak);
    streaks.set(game.loser, 0);
    if (!longestWinStreak || streak > longestWinStreak.games)
      longestWinStreak = { playerId: game.winner, games: streak };
  }

  // Ratings, upsets and leaders. Calculates the ratings like the leaderboard
  const limit = parent.client.gameLimitForRanked;
  const playersProjector = parent.eventStore.playersProjector;
  const known = new Set(parent.allPlayers.map((player) => player.id));
  const elo = new Map<string, number>();
  const gameCount = new Map<string, number>();
  const startElo = new Map<string, number>();
  const peakElo = new Map<string, number>();
  const isRanked = (id: string) => (gameCount.get(id) ?? 0) >= limit && playersProjector.getPlayer(id)?.active === true;
  const leader = (): string | undefined => {
    let best: { id: string; value: number } | undefined;
    for (const [id, value] of elo) {
      if (isRanked(id) && (!best || value > best.value)) best = { id, value };
    }
    return best?.id;
  };
  const leaderDays = new Map<string, number>();
  let endLeader: string | undefined;
  let currentDay: number | undefined;
  const closeDay = () => {
    endLeader = leader();
    if (endLeader) increment(leaderDays, endLeader);
  };
  let biggestUpset: LeagueUpset | undefined;
  let upsets = 0;

  for (const game of allGames) {
    if (!known.has(game.winner) || !known.has(game.loser)) continue;
    if (game.playedAt >= end) break;
    const winnerElo = elo.get(game.winner) ?? Elo.INITIAL_ELO;
    const loserElo = elo.get(game.loser) ?? Elo.INITIAL_ELO;
    if (game.playedAt >= start) {
      const day = dayKey(game.playedAt);
      if (currentDay !== undefined && day !== currentDay) closeDay();
      currentDay = day;
      for (const [id, value] of [
        [game.winner, winnerElo],
        [game.loser, loserElo],
      ] as const) {
        if (!startElo.has(id)) startElo.set(id, value);
      }
      const experienced =
        (gameCount.get(game.winner) ?? 0) >= PREDICTION_MIN_GAMES &&
        (gameCount.get(game.loser) ?? 0) >= PREDICTION_MIN_GAMES;
      if (experienced) {
        const winChance = Elo.expectedResult(winnerElo, loserElo);
        if (winChance < UPSET_WIN_CHANCE) upsets++;
        if (winChance < 0.5 && (!biggestUpset || winChance < biggestUpset.winChance)) {
          biggestUpset = { winner: game.winner, loser: game.loser, winChance, playedAt: game.playedAt };
        }
      }
    }
    const { winnersNewElo, losersNewElo } = Elo.calculateELO(winnerElo, loserElo);
    elo.set(game.winner, winnersNewElo);
    elo.set(game.loser, losersNewElo);
    peakElo.set(game.winner, Math.max(peakElo.get(game.winner) ?? Elo.INITIAL_ELO, winnersNewElo));
    peakElo.set(game.loser, Math.max(peakElo.get(game.loser) ?? Elo.INITIAL_ELO, losersNewElo));
    increment(gameCount, game.winner);
    increment(gameCount, game.loser);
  }
  if (currentDay !== undefined) closeDay();
  else endLeader = leader();

  const newPlayers: LeagueNewPlayer[] = [...career]
    .filter(([, entry]) => inYear(entry.first))
    .map(([playerId, entry]) => ({
      playerId,
      firstPlayedAt: entry.first,
      games: gamesPerPlayer.get(playerId) ?? 0,
      wins: winsPerPlayer.get(playerId) ?? 0,
      rating: elo.get(playerId) ?? Elo.INITIAL_ELO,
    }))
    .sort((a, b) => a.firstPlayedAt - b.firstPlayedAt);

  const retiredPlayers: LeagueRetiredPlayer[] = playersProjector.inactivePlayers
    .filter((player) => player.retiredAt !== undefined && inYear(player.retiredAt))
    .map((player) => {
      const entry = career.get(player.id);
      return {
        playerId: player.id,
        retiredAt: player.retiredAt!,
        firstPlayedAt: entry?.first,
        lastPlayedAt: entry?.last,
        games: entry?.games ?? 0,
        wins: entry?.wins ?? 0,
        peakRating: peakElo.get(player.id) ?? Elo.INITIAL_ELO,
      };
    })
    .sort((a, b) => a.retiredAt - b.retiredAt);

  const ratingClimbers = top(
    [...startElo].map(([playerId, value]) => {
      const endValue = elo.get(playerId) ?? value;
      return { playerId, start: value, end: endValue, change: endValue - value };
    }),
    (a, b) => b.change - a.change,
    3,
  ).filter((climber) => climber.change > 0);

  // Sets and points
  const scored: LeagueWrapped["scored"] = {
    games: 0,
    pointGames: 0,
    sets: 0,
    points: 0,
    estimatedSets: 0,
    estimatedPoints: 0,
    comebacks: 0,
    longestSet: undefined,
  };
  for (const game of games) {
    if (!game.score) continue;
    scored.games++;
    scored.sets += game.score.setsWon.gameWinner + game.score.setsWon.gameLoser;
    const setPoints = game.score.setPoints ?? [];
    if (setPoints.length > 0) scored.pointGames++;
    for (const set of setPoints) {
      scored.points += set.gameWinner + set.gameLoser;
      const total = set.gameWinner + set.gameLoser;
      const longest = scored.longestSet;
      if (!longest || total > longest.gameWinner + longest.gameLoser) {
        scored.longestSet = { ...set, winner: game.winner, loser: game.loser, playedAt: game.playedAt };
      }
    }
    if (setPoints.length > 1 && setPoints[0].gameLoser > setPoints[0].gameWinner) scored.comebacks++;
  }

  const estimate = (recorded: number, recordedGames: number) =>
    recordedGames > 0 ? recorded + (recorded / recordedGames) * (games.length - recordedGames) : 0;
  scored.estimatedSets = estimate(scored.sets, scored.games);
  scored.estimatedPoints = estimate(scored.points, scored.pointGames);

  // Time at the table. Tracked games give the time of each point. The other games are estimated from them
  let trackedTime = 0;
  let trackedPoints = 0;
  let trackedSets = 0;
  const durations: number[] = [];
  let longestGame: LeagueTableTime["longestGame"];
  const untimedGames: Game[] = [];
  for (const game of games) {
    const duration = trackedDuration(game);
    if (duration === undefined) {
      untimedGames.push(game);
      continue;
    }
    durations.push(duration);
    trackedTime += duration;
    trackedPoints += pointsOf(game);
    trackedSets += setsOf(game);
    if (!longestGame || duration > longestGame.duration) {
      longestGame = { winner: game.winner, loser: game.loser, duration, playedAt: game.playedAt };
    }
  }
  const averageGame = durations.length > 0 ? trackedTime / durations.length : DEFAULT_GAME_DURATION;
  const timePerPoint = trackedPoints > 0 ? trackedTime / trackedPoints : undefined;
  const timePerSet = trackedSets > 0 ? trackedTime / trackedSets : undefined;
  let total = trackedTime;
  for (const game of untimedGames) {
    const points = pointsOf(game);
    const sets = setsOf(game);
    if (points > 0 && timePerPoint !== undefined) total += points * timePerPoint;
    else if (sets > 0 && timePerSet !== undefined) total += sets * timePerSet;
    else total += averageGame;
  }
  const tableTime: LeagueTableTime = {
    total,
    timedGames: durations.length,
    averageGame: games.length > 0 ? total / games.length : 0,
    longestGame,
  };

  // Achievements
  let achievements: LeagueWrapped["achievements"];
  if (parent.achievements.isReady) {
    // Does nothing when the achievements come from a snapshot
    parent.achievements.calculateAchievements();
    const counts = new Map<AchievementType, number>();
    const holders = new Map<AchievementType, Set<string>>();
    const perPlayer = new Map<string, number>();
    let total = 0;
    for (const [playerId, list] of parent.achievements.achievementMap) {
      for (const achievement of list) {
        if (!inYear(achievement.earnedAt)) continue;
        total++;
        increment(counts, achievement.type);
        increment(perPlayer, playerId);
        const set = holders.get(achievement.type) ?? new Set<string>();
        set.add(playerId);
        holders.set(achievement.type, set);
      }
    }
    let rarest: { type: AchievementType; holders: number } | undefined;
    for (const [type, set] of holders) {
      if (!rarest || set.size < rarest.holders) rarest = { type, holders: set.size };
    }
    achievements = {
      total,
      earners: perPlayer.size,
      types: top(
        [...counts].map(([type, count]) => ({ type, count })),
        (a, b) => b.count - a.count,
        8,
      ),
      rarest,
      topEarners: top(toValues(perPlayer), byValue, 3),
    };
  }

  const tournaments = parent.tournaments
    .getTournaments()
    .filter((tournament) => inYear(tournament.startDate))
    .map((tournament) => ({
      id: tournament.id,
      name: tournament.name,
      startDate: tournament.startDate,
      players: tournament.signedUp.length,
      winner: tournament.winner,
    }));

  const seasons = parent.seasons
    .getSeasons()
    .filter((season) => inYear(season.start))
    .map((season) => {
      const leaderboard = season.getLeaderboard();
      const isOver = (parent.referenceTime ?? Date.now()) >= season.end;
      return {
        start: season.start,
        end: season.end,
        players: leaderboard.length,
        winner: isOver ? leaderboard[0]?.playerId : undefined,
      };
    });

  return {
    year,
    games: games.length,
    previousYearGames,
    players: gamesPerPlayer.size,
    newPlayers,
    retiredPlayers,
    daysPlayed: gamesPerDay.size,
    gamesPerMonth,
    gamesPerWeekday,
    gamesPerHour,
    busiestDay,
    mostGames: top(toValues(gamesPerPlayer), byValue, 5),
    mostWins: top(toValues(winsPerPlayer), byValue, 3),
    bestWinRate,
    mostOpponents: top(
      [...opponents].map(([playerId, set]) => ({ playerId, value: set.size })),
      byValue,
      3,
    ),
    topPairs: top([...pairs.values()], (a, b) => b.games - a.games, 5),
    ratingClimbers,
    longestWinStreak,
    biggestUpset,
    upsets,
    leaders: top(toValues(leaderDays), byValue, leaderDays.size),
    endLeader,
    scored,
    tableTime,
    achievements,
    tournaments,
    seasons,
  };
}

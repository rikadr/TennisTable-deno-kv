import { Elo } from "./elo";
import { compareRankOrder, RankOrderStats } from "./ranking/rank-order";
import { TennisTable } from "./tennis-table";
import { LeaderboardDTO, PlayerComparison, PlayerSummary } from "./types";

export class Leaderboard {
  private parent: TennisTable;

  private _leaderBoardCache: ReturnType<typeof this._getLeaderboard> | undefined;
  private _leaderBoardMapCache: ReturnType<typeof this._getLeaderboardMap> | undefined;
  private _playerSummaryCache: Map<string, ReturnType<typeof this._getPlayerSummary>> = new Map();
  private _playerComparisonCache: Map<string, ReturnType<typeof this._comparePlayers>> = new Map();

  constructor(parent: TennisTable) {
    this.parent = parent;
  }

  clearCaches() {
    this._leaderBoardCache = undefined;
    this._leaderBoardMapCache = undefined;
    this._playerSummaryCache = new Map();
    this._playerComparisonCache = new Map();
  }

  getLeaderboard(): LeaderboardDTO {
    if (this._leaderBoardCache !== undefined) return this._leaderBoardCache;
    const leaderboard = this._getLeaderboard();
    this._leaderBoardCache = leaderboard;
    return leaderboard;
  }

  private _getLeaderboard(): LeaderboardDTO {
    const leaderboardMap = this.getCachedLeaderboardMap();
    const isActive = (playerId: string) => this.parent.eventStore.playersProjector.getPlayer(playerId)?.active === true;

    const isRanked = (playerId: string) => this.parent.ranking.isRanked(playerId);

    const rankedPlayers: LeaderboardDTO["rankedPlayers"] = Array.from(leaderboardMap.values())
      .filter((player) => isRanked(player.id))
      .filter((player) => isActive(player.id))
      .sort((a, b) => compareRankOrder(this.rankOrderStats(a), this.rankOrderStats(b)))
      .map((player, index) => ({
        ...player,
        rank: index + 1,
      }));

    // An unranked player has no Elo, so the players with the most games come first
    const unrankedPlayers: LeaderboardDTO["unrankedPlayers"] = Array.from(leaderboardMap.values())
      .filter((player) => !isRanked(player.id))
      .filter((player) => isActive(player.id))
      .sort((a, b) => b.games.length - a.games.length);

    return {
      rankedPlayers,
      unrankedPlayers,
    };
  }

  getPlayerSummary(id: string) {
    if (this._playerSummaryCache.has(id)) {
      return this._playerSummaryCache.get(id)!;
    }

    const playerSummary = this._getPlayerSummary(id);
    if (playerSummary) {
      this._playerSummaryCache.set(id, playerSummary);
    }

    return playerSummary;
  }

  private _getPlayerSummary(id: string): PlayerSummary & {
    isRanked: boolean;
    rank?: number;
    streaks?: { longestWin: number; longestLose: number; currentWin: number; currentLose: number };
    pointsDistrubution: { oponentId: string; points: number }[];
    gamesDistribution: { oponentId: string; games: number }[];
  } {
    const leaderboardMap = this.getCachedLeaderboardMap();

    const player = leaderboardMap.get(id);
    if (!player)
      return {
        id,
        elo: Elo.INITIAL_ELO,
        wins: 0,
        loss: 0,
        games: [],
        name: this.parent.playerName(id),
        gamesDistribution: [],
        pointsDistrubution: [],
        isRanked: false,
      };

    const streaks = { longestWin: 0, longestLose: 0, currentWin: 0, currentLose: 0 };
    let winStreak = 0;
    let loseStreak = 0;
    player.games.forEach((game) => {
      if (game.result === "win") {
        winStreak += 1;
        loseStreak = 0;
        streaks.longestWin = Math.max(streaks.longestWin, winStreak);
      } else {
        winStreak = 0;
        loseStreak += 1;
        streaks.longestLose = Math.max(streaks.longestLose, loseStreak);
      }
    });
    streaks.currentWin = winStreak;
    streaks.currentLose = loseStreak;

    const playerIsRanked = this.parent.ranking.isRanked(id);

    const isActive = (playerId: string) => this.parent.eventStore.playersProjector.getPlayer(playerId)?.active === true;
    const ownStats = this.rankOrderStats(player);
    const playersAhead = Array.from(leaderboardMap.values()).filter(
      (otherPlayer) =>
        otherPlayer.id !== id &&
        this.parent.ranking.isRanked(otherPlayer.id) &&
        isActive(otherPlayer.id) &&
        compareRankOrder(this.rankOrderStats(otherPlayer), ownStats) < 0,
    ).length;

    // Points distrubution

    const pointsMap: Record<string, number> = {};
    for (const game of player.games) {
      pointsMap[game.oponent!] = (pointsMap[game.oponent!] || 0) + game.pointsDiff;
    }

    const pointsDistrubution = Object.keys(pointsMap)
      .map((oponentId) => ({ oponentId, points: pointsMap[oponentId] }))
      .sort((a, b) => b.points - a.points);

    // Games distrubution
    const gamesMap: Record<string, number> = {};
    for (const game of player.games) {
      gamesMap[game.oponent!] = (gamesMap[game.oponent!] || 0) + 1;
    }

    const gamesDistribution = Object.keys(gamesMap)
      .map((oponentId) => ({ oponentId, games: gamesMap[oponentId] }))
      .sort((a, b) => b.games - a.games);

    return {
      ...player,
      isRanked: playerIsRanked,
      rank: playerIsRanked ? playersAhead + 1 : undefined,
      streaks,
      pointsDistrubution,
      gamesDistribution,
    };
  }

  comparePlayers(players: string[]) {
    const key = players.sort().join(",");
    if (this._playerComparisonCache.has(key)) {
      return this._playerComparisonCache.get(key)!;
    }

    const playerComparison = this._comparePlayers(players);
    this._playerComparisonCache.set(key, playerComparison);
    return playerComparison;
  }

  private _comparePlayers(players: string[]): PlayerComparison {
    const graphData: PlayerComparison["graphData"] = [];
    if (players.length === 0) {
      return {
        allPlayers: this.parent.players.map((player) => player.name),
        graphData: [],
      };
    }

    // A player has a value in the graph only while ranked
    const graphEntry: Record<string, number> = {};
    Elo.eloCalculator(this.parent.games, this.parent.allPlayers, this.parent.ranking.starts, (map, game) => {
      if (players.includes(game.winner) || players.includes(game.loser)) {
        for (const playerId of [game.winner, game.loser]) {
          const player = map.get(playerId);
          if (players.includes(playerId) && player?.ranked) graphEntry[playerId] = player.elo;
        }
        if (Object.keys(graphEntry).length > 0) graphData.push({ ...graphEntry, time: game.playedAt });
      }
    });

    return {
      graphData,
      allPlayers: this.parent.players.map((p) => p.name).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase())),
    };
  }
  /** The values that order a player on the leaderboard. Players with the same Elo are ordered by the tiebreak rules */
  private rankOrderStats(player: PlayerSummary): RankOrderStats {
    return {
      elo: player.elo,
      wins: player.wins,
      games: player.games.length,
      firstGameAt: player.games[0]?.time,
      createdAt: this.parent.eventStore.playersProjector.getPlayer(player.id)?.createdAt ?? Infinity,
    };
  }

  getCachedLeaderboardMap() {
    if (this._leaderBoardMapCache !== undefined) return this._leaderBoardMapCache;
    const leaderboardMap = this._getLeaderboardMap();
    this._leaderBoardMapCache = leaderboardMap;
    return leaderboardMap;
  }

  private _getLeaderboardMap(): Map<string, PlayerSummary> {
    const leaderboardMap = new Map<string, PlayerSummary>();

    const getPlayer = (id: string): PlayerSummary => {
      const player = leaderboardMap.get(id);
      if (player) return player;
      leaderboardMap.set(id, {
        id,
        name: this.parent.playerName(id),
        elo: Elo.INITIAL_ELO,
        wins: 0,
        loss: 0,
        games: [],
      });
      return leaderboardMap.get(id)!;
    };

    const finalElo = Elo.eloCalculator(
      this.parent.games,
      this.parent.allPlayers,
      this.parent.ranking.starts,
      (map, game, pointsWon) => {
        const winner = getPlayer(game.winner);
        const loser = getPlayer(game.loser);
        const winnersNewElo = map.get(game.winner)!.elo;
        const losersNewElo = map.get(game.loser)!.elo;

        winner.games.push({
          time: game.playedAt,
          result: "win",
          oponent: loser.id,
          eloAfterGame: winnersNewElo,
          ranked: map.get(game.winner)!.ranked,
          pointsDiff: pointsWon,
          score: game.score,
        });
        loser.games.push({
          time: game.playedAt,
          result: "loss",
          oponent: winner.id,
          eloAfterGame: losersNewElo,
          ranked: map.get(game.loser)!.ranked,
          pointsDiff: -pointsWon,
          score: game.score,
        });

        winner.wins++;
        loser.loss++;

        winner.elo = winnersNewElo;
        loser.elo = losersNewElo;
      },
    );

    // A player can become ranked after the last game of the player, or with no games
    for (const [id, { ranked, elo }] of finalElo) {
      if (ranked) getPlayer(id).elo = elo;
    }

    return leaderboardMap;
  }
}

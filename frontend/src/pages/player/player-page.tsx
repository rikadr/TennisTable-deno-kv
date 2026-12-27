import { isDemo } from "../../client/demo/demo-tenant";
import { classNames } from "../../common/class-names";
import { fmtNum } from "../../common/number-utils";
import { Shimmer } from "../../common/shimmer";
import { useEventDbContext } from "../../wrappers/event-db-context";
import { ThemedPlaceNumber } from "../dashboard/themed-place-number";
import { ProfilePicture } from "./profile-picture";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { PlayerEloGraph } from "./player-elo-graph";
import { PlayerPointsDistrubution } from "./player-points-distribution";
import { PlayerGamesDistrubution } from "./player-games-distribution";
import { RelativeTime } from "../../common/date-utils";
import { OponentsScores } from "./oponents-scores";
import { session } from "../../services/auth";
import { PlayerAchievements } from "./player-achievements";
import { PLAYER_EARNED_ACHIEVEMENT_PARAM } from "./player-achievement-link";
import { PlayerPredictionsPage } from "./player-predictions-page";
import { PlayerSeasonStats } from "./player-season-stats";
import { PlayerPairings } from "./player-pairings";
import { ContentCard } from "./content-card";
import { PlayerExpectedScore } from "./player-expected-score";
import { usePlayerLinkSearch } from "../../hooks/use-player-link-search";
import { GameMarkers } from "../game/game-markers";
import { GameScoreLink } from "../game/game-score-link";
import { WaitForAchievements } from "../../common/wait-for-achievements";
import { wrappedYearAt } from "../../client/client-db/wrapped";

type TabType = "overview" | "games" | "statistics" | "achievements" | "predictions" | "season";
const tabs: { id: TabType; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "season", label: "Seasons" },
  { id: "games", label: "Recent Games" },
  { id: "statistics", label: "Statistics" },
  { id: "achievements", label: "Achievements" },
  { id: "predictions", label: "Predictions" },
];

export const PlayerPage: React.FC = () => {
  const { name: playerId } = useParams();
  const context = useEventDbContext();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const summary = context.leaderboard.getPlayerSummary(playerId || "");
  const leaderboard = context.leaderboard.getLeaderboard();
  const player = playerId ? context.eventStore.playersProjector.getPlayer(playerId) : undefined;
  const isActive = player?.active ?? true;
  const pendingGames = context.tournaments.findAllPendingGamesByPlayer(playerId);

  const seasons = context.seasons.getSeasons();
  const currentSeason = seasons.find((s) => Date.now() >= s.start && Date.now() <= s.end);
  const currentSeasonLeaderboard = currentSeason?.getLeaderboard();
  const playerSeasonStats = currentSeasonLeaderboard?.find((p) => p.playerId === playerId);
  const playerSeasonRank = playerSeasonStats
    ? currentSeasonLeaderboard!.findIndex((p) => p.playerId === playerId) + 1
    : undefined;

  const hasParticipatedInAnySeason = seasons.some((s) => s.getLeaderboard().some((p) => p.playerId === playerId));

  const activeTab = (searchParams.get("tab") as TabType) || "overview";
  const playerLinkSearch = usePlayerLinkSearch();

  const setActiveTab = (tab: TabType) => {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev);
      newParams.set("tab", tab);
      // The marked earned achievement belongs to the tab you leave.
      newParams.delete(PLAYER_EARNED_ACHIEVEMENT_PARAM);
      return newParams;
    });
  };

  const wrappedYear = wrappedYearAt(Date.now());
  const hasWrapped = !!playerId && context.wrapped.hasWrapped(playerId, wrappedYear);

  const isAdmin = session.isAuthenticated && session.sessionData?.role === "admin";

  return (
    <div className="max-w-7xl mx-auto px-1 md:px-4">
      <div className="bg-secondary-background text-secondary-text rounded-t-2xl shadow-sm px-6 md:px-8 py-4">
        <div className="flex gap-4">
          <div className="relative">
            <ProfilePicture playerId={playerId} border={8} size={150} shape="rounded" clickToEdit />
            {isActive && summary.isRanked && (
              <div className="absolute -bottom-1 -right-1">
                <Shimmer className="rounded-full" enabled={!!summary.rank && summary.rank <= 10}>
                  <ThemedPlaceNumber place={summary.rank} size="xs" />
                </Shimmer>
              </div>
            )}
            {!isActive && (
              <div className="absolute -bottom-1 -right-1 text-3xl drop-shadow-md" title="Retired">
                🏛️
              </div>
            )}
          </div>

          {/* Player Info */}
          <div className="flex-1 flex flex-col gap-2 text-secondary-text sm:flex-row sm:justify-between">
            <div>
              <h1 className="text-3xl xs:text-4xl sm:text-5xl font-bold mb-1">{context.playerName(playerId)}</h1>
              {!isActive && (
                <Link
                  to={`/hall-of-fame/${playerId}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1 mb-2 text-xs font-bold uppercase tracking-wider rounded-full bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-600 text-white shadow hover:from-amber-500 hover:via-yellow-400 hover:to-amber-500 transition-all"
                >
                  🏛️ Retired
                </Link>
              )}
              <div className="text-base space-y-1">
                {isActive &&
                  (summary.isRanked ? (
                    <div>
                      🏆 Overall Rank {fmtNum(summary.rank)} of {fmtNum(leaderboard.rankedPlayers.length)}
                    </div>
                  ) : (
                    <div>
                      <p>Not yet ranked overall.</p>
                      <p>
                        <span className="font-bold">
                          {fmtNum(summary.games.length)} of {fmtNum(context.client.gameLimitForRanked)}
                        </span>{" "}
                        required games played.
                      </p>
                    </div>
                  ))}
                {playerSeasonRank && (
                  <div className="text-secondary-text">
                    🍁 Season Rank {fmtNum(playerSeasonRank)} of {fmtNum(currentSeasonLeaderboard!.length)}
                  </div>
                )}
              </div>
              {hasWrapped && (
                <Link
                  to={`/player/${playerId}/wrapped?year=${wrappedYear}`}
                  className="inline-flex items-center gap-1.5 mt-3 px-4 py-1.5 text-sm font-bold rounded-full bg-tertiary-background text-tertiary-text ring-2 ring-tertiary-text/30 hover:bg-tertiary-background/80 transition-colors"
                >
                  🎁 Wrapped {wrappedYear}
                </Link>
              )}
            </div>
            <p className="text-2xl md:text-3xl font-bold">
              {fmtNum(summary.elo)} <span className="text-base font-light">points</span>
            </p>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="bg-secondary-background px-6 md:px-8">
        <div className="flex space-x-2 overflow-x-auto flex-nowrap scrollbar-hide">
          {tabs
            .filter((t) => {
              switch (t.id) {
                case "statistics":
                  return summary.games.length > 0;
                case "predictions":
                  // Unranked players still get the tab (gated behind a warning); retired players don't.
                  return isActive;
                case "season":
                  // Show tab if player has participated in any season
                  return hasParticipatedInAnySeason;
                default:
                  return true;
              }
            })
            .map((tab) => {
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={classNames(
                    "flex items-center py-2 px-4 border-b-4 font-medium text-sm transition-colors shrink-0 whitespace-nowrap",
                    activeTab === tab.id
                      ? "text-secondary-text border-secondary-text"
                      : "text-secondary-text/80 border-transparent hover:text-secondary-text hover:border-secondary-text border-dotted",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
        </div>
      </div>

      {/* Tab Content */}
      <div className="bg-secondary-background rounded-b-2xl shadow-sm p-2 sm:p-4 md:p-8 pt-2">
        {/* Overview Tab */}
        {activeTab === "overview" && (
          <div className="space-y-2 sm:space-y-6">
            {/* Pending tournament games */}
            {pendingGames.length > 0 && (
              <div className="bg-tertiary-background text-tertiary-text rounded-xl p-6 pt-3">
                <h3 className="text-lg font-semibold mb-4">Pending tournament games</h3>
                {pendingGames.map((tournament) => (
                  <div key={tournament.tournament.id} className="space-y-2 p-2">
                    <Link to={`/tournament?tournament=${tournament.tournament.id}`}>
                      <h3>{tournament.tournament.name}</h3>
                    </Link>
                    {tournament.games.map((game) => (
                      <Link
                        key={tournament.tournament.id + playerId + game.oponent}
                        // This player is player 1, so the group play tab opens the row of this player
                        to={`/tournament?tournament=${tournament.tournament.id}&player1=${playerId}&player2=${game.oponent}`}
                      >
                        <div className="relative w-full max-w-96 px-4 py-2 mt-2 rounded-lg flex items-center gap-x-4 h-12 hover:bg-secondary-background/70 bg-secondary-background ring-2 ring-secondary-text text-secondary-text">
                          <h2 className="absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2">VS</h2>
                          <div className="flex gap-3 items-center justify-center">
                            <ProfilePicture
                              playerId={playerId}
                              size={35}
                              shape="circle"
                              clickToEdit={false}
                              border={3}
                            />
                            <h3>{context.playerName(playerId)}</h3>
                          </div>
                          <div className="grow" />
                          <div className="flex gap-3 items-center justify-center">
                            <h3>{context.playerName(game.oponent)}</h3>

                            <ProfilePicture
                              playerId={game.oponent}
                              size={35}
                              shape="circle"
                              clickToEdit={false}
                              border={3}
                            />
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {/* Score Timeline */}
            <ContentCard title="Score Timeline">
              {playerId && summary.games.length > 0 && (
                <div className="bg-primary-background rounded-lg -mx-2">
                  <PlayerEloGraph playerId={playerId} />
                  <div className="m-auto w-fit"></div>
                </div>
              )}
            </ContentCard>

            {/* Expected score simulation for unranked and retired players */}
            {playerId && (!isActive || !summary.isRanked) && summary.games.length > 0 && (
              <PlayerExpectedScore playerId={playerId} retired={!isActive} />
            )}

            {/* Quick Stats */}
            {summary.games.length > 0 && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4 text-primary-text">
                <div className="bg-primary-background rounded-lg p-4">
                  <p className="text-sm  mb-1">Win Rate</p>

                  <p className="text-2xl font-bold">{fmtNum(100 * (summary.wins / (summary.wins + summary.loss)))}%</p>
                </div>
                <div className="bg-primary-background rounded-lg p-4">
                  <p className="text-sm  mb-1">Win / Loss Ratio</p>
                  <p className="text-2xl font-bold">
                    {summary.loss === 0 ? "∞" : fmtNum(summary.wins / summary.loss, { digits: 1 })}
                  </p>
                </div>
                {summary.streaks && (
                  <>
                    <div className="bg-primary-background rounded-lg p-4">
                      <p className="text-sm  mb-1">Longest Win Streak</p>
                      <p className="text-2xl font-bold">
                        🏆🔥 {fmtNum(summary.streaks.longestWin)}{" "}
                        <span className="text-lg font-normal">game{summary.streaks.longestWin > 1 && "s"}</span>
                      </p>
                      {summary.streaks.currentWin > 0 && (
                        <p className="text-sm mt-1">
                          Current: {fmtNum(summary.streaks.currentWin)} game{summary.streaks.currentWin > 1 && "s"}
                        </p>
                      )}
                    </div>
                    <div className="bg-primary-background rounded-lg p-4">
                      <p className="text-sm  mb-1">Longest Lose Streak</p>
                      <p className="text-2xl font-bold">
                        💔🔥 {fmtNum(summary.streaks.longestLose)}{" "}
                        <span className="text-lg font-normal">game{summary.streaks.longestLose > 1 && "s"}</span>
                      </p>
                      {summary.streaks.currentLose > 0 && (
                        <p className="text-sm mt-1">
                          Current: {fmtNum(summary.streaks.currentLose)} game{summary.streaks.currentLose > 1 && "s"}
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Recent Games Tab */}
        {activeTab === "games" && (
          <div className="bg-primary-background text-primary-text rounded-xl px-1">
            <table className="w-full text-primary-text border-collapse">
              <thead className="border-b border-primary-text/50">
                <tr className="text-xs xs:text-sm md:text-base text-primary-text">
                  <th className="py-1 px-1 xs:px-2 md:px-3 text-left font-medium">Opponent</th>
                  <th className="py-1 px-1"></th>
                  <th className="py-1 px-1 xs:px-2 text-right font-medium">Pts</th>
                  <th className="py-1 px-1 xs:px-2 md:px-3 text-left font-medium">Score</th>
                  <th className="py-1 px-1 xs:px-2 md:px-3 text-left font-normal">Time</th>
                  <th className="py-1 px-1 xs:px-2 md:px-3 text-left font-normal">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-primary-text/50 text-xs xs:text-sm md:text-base">
                {summary.games
                  .toReversed()
                  .slice(0, isAdmin ? undefined : 10)
                  .map((game) => (
                    <tr key={game.time}>
                      <td className="py-1 px-1 xs:px-2 md:px-3 w-full max-w-0">
                        <Link
                          to={{ pathname: "/player/" + game.oponent, search: playerLinkSearch }}
                          className="block truncate font-medium hover:underline"
                        >
                          {context.playerName(game.oponent)}
                        </Link>
                      </td>
                      <td className="py-1 px-1 w-[1%] whitespace-nowrap">
                        <span className="text-base xs:text-2xl md:text-3xl">{game.result === "win" ? "🏆" : "💔"}</span>
                      </td>
                      <td className="py-1 px-1 xs:px-2 text-right w-[1%] whitespace-nowrap">
                        <span className="font-medium">
                          {game.result === "win" ? "+" : ""}
                          {fmtNum(game.pointsDiff)}
                        </span>
                      </td>
                      <td className="py-1 px-1 xs:px-2 md:px-3 w-[1%] whitespace-nowrap">
                        <GameScoreLink playedAt={game.time} className="block">
                          {game.score ? (
                            <>
                              <div className="font-medium">
                                {game.result === "win"
                                  ? `${game.score?.setsWon.gameWinner} - ${game.score?.setsWon.gameLoser}`
                                  : `${game.score?.setsWon.gameLoser} - ${game.score?.setsWon.gameWinner}`}
                                <GameMarkers score={game.score} />
                              </div>
                              {game.score.setPoints && (
                                <div className="font-light italic text-xs md:text-sm whitespace-nowrap">
                                  {game.result === "win"
                                    ? game.score.setPoints.map((set) => `${set.gameWinner}-${set.gameLoser}`).join(", ")
                                    : game.score.setPoints
                                        .map((set) => `${set.gameLoser}-${set.gameWinner}`)
                                        .join(", ")}
                                </div>
                              )}
                            </>
                          ) : (
                            // A game with no score still opens its details page
                            <span className="opacity-40">-</span>
                          )}
                        </GameScoreLink>
                      </td>
                      <td className="py-1 px-1 xs:px-2 md:px-3 w-[1%] whitespace-nowrap">
                        <RelativeTime date={new Date(game.time)} variant="auto" />
                      </td>
                      <td className="py-1 px-1 xs:px-2 md:px-3 w-[1%] whitespace-nowrap">
                        <div className="flex gap-1 md:gap-2">
                          <button
                            className="text-xs text-tertiary-text bg-tertiary-background hover:bg-tertiary-background/50 px-1.5 md:px-2 py-0.5 md:py-1 rounded-md whitespace-nowrap"
                            onClick={() => navigate(`/1v1?player1=${playerId}&player2=${game.oponent}`)}
                          >
                            <span className="md:hidden">1v1</span>
                            <span className="hidden md:inline">👥🥊 Compare 1v1</span>
                          </button>
                          {Date.now() - game.time < 7 * 24 * 60 * 60 * 1000 && (
                            <button
                              className="text-xs text-tertiary-text bg-tertiary-background hover:bg-tertiary-background/50 px-1.5 md:px-2 py-0.5 md:py-1 rounded-md whitespace-nowrap"
                              onClick={() =>
                                navigate(
                                  `/game/edit/score?gameId=${context.games.find((g) => g.playedAt === game.time)?.id}`,
                                )
                              }
                            >
                              Edit
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <p className="m-2">{isAdmin || isDemo() ? "" : "Log in as admin to see full list"}</p>
          </div>
        )}

        {activeTab === "statistics" && (
          <div className="space-y-6">
            <div className="grid grid-flow-row lg:grid-cols-2 gap-6">
              {playerId && (
                <ContentCard title="Points Exchanged" description="Net points gained/lost to your opponents">
                  <PlayerPointsDistrubution playerId={playerId} />
                </ContentCard>
              )}

              {playerId && (
                <ContentCard title="Opponent Frequency" description="Relative frequency of opponents you play">
                  <PlayerGamesDistrubution playerId={playerId} />
                </ContentCard>
              )}

              {playerId && (
                <ContentCard title="Opponent scores" description="Relative score of opponents you play">
                  <OponentsScores playerId={playerId} />
                </ContentCard>
              )}

              {playerId && <PlayerPairings playerId={playerId} />}
            </div>
          </div>
        )}
        {activeTab === "achievements" && playerId && (
          <WaitForAchievements>
            <PlayerAchievements playerId={playerId} />
          </WaitForAchievements>
        )}
        {activeTab === "predictions" && playerId && (
          <PlayerPredictionsPage playerId={playerId} isRanked={summary.isRanked} />
        )}
        {activeTab === "season" && playerId && <PlayerSeasonStats playerId={playerId} />}
      </div>
    </div>
  );
};

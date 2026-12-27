import React from "react";
import ConfettiExplosion from "react-confetti-explosion";
import { Link } from "react-router-dom";
import { DEFAULT_GAME_DURATION, LeagueWrapped, LeaguePlayerValue } from "../../client/client-db/league-wrapped";
import { TennisTable } from "../../client/client-db/tennis-table";
import { maxIndex } from "../../client/client-db/wrapped";
import { classNames } from "../../common/class-names";
import { fmtNum } from "../../common/number-utils";
import { getAchievementLabel } from "../player/player-achievements";
import { ProfilePicture } from "../player/profile-picture";
import {
  BarChart,
  BigNumber,
  Kicker,
  MONTHS,
  PlayerChip,
  Rise,
  Spacer,
  WEEKDAYS,
  hourLabel,
  percent,
  plural,
  shortDate,
} from "./wrapped-slides";
import { WrappedSlide, WrappedTone } from "./wrapped-story";

/** The URL of the League Wrapped of the year. */
export const leagueWrappedPath = (year: number) => `/league-wrapped/${year}`;

type SlideProps = { context: TennisTable; wrapped: LeagueWrapped };

/** A numbered list of players with a value each. The first player is larger. */
const PlayerList = <T extends LeaguePlayerValue>({
  context,
  entries,
  format,
  delay = 400,
  compact = false,
}: {
  context: TennisTable;
  entries: T[];
  format: (entry: T) => string;
  delay?: number;
  compact?: boolean;
}) => (
  <ol className={compact ? "space-y-2" : "space-y-4"}>
    {entries.map((entry, i) => {
      const large = i === 0 && !compact;
      return (
        <Rise key={entry.playerId} delay={delay + i * 200}>
          <li className="flex items-center gap-3">
            <span className={classNames("font-black tabular-nums w-8", large ? "text-4xl" : "text-2xl")}>{i + 1}</span>
            <ProfilePicture playerId={entry.playerId} size={large ? 64 : 40} shape="circle" border={3} />
            <div className="min-w-0 flex-1">
              <p className={classNames("font-bold truncate", large ? "text-2xl" : "text-lg")}>
                {context.playerName(entry.playerId)}
              </p>
              <p className="text-sm opacity-80">{format(entry)}</p>
            </div>
          </li>
        </Rise>
      );
    })}
  </ol>
);

const IntroSlide: React.FC<SlideProps> = ({ context, wrapped }) => (
  <>
    <Kicker>League Wrapped</Kicker>
    <Spacer />
    <div className="flex flex-col items-center text-center gap-6">
      <div className="animate-wrapped-pop text-[min(40vw,10rem)] leading-none" style={{ animationDelay: "150ms" }}>
        🏓
      </div>
      <Rise delay={400}>
        <p className="text-[min(30vw,8rem)] sm:text-8xl font-black leading-none tracking-tighter">{wrapped.year}</p>
      </Rise>
      <Rise delay={650}>
        <p className="text-2xl font-bold">{context.client.name},</p>
        <p className="text-xl">this is the year of the league.</p>
      </Rise>
    </div>
    <Spacer />
    <Rise delay={1_000} className="text-center text-sm opacity-70">
      Tap to continue
    </Rise>
  </>
);

const GamesSlide: React.FC<SlideProps> = ({ wrapped }) => {
  const change = wrapped.previousYearGames > 0 ? wrapped.games / wrapped.previousYearGames - 1 : undefined;
  return (
    <>
      <Kicker>Games played</Kicker>
      <Spacer />
      <Rise delay={100}>
        <p className="text-2xl font-bold">In {wrapped.year} the league played</p>
      </Rise>
      <BigNumber value={wrapped.games} />
      <Rise delay={500}>
        <p className="text-2xl font-bold">games on {plural(wrapped.daysPlayed, "day")}.</p>
      </Rise>
      <Rise delay={1_400} className="mt-8 text-lg space-y-3">
        <p>
          <span className="font-black">{plural(wrapped.players, "player")}</span> played 1 or more games.
        </p>
        <p>
          That is{" "}
          <span className="font-black">{fmtNum(wrapped.games / Math.max(1, wrapped.daysPlayed), { digits: 1 })}</span>{" "}
          games on each day with games.
        </p>
        {change !== undefined && (
          <p>
            {change >= 0 ? "📈" : "📉"} {fmtNum(Math.round(change * 100), { signedPositive: true })}% compared to{" "}
            {wrapped.year - 1} ({fmtNum(wrapped.previousYearGames)} games).
          </p>
        )}
      </Rise>
      <Spacer />
    </>
  );
};

/** The most cards on a slide. More cards go on the next slide. */
const CARDS_PER_SLIDE = 6;

const chunk = <T,>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

const monthYear = (time: number) => new Date(time).toLocaleDateString("en-US", { month: "short", year: "numeric" });

const PlayerCard: React.FC<{
  context: TennisTable;
  playerId: string;
  delay: number;
  lines: string[];
  faded?: boolean;
}> = ({ context, playerId, delay, lines, faded }) => (
  <div
    className="animate-wrapped-pop rounded-2xl ring-2 ring-current p-3 flex flex-col items-center text-center min-w-0"
    style={{ animationDelay: `${delay}ms` }}
  >
    <div className={classNames(faded && "grayscale")}>
      <ProfilePicture playerId={playerId} size={56} shape="circle" border={2} />
    </div>
    <p className="font-black mt-2 truncate w-full text-center">{context.playerName(playerId)}</p>
    {lines.map((line) => (
      <p key={line} className="text-xs opacity-80 leading-snug">
        {line}
      </p>
    ))}
  </div>
);

const CardsSlide: React.FC<{
  kicker: string;
  title: string | undefined;
  children: React.ReactNode;
}> = ({ kicker, title, children }) => (
  <>
    <Kicker>{kicker}</Kicker>
    {title && (
      <Rise delay={100} className="mt-2">
        <p className="text-2xl font-bold">{title}</p>
      </Rise>
    )}
    <Spacer />
    <div className="grid grid-cols-2 gap-3">{children}</div>
    <Spacer />
  </>
);

const pageKicker = (name: string, page: number, pages: number) => (pages > 1 ? `${name} · ${page + 1}/${pages}` : name);

function newPlayerSlides(context: TennisTable, wrapped: LeagueWrapped): SlideWithoutTone[] {
  const pages = chunk(wrapped.newPlayers, CARDS_PER_SLIDE);
  return pages.map((players, page) => ({
    id: `new-players-${page}`,
    content: (
      <CardsSlide
        kicker={pageKicker("New players", page, pages.length)}
        title={page === 0 ? `Welcome to ${plural(wrapped.newPlayers.length, "new player")}!` : undefined}
      >
        {players.map((player, i) => (
          <PlayerCard
            key={player.playerId}
            context={context}
            playerId={player.playerId}
            delay={300 + i * 150}
            lines={[
              `First game ${shortDate(player.firstPlayedAt)}`,
              `${plural(player.games, "game")} · ${percent(player.wins / Math.max(1, player.games))} wins`,
              `Rating ${fmtNum(Math.round(player.rating))}`,
            ]}
          />
        ))}
      </CardsSlide>
    ),
  }));
}

function retiredPlayerSlides(context: TennisTable, wrapped: LeagueWrapped): SlideWithoutTone[] {
  const pages = chunk(wrapped.retiredPlayers, CARDS_PER_SLIDE);
  return pages.map((players, page) => ({
    id: `retired-players-${page}`,
    content: (
      <CardsSlide
        kicker={pageKicker("Retired players", page, pages.length)}
        title={
          page === 0
            ? `${plural(wrapped.retiredPlayers.length, "player")} left the league. Thank you for the games!`
            : undefined
        }
      >
        {players.map((player, i) => (
          <PlayerCard
            key={player.playerId}
            context={context}
            playerId={player.playerId}
            delay={300 + i * 150}
            faded
            lines={[
              `Retired ${shortDate(player.retiredAt)}`,
              player.games > 0
                ? `${plural(player.games, "game")} · ${percent(player.wins / player.games)} wins`
                : "No games",
              ...(player.firstPlayedAt !== undefined ? [`Played since ${monthYear(player.firstPlayedAt)}`] : []),
              ...(player.games > 0 ? [`Peak rating ${fmtNum(Math.round(player.peakRating))}`] : []),
            ]}
          />
        ))}
      </CardsSlide>
    ),
  }));
}

const MostGamesSlide: React.FC<SlideProps> = ({ context, wrapped }) => (
  <>
    <Kicker>The most active players</Kicker>
    <Rise delay={100} className="mt-2">
      <p className="text-2xl font-bold">These players were at the table the most.</p>
    </Rise>
    <Spacer />
    <PlayerList context={context} entries={wrapped.mostGames} format={(entry) => plural(entry.value, "game")} />
    <Spacer />
  </>
);

const WinnersSlide: React.FC<SlideProps> = ({ context, wrapped }) => (
  <>
    <Kicker>The winners</Kicker>
    <Spacer />
    <Rise delay={100}>
      <p className="text-xl font-bold mb-3">🏆 Most wins</p>
    </Rise>
    <PlayerList
      context={context}
      entries={wrapped.mostWins}
      format={(entry) => plural(entry.value, "win")}
      delay={300}
      compact
    />
    {wrapped.bestWinRate.length > 0 && (
      <>
        <Rise delay={1_200} className="mt-8">
          <p className="text-xl font-bold mb-3">🎯 Best win rate</p>
        </Rise>
        <PlayerList
          context={context}
          entries={wrapped.bestWinRate}
          format={(entry) => `${percent(entry.value)} of ${plural(entry.games, "game")}`}
          delay={1_400}
          compact
        />
      </>
    )}
    <Spacer />
  </>
);

const PairsSlide: React.FC<SlideProps> = ({ context, wrapped }) => (
  <>
    <Kicker>The top rivalries</Kicker>
    <Rise delay={100} className="mt-2">
      <p className="text-2xl font-bold">These players played each other the most.</p>
    </Rise>
    <Spacer />
    <ol className="space-y-4">
      {wrapped.topPairs.map((pair, i) => (
        <Rise key={pair.players.join("|")} delay={400 + i * 200}>
          <li className="flex items-center gap-3">
            <span className="font-black tabular-nums w-6 text-2xl">{i + 1}</span>
            <div className="flex -space-x-3 shrink-0">
              <ProfilePicture playerId={pair.players[0]} size={44} shape="circle" border={2} />
              <ProfilePicture playerId={pair.players[1]} size={44} shape="circle" border={2} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold truncate">
                {context.playerName(pair.players[0])} vs {context.playerName(pair.players[1])}
              </p>
              <p className="text-sm opacity-80">
                {plural(pair.games, "game")} · {pair.wins[0]}–{pair.wins[1]}
              </p>
            </div>
          </li>
        </Rise>
      ))}
    </ol>
    <Spacer />
  </>
);

const SocialSlide: React.FC<SlideProps> = ({ context, wrapped }) => (
  <>
    <Kicker>The most social players</Kicker>
    <Rise delay={100} className="mt-2">
      <p className="text-2xl font-bold">These players played the most different opponents.</p>
    </Rise>
    <Spacer />
    <PlayerList
      context={context}
      entries={wrapped.mostOpponents}
      format={(entry) => `${plural(entry.value, "opponent")} of ${wrapped.players - 1}`}
    />
    <Spacer />
  </>
);

const ClimbersSlide: React.FC<SlideProps> = ({ context, wrapped }) => (
  <>
    <Kicker>Form of the year</Kicker>
    <Spacer />
    {wrapped.ratingClimbers.length > 0 && (
      <>
        <Rise delay={100}>
          <p className="text-xl font-bold mb-3">🚀 The largest rating gains</p>
        </Rise>
        <ol className="space-y-3">
          {wrapped.ratingClimbers.map((climber, i) => (
            <Rise key={climber.playerId} delay={300 + i * 200}>
              <li className="flex items-center gap-3">
                <span className="font-black w-6 text-2xl">{i + 1}</span>
                <PlayerChip context={context} playerId={climber.playerId} size={40} />
                <span className="ml-auto text-right">
                  <span className="block text-2xl font-black tabular-nums">
                    {fmtNum(Math.round(climber.change), { signedPositive: true })}
                  </span>
                  <span className="block text-xs opacity-80 tabular-nums">
                    {fmtNum(Math.round(climber.start))} → {fmtNum(Math.round(climber.end))}
                  </span>
                </span>
              </li>
            </Rise>
          ))}
        </ol>
      </>
    )}
    {wrapped.longestWinStreak && wrapped.longestWinStreak.games >= 2 && (
      <Rise delay={1_200} className="mt-10 rounded-2xl ring-2 ring-current p-4">
        <p className="text-sm font-bold uppercase tracking-widest opacity-80">🔥 The longest win streak</p>
        <p className="text-6xl font-black mt-1">{wrapped.longestWinStreak.games}</p>
        <p className="text-lg">
          wins in a row by <span className="font-black">{context.playerName(wrapped.longestWinStreak.playerId)}</span>
        </p>
      </Rise>
    )}
    <Spacer />
  </>
);

const UpsetSlide: React.FC<SlideProps> = ({ context, wrapped }) => {
  const upset = wrapped.biggestUpset!;
  return (
    <>
      <Kicker>The biggest upset</Kicker>
      <Spacer />
      <Rise delay={100}>
        <p className="text-2xl font-bold">{context.playerName(upset.winner)} had a win chance of only</p>
      </Rise>
      <BigNumber value={Math.round(upset.winChance * 100)} suffix="%" />
      <Rise delay={600}>
        <p className="text-2xl font-bold">and won against {context.playerName(upset.loser)}.</p>
        <p className="text-lg opacity-80 mt-1">{shortDate(upset.playedAt)}</p>
      </Rise>
      <Rise delay={1_200} className="mt-8 flex items-center justify-center gap-4">
        <ProfilePicture playerId={upset.winner} size={80} shape="circle" border={4} />
        <span className="text-3xl font-black">vs</span>
        <div className="opacity-60">
          <ProfilePicture playerId={upset.loser} size={64} shape="circle" border={2} />
        </div>
      </Rise>
      <Rise delay={1_800} className="mt-8 text-lg">
        The league had <span className="font-black">{plural(wrapped.upsets, "upset")}</span> with a win chance below 35%
        for the winner.
      </Rise>
      <Spacer />
    </>
  );
};

const LeadersSlide: React.FC<SlideProps> = ({ context, wrapped }) => {
  const endLeader = wrapped.endLeader!;
  return (
    <>
      <Kicker>Number 1</Kicker>
      <Spacer />
      <div className="flex flex-col items-center text-center">
        <Rise delay={100}>
          <p className="text-2xl font-bold">The year ends with number 1</p>
        </Rise>
        <div className="animate-wrapped-pop my-6" style={{ animationDelay: "700ms" }}>
          <ProfilePicture playerId={endLeader} size={140} shape="circle" border={6} />
        </div>
        <div className="absolute left-1/2 top-1/2">
          <ConfettiExplosion particleCount={100} force={0.6} width={900} duration={3_000} />
        </div>
        <Rise delay={1_000}>
          <p className="text-4xl font-black">👑 {context.playerName(endLeader)}</p>
        </Rise>
      </div>
      {wrapped.leaders.length > 0 && (
        <Rise delay={1_600} className="mt-8">
          <p className="text-sm font-bold uppercase tracking-widest opacity-80 mb-2">
            {plural(wrapped.leaders.length, "player")} at number 1 at the end of a day
          </p>
          <ol className="space-y-1">
            {wrapped.leaders.slice(0, 5).map((leader) => (
              <li key={leader.playerId} className="flex items-center gap-2">
                <PlayerChip context={context} playerId={leader.playerId} size={28} />
                <span className="ml-auto font-bold tabular-nums">{plural(leader.value, "day")}</span>
              </li>
            ))}
          </ol>
        </Rise>
      )}
      <Spacer />
    </>
  );
};

const TimeSlide: React.FC<SlideProps> = ({ wrapped }) => {
  const month = maxIndex(wrapped.gamesPerMonth);
  const weekday = maxIndex(wrapped.gamesPerWeekday);
  return (
    <>
      <Kicker>Prime time</Kicker>
      <Spacer />
      <Rise delay={100}>
        <p className="text-2xl font-bold">The busiest month was</p>
        <p className="text-6xl font-black tracking-tight mt-1">{MONTHS[month]}</p>
        <p className="text-lg">with {plural(wrapped.gamesPerMonth[month], "game")}.</p>
      </Rise>
      <BarChart values={wrapped.gamesPerMonth} labels={MONTHS.map((name) => name[0])} highlight={month} />
      <Rise delay={1_400} className="mt-6 space-y-2 text-lg">
        <p>
          📅 The busiest weekday: <span className="font-black">{WEEKDAYS[weekday]}</span>
        </p>
        {wrapped.busiestDay && (
          <p>
            🗓️ The busiest day: <span className="font-black">{plural(wrapped.busiestDay.games, "game")}</span> on{" "}
            {shortDate(wrapped.busiestDay.date)}
          </p>
        )}
      </Rise>
      <Spacer />
    </>
  );
};

const HoursSlide: React.FC<SlideProps> = ({ wrapped }) => {
  const hour = maxIndex(wrapped.gamesPerHour);
  const played = wrapped.gamesPerHour.flatMap((count, i) => (count > 0 ? [i] : []));
  let first = played[0] ?? 8;
  let last = played[played.length - 1] ?? 16;
  while (last - first < 7) {
    if (first > 0) first--;
    if (last - first < 7 && last < 23) last++;
  }
  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const lunch = wrapped.gamesPerHour.slice(11, 13).reduce((sum, count) => sum + count, 0);
  return (
    <>
      <Kicker>Hours at the table</Kicker>
      <Spacer />
      <Rise delay={100}>
        <p className="text-2xl font-bold">The league plays most at</p>
        <p className="text-6xl font-black tracking-tight mt-1">{hourLabel(hour)}</p>
        <p className="text-lg">with {plural(wrapped.gamesPerHour[hour], "game")} in that hour.</p>
      </Rise>
      <BarChart
        values={hours.map((h) => wrapped.gamesPerHour[h])}
        labels={hours.map((h) => String(h))}
        highlight={hour - first}
      />
      <Rise delay={1_400} className="mt-6 text-lg">
        🥪 From 11:00 to 13:00: <span className="font-black">{percent(lunch / wrapped.games)}</span> of all games
      </Rise>
      <Spacer />
    </>
  );
};

const PointsSlide: React.FC<SlideProps> = ({ context, wrapped }) => {
  const { scored } = wrapped;
  const longest = scored.longestSet;
  const hasPoints = scored.pointGames > 0;
  // Games without a recorded score count as the average of the games with one
  const pointsEstimated = scored.pointGames < wrapped.games;
  const setsEstimated = scored.games < wrapped.games;
  const isEstimated = hasPoints ? pointsEstimated : setsEstimated;
  return (
    <>
      <Kicker>Point by point</Kicker>
      <Spacer />
      <Rise delay={100}>
        <p className="text-2xl font-bold">The league played {isEstimated ? "about" : ""}</p>
      </Rise>
      <BigNumber value={Math.round(hasPoints ? scored.estimatedPoints : scored.estimatedSets)} />
      <Rise delay={500}>
        <p className="text-2xl font-bold">{hasPoints ? "points." : "sets."}</p>
      </Rise>
      <Rise delay={1_200} className="mt-8 grid grid-cols-2 gap-3">
        {hasPoints && (
          <div className="rounded-2xl ring-2 ring-current p-3">
            <p className="text-3xl font-black">
              {setsEstimated && "~"}
              {fmtNum(Math.round(scored.estimatedSets))}
            </p>
            <p className="text-sm">sets</p>
          </div>
        )}
        <div className="rounded-2xl ring-2 ring-current p-3">
          <p className="text-3xl font-black">{fmtNum(scored.comebacks)}</p>
          <p className="text-sm">wins after a lost first set</p>
        </div>
        {isEstimated && (
          <p className="col-span-2 text-sm opacity-80">
            {hasPoints
              ? `The points of ${fmtNum(scored.pointGames)} of ${plural(wrapped.games, "game")} are recorded (${percent(scored.pointGames / wrapped.games)}). The app estimates the other games from the average: ${fmtNum(Math.round(scored.points / scored.pointGames))} points for each game.`
              : `The sets of ${fmtNum(scored.games)} of ${plural(wrapped.games, "game")} are recorded. The app estimates the other games from the average.`}
          </p>
        )}
      </Rise>
      {longest && (
        <Rise delay={1_800} className="mt-4 rounded-2xl ring-2 ring-current p-3">
          <p className="text-xs font-bold uppercase tracking-widest opacity-80">The longest set</p>
          <p className="text-3xl font-black tabular-nums">
            {Math.max(longest.gameWinner, longest.gameLoser)}–{Math.min(longest.gameWinner, longest.gameLoser)}
          </p>
          <p className="text-sm">
            {context.playerName(longest.winner)} vs {context.playerName(longest.loser)}, {shortDate(longest.playedAt)}
          </p>
        </Rise>
      )}
      <Spacer />
    </>
  );
};

const HOUR = 60 * 60 * 1_000;

/** "2 days and 5 hours", "5 hours and 12 minutes" or "12 minutes". */
const durationText = (ms: number) => {
  const minutes = Math.round(ms / 60_000);
  const days = Math.floor(minutes / (24 * 60));
  const hours = Math.floor((minutes % (24 * 60)) / 60);
  const rest = minutes % 60;
  if (days > 0) return hours > 0 ? `${plural(days, "day")} and ${plural(hours, "hour")}` : plural(days, "day");
  if (hours > 0) return rest > 0 ? `${plural(hours, "hour")} and ${plural(rest, "minute")}` : plural(hours, "hour");
  return plural(rest, "minute");
};

/** "10:39": minutes and seconds. */
const minutesText = (ms: number) => {
  const totalSeconds = Math.round(ms / 1_000);
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
};

const TableTimeSlide: React.FC<SlideProps> = ({ context, wrapped }) => {
  const { tableTime } = wrapped;
  const hours = tableTime.total / HOUR;
  const isMeasured = tableTime.timedGames === wrapped.games;
  return (
    <>
      <Kicker>Time at the table</Kicker>
      <Spacer />
      <Rise delay={100}>
        <p className="text-2xl font-bold">The table was in use for {isMeasured ? "" : "about"}</p>
      </Rise>
      <BigNumber value={Math.round(hours)} />
      <Rise delay={500}>
        <p className="text-2xl font-bold">hours.</p>
        <p className="text-lg mt-1">That is {durationText(tableTime.total)} without a break.</p>
      </Rise>
      <Rise delay={1_200} className="mt-8 grid grid-cols-2 gap-3">
        <div className="rounded-2xl ring-2 ring-current p-3">
          <p className="text-3xl font-black tabular-nums">{fmtNum(hours / 7.5, { digits: 1 })}</p>
          <p className="text-sm">work days of 7.5 hours</p>
        </div>
        <div className="rounded-2xl ring-2 ring-current p-3">
          <p className="text-3xl font-black tabular-nums">{minutesText(tableTime.averageGame)}</p>
          <p className="text-sm">minutes for each game</p>
        </div>
      </Rise>
      {tableTime.longestGame && (
        <Rise delay={1_800} className="mt-4 rounded-2xl ring-2 ring-current p-3">
          <p className="text-xs font-bold uppercase tracking-widest opacity-80">The longest tracked game</p>
          <p className="text-3xl font-black tabular-nums">{minutesText(tableTime.longestGame.duration)} minutes</p>
          <p className="text-sm">
            {context.playerName(tableTime.longestGame.winner)} vs {context.playerName(tableTime.longestGame.loser)},{" "}
            {shortDate(tableTime.longestGame.playedAt)}
          </p>
        </Rise>
      )}
      <Rise delay={2_200} className="mt-4 text-sm opacity-80">
        {tableTime.timedGames > 0
          ? `The time of ${fmtNum(tableTime.timedGames)} of ${plural(wrapped.games, "game")} is tracked. The app estimates the other games from the time of each point, each set or each game.`
          : `No game has a tracked time. The app estimates ${Math.round(DEFAULT_GAME_DURATION / 60_000)} minutes for each game.`}
      </Rise>
      <Spacer />
    </>
  );
};

const AchievementsSlide: React.FC<SlideProps> = ({ context, wrapped }) => {
  const achievements = wrapped.achievements!;
  const limit = context.client.gameLimitForRanked;
  return (
    <>
      <Kicker>Achievements</Kicker>
      <Spacer />
      <Rise delay={100}>
        <p className="text-2xl font-bold">The league earned</p>
      </Rise>
      <BigNumber value={achievements.total} />
      <Rise delay={500}>
        <p className="text-2xl font-bold">
          {achievements.total === 1 ? "achievement" : "achievements"}, by {plural(achievements.earners, "player")}.
        </p>
      </Rise>
      <div className="mt-6 grid grid-cols-4 gap-3">
        {achievements.types.map(({ type, count }, i) => {
          const label = getAchievementLabel(type, limit);
          return (
            <div
              key={type}
              className="animate-wrapped-pop flex flex-col items-center text-center"
              style={{ animationDelay: `${900 + i * 120}ms` }}
              title={label.title}
            >
              <span className="text-4xl">{label.icon}</span>
              <span className="text-[11px] leading-tight font-bold mt-1 line-clamp-2">{label.title}</span>
              <span className="text-xs opacity-80">×{count}</span>
            </div>
          );
        })}
      </div>
      {achievements.topEarners.length > 0 && (
        <Rise delay={2_000} className="mt-6">
          <p className="text-xs font-bold uppercase tracking-widest opacity-80 mb-2">The most achievements</p>
          <ol className="space-y-1">
            {achievements.topEarners.map((earner) => (
              <li key={earner.playerId} className="flex items-center gap-2">
                <PlayerChip context={context} playerId={earner.playerId} size={28} />
                <span className="ml-auto font-bold tabular-nums">{fmtNum(earner.value)}</span>
              </li>
            ))}
          </ol>
        </Rise>
      )}
      {achievements.rarest && (
        <Rise delay={2_400} className="mt-4 text-sm">
          🦄 The rarest:{" "}
          <span className="font-black">{getAchievementLabel(achievements.rarest.type, limit).title}</span>, earned by{" "}
          {plural(achievements.rarest.holders, "player")}.
        </Rise>
      )}
      <Spacer />
    </>
  );
};

const TrophiesSlide: React.FC<SlideProps> = ({ context, wrapped }) => (
  <>
    <Kicker>Tournaments and seasons</Kicker>
    <Spacer />
    <div className="space-y-8">
      {wrapped.tournaments.length > 0 && (
        <Rise delay={200}>
          <p className="text-xl font-bold mb-2">🏆 {plural(wrapped.tournaments.length, "tournament")}</p>
          <ul className="space-y-2">
            {wrapped.tournaments.map((tournament) => (
              <li key={tournament.id}>
                <Link to={`/tournament?tournament=${tournament.id}`} className="font-black underline">
                  {tournament.name}
                </Link>
                <p className="text-sm opacity-80">
                  {plural(tournament.players, "player")} ·{" "}
                  {tournament.winner ? `Winner: ${context.playerName(tournament.winner)}` : "No winner yet"}
                </p>
              </li>
            ))}
          </ul>
        </Rise>
      )}
      {wrapped.seasons.length > 0 && (
        <Rise delay={900}>
          <p className="text-xl font-bold mb-2">📆 {plural(wrapped.seasons.length, "season")}</p>
          <ul className="space-y-2">
            {wrapped.seasons.map((season) => (
              <li key={season.start}>
                <p className="font-black">
                  {shortDate(season.start)} – {shortDate(season.end - 1)}
                </p>
                <p className="text-sm opacity-80">
                  {plural(season.players, "player")} ·{" "}
                  {season.winner ? `Winner: ${context.playerName(season.winner)}` : "In progress"}
                </p>
              </li>
            ))}
          </ul>
        </Rise>
      )}
    </div>
    <Spacer />
  </>
);

const SummarySlide: React.FC<SlideProps & { onClose: () => void; onRestart: () => void }> = ({
  context,
  wrapped,
  onClose,
  onRestart,
}) => {
  const stats: { label: string; value: string }[] = [
    { label: "Games", value: fmtNum(wrapped.games)! },
    { label: "Players", value: fmtNum(wrapped.players)! },
    { label: "New players", value: fmtNum(wrapped.newPlayers.length)! },
    { label: "Retired players", value: fmtNum(wrapped.retiredPlayers.length)! },
  ];
  return (
    <>
      <Rise className="rounded-3xl ring-2 ring-current p-5 space-y-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] opacity-80">League Wrapped {wrapped.year}</p>
          <p className="text-2xl font-black truncate">{context.client.name}</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {stats.map((stat, i) => (
            <Rise key={stat.label} delay={200 + i * 100}>
              <p className="text-xs font-bold uppercase tracking-widest opacity-80">{stat.label}</p>
              <p className="text-3xl font-black tabular-nums">{stat.value}</p>
            </Rise>
          ))}
        </div>
        <Rise delay={700}>
          <p className="text-xs font-bold uppercase tracking-widest opacity-80 mb-2">The most active players</p>
          <ol className="space-y-2">
            {wrapped.mostGames.slice(0, 3).map((entry, i) => (
              <li key={entry.playerId} className="flex items-center gap-2">
                <span className="font-black w-4">{i + 1}</span>
                <PlayerChip context={context} playerId={entry.playerId} size={28} />
              </li>
            ))}
          </ol>
        </Rise>
      </Rise>
      <Spacer />
      <Rise delay={1_000} className="flex flex-col gap-3">
        {wrapped.previousYearGames > 0 && (
          <Link
            to={leagueWrappedPath(wrapped.year - 1)}
            className="w-full py-3 rounded-full font-black text-lg ring-2 ring-current text-center"
          >
            See {wrapped.year - 1}
          </Link>
        )}
        <div className="flex justify-center gap-6 text-sm font-bold">
          <button type="button" onClick={onRestart} className="underline">
            Watch again
          </button>
          <button type="button" onClick={onClose} className="underline">
            Back to dashboard
          </button>
        </div>
      </Rise>
    </>
  );
};

const NoGamesSlide: React.FC<{ year: number; onClose: () => void }> = ({ year, onClose }) => (
  <>
    <Kicker>League Wrapped {year}</Kicker>
    <Spacer />
    <Rise delay={100} className="text-center space-y-4">
      <p className="text-6xl">🏓</p>
      <p className="text-3xl font-black">The league played no games in {year}.</p>
    </Rise>
    <Spacer />
    <button type="button" onClick={onClose} className="w-full py-3 rounded-full font-black text-lg ring-2 ring-current">
      Back to dashboard
    </button>
  </>
);

const TONES: WrappedTone[] = ["tertiary", "primary", "secondary"];

type SlideWithoutTone = Omit<WrappedSlide, "tone">;

/** The slides of the League Wrapped. Slides without data are left out. */
export function buildLeagueWrappedSlides(
  context: TennisTable,
  wrapped: LeagueWrapped,
  actions: { onClose: () => void; onRestart: () => void },
): WrappedSlide[] {
  const { onClose, onRestart } = actions;
  if (wrapped.games === 0) {
    return [{ id: "no-games", tone: "tertiary", content: <NoGamesSlide year={wrapped.year} onClose={onClose} /> }];
  }
  const props = { context, wrapped };
  const slides: (SlideWithoutTone | false)[] = [
    { id: "intro", content: <IntroSlide {...props} /> },
    { id: "games", content: <GamesSlide {...props} /> },
    ...newPlayerSlides(context, wrapped),
    ...retiredPlayerSlides(context, wrapped),
    { id: "most-games", content: <MostGamesSlide {...props} /> },
    { id: "winners", content: <WinnersSlide {...props} /> },
    { id: "pairs", content: <PairsSlide {...props} /> },
    wrapped.players > 2 && { id: "social", content: <SocialSlide {...props} /> },
    (wrapped.ratingClimbers.length > 0 || (wrapped.longestWinStreak?.games ?? 0) >= 2) && {
      id: "climbers",
      content: <ClimbersSlide {...props} />,
    },
    !!wrapped.biggestUpset && { id: "upset", content: <UpsetSlide {...props} /> },
    !!wrapped.endLeader && { id: "leaders", content: <LeadersSlide {...props} /> },
    { id: "time", content: <TimeSlide {...props} /> },
    { id: "hours", content: <HoursSlide {...props} /> },
    wrapped.scored.games > 0 && { id: "points", content: <PointsSlide {...props} /> },
    { id: "table-time", content: <TableTimeSlide {...props} /> },
    !!wrapped.achievements &&
      wrapped.achievements.total > 0 && { id: "achievements", content: <AchievementsSlide {...props} /> },
    (wrapped.tournaments.length > 0 || wrapped.seasons.length > 0) && {
      id: "trophies",
      content: <TrophiesSlide {...props} />,
    },
    { id: "summary", content: <SummarySlide {...props} onClose={onClose} onRestart={onRestart} /> },
  ];
  return slides
    .filter((slide): slide is SlideWithoutTone => slide !== false)
    .map((slide, i) => ({ ...slide, tone: TONES[i % TONES.length] }));
}

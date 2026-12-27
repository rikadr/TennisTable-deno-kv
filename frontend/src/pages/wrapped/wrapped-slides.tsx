import React, { useState } from "react";
import ConfettiExplosion from "react-confetti-explosion";
import { Link } from "react-router-dom";
import { classNames } from "../../common/class-names";
import { fmtNum } from "../../common/number-utils";
import { maxIndex, PlayerWrapped, WrappedOddsGame, WrappedOpponent, WrappedRank } from "../../client/client-db/wrapped";
import { FACTORS } from "../hall-of-fame/hall-of-fame-factors";
import { TennisTable } from "../../client/client-db/tennis-table";
import { getAchievementLabel } from "../player/player-achievements";
import { ProfilePicture } from "../player/profile-picture";
import { useCountUp } from "./use-count-up";
import { WrappedSlide, WrappedTone } from "./wrapped-story";

export const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(2000, i, 1).toLocaleString("en-US", { month: "long" }),
);
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const dayString = (time: number) =>
  new Date(time).toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" });
export const shortDate = (time: number) =>
  new Date(time).toLocaleDateString("en-US", { day: "numeric", month: "long" });
export const plural = (count: number, word: string) => `${fmtNum(count)} ${word}${count === 1 ? "" : "s"}`;
export const percent = (value: number) => `${fmtNum(Math.round(value * 100))}%`;

// ----------------------------------------------------------------------------
// Building blocks
// ----------------------------------------------------------------------------

export const Rise: React.FC<{ delay?: number; className?: string; children: React.ReactNode }> = ({
  delay = 0,
  className,
  children,
}) => (
  <div className={classNames("animate-wrapped-rise", className)} style={{ animationDelay: `${delay}ms` }}>
    {children}
  </div>
);

export const Kicker: React.FC<{ children: React.ReactNode; delay?: number }> = ({ children, delay = 0 }) => (
  <Rise delay={delay}>
    <p className="text-sm font-bold uppercase tracking-[0.2em] opacity-80">{children}</p>
  </Rise>
);

export const CountUp: React.FC<{ value: number; delay?: number; digits?: number; signed?: boolean }> = ({
  value,
  delay = 0,
  digits = 0,
  signed = false,
}) => {
  const current = useCountUp(value, 1_400, delay);
  return <>{fmtNum(Number(current.toFixed(digits)), { digits, signedPositive: signed })}</>;
};

export const BigNumber: React.FC<{ value: number; delay?: number; signed?: boolean; suffix?: string }> = ({
  value,
  delay = 200,
  signed,
  suffix,
}) => {
  // Long numbers get a smaller font, so they fit on the width of a phone
  const length = `${fmtNum(value, { signedPositive: signed })}${suffix ?? ""}`.length;
  return (
    <div
      className={classNames(
        "animate-wrapped-pop font-black leading-none tracking-tighter tabular-nums",
        length <= 4 ? "text-[min(32vw,9rem)] sm:text-9xl" : "text-[min(22vw,6.5rem)] sm:text-8xl",
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <CountUp value={value} delay={delay} signed={signed} />
      {suffix}
    </div>
  );
};

export const PlayerChip: React.FC<{ context: TennisTable; playerId: string; size?: number }> = ({
  context,
  playerId,
  size = 40,
}) => (
  <span className="inline-flex items-center gap-2 min-w-0">
    <ProfilePicture playerId={playerId} size={size} shape="circle" border={2} />
    <span className="font-bold truncate">{context.playerName(playerId)}</span>
  </span>
);

export const Spacer = () => <div className="grow" />;

export const hourLabel = (hour: number) => `${String(Math.floor(hour)).padStart(2, "0")}:00`;

/** Vertical bars that grow in one after the other. The highlighted bar is solid, the rest are faded. */
export const BarChart: React.FC<{ values: number[]; labels: string[]; highlight: number }> = ({
  values,
  labels,
  highlight,
}) => {
  const max = Math.max(1, ...values);
  return (
    <div className="mt-6" aria-hidden>
      {/* The bars have their own area, so the height of a bar is a part of that area only, not of the labels */}
      <div className="flex items-end gap-1 h-28">
        {values.map((count, i) => (
          <div
            key={i}
            className={classNames(
              "flex-1 rounded-t-md bg-current animate-wrapped-grow-y origin-bottom",
              i !== highlight && "opacity-40",
            )}
            style={{ height: `${(count / max) * 100}%`, animationDelay: `${500 + i * 60}ms` }}
          />
        ))}
      </div>
      <div className="flex gap-1 mt-1">
        {labels.map((label, i) => (
          <span key={i} className="flex-1 text-center text-[10px] font-bold">
            {label}
          </span>
        ))}
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// Slides
// ----------------------------------------------------------------------------

const IntroSlide: React.FC<{ context: TennisTable; wrapped: PlayerWrapped }> = ({ context, wrapped }) => (
  <>
    <Kicker>Tennis Table Wrapped</Kicker>
    <Spacer />
    <div className="flex flex-col items-center text-center gap-6">
      <div className="animate-wrapped-pop" style={{ animationDelay: "150ms" }}>
        <ProfilePicture playerId={wrapped.playerId} size={160} shape="circle" border={6} />
      </div>
      <Rise delay={400}>
        <p className="text-[min(30vw,8rem)] sm:text-8xl font-black leading-none tracking-tighter">{wrapped.year}</p>
      </Rise>
      <Rise delay={650}>
        <p className="text-2xl font-bold">{context.playerName(wrapped.playerId)},</p>
        <p className="text-xl">this is your year at the table.</p>
      </Rise>
    </div>
    <Spacer />
    <Rise delay={1_000} className="text-center text-sm opacity-70">
      Tap to continue
    </Rise>
  </>
);

const GamesSlide: React.FC<{ context: TennisTable; wrapped: PlayerWrapped }> = ({ context, wrapped }) => (
  <>
    <Kicker>Games played</Kicker>
    <Spacer />
    <Rise delay={100}>
      <p className="text-2xl font-bold">In {wrapped.year} you played</p>
    </Rise>
    <BigNumber value={wrapped.games} />
    <Rise delay={500}>
      <p className="text-2xl font-bold">games on {plural(wrapped.daysPlayed, "day")}.</p>
    </Rise>
    <Rise delay={1_400} className="mt-8 text-lg space-y-3">
      {wrapped.gamesRank === 1 ? (
        <p>
          Nobody played more. You are <span className="font-black">number 1</span> of {wrapped.leaguePlayers} players.
        </p>
      ) : (
        <p>
          That is more games than <span className="font-black">{percent(wrapped.playedMoreThan)}</span> of the{" "}
          {wrapped.leaguePlayers} players this year.
        </p>
      )}
      {wrapped.firstGame && (
        <p className="opacity-80">
          Your first game was on {shortDate(wrapped.firstGame.playedAt)}, against{" "}
          {context.playerName(wrapped.firstGame.opponent)}.
        </p>
      )}
    </Rise>
    <Spacer />
  </>
);

const ResultsSlide: React.FC<{ wrapped: PlayerWrapped }> = ({ wrapped }) => (
  <>
    <Kicker>Results</Kicker>
    <Spacer />
    <Rise delay={100}>
      <p className="text-2xl font-bold">You won</p>
    </Rise>
    <BigNumber value={wrapped.wins} />
    <Rise delay={500}>
      <p className="text-2xl font-bold">of your {plural(wrapped.games, "game")}.</p>
    </Rise>
    <Rise delay={900} className="mt-8">
      <div className="flex h-12 rounded-xl overflow-hidden ring-2 ring-current">
        <div
          className="bg-current animate-wrapped-grow-x origin-left"
          style={{ width: `${wrapped.winRate * 100}%`, animationDelay: "1000ms" }}
        />
      </div>
      <div className="flex justify-between mt-2 text-sm font-bold">
        <span>🏆 {plural(wrapped.wins, "win")}</span>
        <span>
          {fmtNum(wrapped.losses)} {wrapped.losses === 1 ? "loss" : "losses"} 💔
        </span>
      </div>
      <p className="mt-6 text-5xl font-black">
        <CountUp value={wrapped.winRate * 100} delay={1_000} />%
      </p>
      <p className="text-lg">win rate</p>
    </Rise>
    {wrapped.longestWinStreak >= 2 && (
      <Rise delay={1_600} className="mt-6 text-lg">
        🔥 Your longest win streak: <span className="font-black">{plural(wrapped.longestWinStreak, "game")}</span>
      </Rise>
    )}
    <Spacer />
  </>
);

const TopOpponentsSlide: React.FC<{ context: TennisTable; wrapped: PlayerWrapped }> = ({ context, wrapped }) => (
  <>
    <Kicker>Your top opponents</Kicker>
    <Rise delay={100} className="mt-2">
      <p className="text-2xl font-bold">You played {plural(wrapped.opponentsFaced, "different opponent")}.</p>
    </Rise>
    <Spacer />
    <ol className="space-y-4">
      {wrapped.topOpponents.map((opponent, i) => (
        <Rise key={opponent.playerId} delay={400 + i * 250}>
          <li className="flex items-center gap-3">
            <span className={classNames("font-black tabular-nums w-8", i === 0 ? "text-4xl" : "text-2xl")}>
              {i + 1}
            </span>
            <ProfilePicture playerId={opponent.playerId} size={i === 0 ? 72 : 48} shape="circle" border={3} />
            <div className="min-w-0 flex-1">
              <p className={classNames("font-bold truncate", i === 0 ? "text-2xl" : "text-lg")}>
                {context.playerName(opponent.playerId)}
              </p>
              <p className="text-sm opacity-80">
                {plural(opponent.games, "game")} · {opponent.wins}–{opponent.losses}
              </p>
            </div>
          </li>
        </Rise>
      ))}
    </ol>
    <Spacer />
  </>
);

const RivalCard: React.FC<{
  context: TennisTable;
  opponent: WrappedOpponent;
  icon: string;
  title: string;
  text: string;
  delay: number;
}> = ({ context, opponent, icon, title, text, delay }) => (
  <Rise delay={delay} className="rounded-2xl ring-2 ring-current p-4">
    <p className="text-sm font-bold uppercase tracking-widest opacity-80">
      {icon} {title}
    </p>
    <div className="flex items-center gap-4 mt-3">
      <ProfilePicture playerId={opponent.playerId} size={80} shape="circle" border={3} />
      <div className="min-w-0">
        <p className="text-2xl font-black truncate">{context.playerName(opponent.playerId)}</p>
        <p className="text-base">{text}</p>
      </div>
    </div>
  </Rise>
);

const RivalsSlide: React.FC<{ context: TennisTable; wrapped: PlayerWrapped }> = ({ context, wrapped }) => (
  <>
    <Kicker>Rivals</Kicker>
    <Rise delay={100} className="mt-2">
      <p className="text-2xl font-bold">Some opponents are special.</p>
    </Rise>
    <Spacer />
    <div className="space-y-6">
      {wrapped.nemesis && (
        <RivalCard
          context={context}
          opponent={wrapped.nemesis}
          icon="😈"
          title="Your nemesis"
          text={`won ${wrapped.nemesis.losses} of ${wrapped.nemesis.games} games against you.`}
          delay={400}
        />
      )}
      {wrapped.favoriteVictim && (
        <RivalCard
          context={context}
          opponent={wrapped.favoriteVictim}
          icon="🎯"
          title="Your favorite opponent"
          text={`lost ${wrapped.favoriteVictim.wins} of ${wrapped.favoriteVictim.games} games against you.`}
          delay={wrapped.nemesis ? 900 : 400}
        />
      )}
    </div>
    <Spacer />
  </>
);

const Sparkline: React.FC<{ values: number[] }> = ({ values }) => {
  const width = 300;
  const height = 120;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values
    .map((value, i) => {
      const x = values.length === 1 ? width / 2 : (i / (values.length - 1)) * width;
      const y = height - 6 - ((value - min) / range) * (height - 12);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-32 overflow-visible" aria-hidden>
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={1}
      >
        <animate attributeName="stroke-dashoffset" from="1" to="0" dur="1.8s" begin="0.6s" fill="freeze" />
      </polyline>
    </svg>
  );
};

const RatingSlide: React.FC<{ wrapped: PlayerWrapped }> = ({ wrapped }) => {
  const { rating } = wrapped;
  return (
    <>
      <Kicker>Your rating</Kicker>
      <Spacer />
      <Rise delay={100}>
        <p className="text-2xl font-bold">
          {rating.change >= 0 ? "This year your rating went up" : "This year your rating went down"}
        </p>
      </Rise>
      <BigNumber value={Math.round(rating.change)} signed />
      <Rise delay={500}>
        <p className="text-2xl font-bold">points.</p>
      </Rise>
      <Rise delay={600} className="mt-8">
        <Sparkline values={rating.history} />
        <div className="flex justify-between text-sm font-bold mt-1">
          <span>1 Jan: {fmtNum(Math.round(rating.start))}</span>
          <span>Now: {fmtNum(Math.round(rating.end))}</span>
        </div>
      </Rise>
      <Rise delay={2_000} className="mt-6 text-lg">
        ⛰️ Your peak: <span className="font-black">{fmtNum(Math.round(rating.peak))}</span> on{" "}
        {shortDate(rating.peakAt)}
      </Rise>
      <Spacer />
    </>
  );
};

const OddsCard: React.FC<{
  context: TennisTable;
  game: WrappedOddsGame;
  title: string;
  result: string;
  delay: number;
}> = ({ context, game, title, result, delay }) => (
  <Rise delay={delay} className="rounded-2xl ring-2 ring-current p-4">
    <p className="text-sm font-bold uppercase tracking-widest opacity-80">{title}</p>
    <div className="flex items-center gap-3 mt-3">
      <ProfilePicture playerId={game.opponent} size={56} shape="circle" border={3} />
      <div className="min-w-0">
        <p className="text-base">
          Against <span className="font-black">{context.playerName(game.opponent)}</span> you had a
        </p>
        <p className="text-5xl font-black leading-none">
          <CountUp value={Math.round(game.winChance * 100)} delay={delay + 200} />%
        </p>
        <p className="text-base">chance to win.</p>
      </div>
    </div>
    <p className="text-2xl font-black mt-3">{result}</p>
    <p className="text-sm mt-1">
      {dayString(game.playedAt)}, {fmtNum(game.points, { digits: 1, signedPositive: true })} points.{" "}
      <Link to={`/game?time=${game.playedAt}`} className="underline font-bold">
        See the game
      </Link>
    </p>
  </Rise>
);

const OddsSlide: React.FC<{ context: TennisTable; wrapped: PlayerWrapped }> = ({ context, wrapped }) => (
  <>
    <Kicker>Against the odds</Kicker>
    <Spacer />
    <div className="space-y-5">
      {wrapped.biggestUpset && (
        <OddsCard
          context={context}
          game={wrapped.biggestUpset}
          title="💥 Your biggest upset"
          result="You won."
          delay={200}
        />
      )}
      {wrapped.painfulLoss && (
        <OddsCard
          context={context}
          game={wrapped.painfulLoss}
          title="💔 Your most painful loss"
          result="You lost."
          delay={wrapped.biggestUpset ? 1_100 : 200}
        />
      )}
    </div>
    {wrapped.upsetWins > 1 && (
      <Rise delay={1_900} className="mt-5 text-base opacity-90">
        You won {plural(wrapped.upsetWins, "game")} with a win chance below 35% this year.
      </Rise>
    )}
    <Spacer />
  </>
);

const TimeSlide: React.FC<{ wrapped: PlayerWrapped }> = ({ wrapped }) => {
  const month = maxIndex(wrapped.gamesPerMonth);
  const weekday = maxIndex(wrapped.gamesPerWeekday);
  return (
    <>
      <Kicker>Your prime time</Kicker>
      <Spacer />
      <Rise delay={100}>
        <p className="text-2xl font-bold">Your favorite month was</p>
        <p className="text-6xl font-black tracking-tight mt-1">{MONTHS[month]}</p>
        <p className="text-lg">with {plural(wrapped.gamesPerMonth[month], "game")}.</p>
      </Rise>
      <BarChart values={wrapped.gamesPerMonth} labels={MONTHS.map((name) => name[0])} highlight={month} />
      <Rise delay={1_400} className="mt-6 space-y-2 text-lg">
        <p>
          📅 Favorite day: <span className="font-black">{WEEKDAYS[weekday]}</span>
        </p>
        {wrapped.busiestDay && wrapped.busiestDay.games > 1 && (
          <p>
            🗓️ Busiest day: <span className="font-black">{plural(wrapped.busiestDay.games, "game")}</span> on{" "}
            {shortDate(wrapped.busiestDay.date)}
          </p>
        )}
      </Rise>
      <Spacer />
    </>
  );
};

const HoursSlide: React.FC<{ wrapped: PlayerWrapped }> = ({ wrapped }) => {
  const hour = maxIndex(wrapped.gamesPerHour);
  const played = wrapped.gamesPerHour.flatMap((count, i) => (count > 0 ? [i] : []));
  // The hours from the first to the last hour with games, at least 8 hours wide
  let first = played[0] ?? 8;
  let last = played[played.length - 1] ?? 16;
  while (last - first < 7) {
    if (first > 0) first--;
    if (last - first < 7 && last < 23) last++;
  }
  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const morning = wrapped.gamesPerHour.slice(0, 12).reduce((sum, count) => sum + count, 0);
  return (
    <>
      <Kicker>Hours at the table</Kicker>
      <Spacer />
      <Rise delay={100}>
        <p className="text-2xl font-bold">You play most at</p>
        <p className="text-6xl font-black tracking-tight mt-1">{hourLabel(hour)}</p>
        <p className="text-lg">with {plural(wrapped.gamesPerHour[hour], "game")} in that hour.</p>
      </Rise>
      <BarChart
        values={hours.map((h) => wrapped.gamesPerHour[h])}
        labels={hours.map((h) => String(h))}
        highlight={hour - first}
      />
      <Rise delay={1_400} className="mt-6 space-y-2 text-lg">
        <p>
          🌅 Before 12:00: <span className="font-black">{percent(morning / wrapped.games)}</span> of your games
        </p>
        <p>
          🌇 After 12:00: <span className="font-black">{percent(1 - morning / wrapped.games)}</span> of your games
        </p>
      </Rise>
      <Spacer />
    </>
  );
};

const PointsSlide: React.FC<{ wrapped: PlayerWrapped }> = ({ wrapped }) => {
  const { scored } = wrapped;
  return (
    <>
      <Kicker>Point by point</Kicker>
      <Spacer />
      {scored.pointsWon > 0 ? (
        <>
          <Rise delay={100}>
            <p className="text-2xl font-bold">You scored</p>
          </Rise>
          <BigNumber value={scored.pointsWon} />
          <Rise delay={500}>
            <p className="text-2xl font-bold">points.</p>
          </Rise>
        </>
      ) : (
        <>
          <Rise delay={100}>
            <p className="text-2xl font-bold">You won</p>
          </Rise>
          <BigNumber value={scored.setsWon} />
          <Rise delay={500}>
            <p className="text-2xl font-bold">sets.</p>
          </Rise>
        </>
      )}
      <Rise delay={1_200} className="mt-8 grid grid-cols-2 gap-3">
        <div className="rounded-2xl ring-2 ring-current p-3">
          <p className="text-3xl font-black">
            {scored.setsWon}–{scored.setsLost}
          </p>
          <p className="text-sm">sets won–lost</p>
        </div>
        {scored.pointsWon > 0 && (
          <div className="rounded-2xl ring-2 ring-current p-3">
            <p className="text-3xl font-black">{fmtNum(scored.pointsLost)}</p>
            <p className="text-sm">points to your opponents</p>
          </div>
        )}
        <div className="rounded-2xl ring-2 ring-current p-3">
          <p className="text-3xl font-black">{scored.comebacks}</p>
          <p className="text-sm">wins after a lost first set</p>
        </div>
        <div className="rounded-2xl ring-2 ring-current p-3">
          <p className="text-3xl font-black">{scored.games}</p>
          <p className="text-sm">games with a score</p>
        </div>
      </Rise>
      <Spacer />
    </>
  );
};

const AchievementsSlide: React.FC<{ context: TennisTable; wrapped: PlayerWrapped }> = ({ context, wrapped }) => {
  const achievements = wrapped.achievements!;
  return (
    <>
      <Kicker>Achievements</Kicker>
      <Spacer />
      <Rise delay={100}>
        <p className="text-2xl font-bold">You earned</p>
      </Rise>
      <BigNumber value={achievements.total} />
      <Rise delay={500}>
        <p className="text-2xl font-bold">{achievements.total === 1 ? "achievement." : "achievements."}</p>
      </Rise>
      <div className="mt-8 grid grid-cols-4 gap-3">
        {achievements.types.slice(0, 8).map(({ type, count }, i) => {
          const label = getAchievementLabel(type, context.client.gameLimitForRanked);
          return (
            <div
              key={type}
              className="animate-wrapped-pop flex flex-col items-center text-center"
              style={{ animationDelay: `${900 + i * 120}ms` }}
              title={label.title}
            >
              <span className="text-4xl">{label.icon}</span>
              <span className="text-[11px] leading-tight font-bold mt-1 line-clamp-2">{label.title}</span>
              {count > 1 && <span className="text-xs opacity-80">×{count}</span>}
            </div>
          );
        })}
      </div>
      {achievements.rarest && (
        <Rise delay={2_000} className="mt-6 rounded-2xl ring-2 ring-current p-3 flex items-center gap-3">
          <span className="text-4xl">
            {getAchievementLabel(achievements.rarest.type, context.client.gameLimitForRanked).icon}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-widest opacity-80">🦄 Your rarest achievement</p>
            <p className="text-lg font-black">
              {getAchievementLabel(achievements.rarest.type, context.client.gameLimitForRanked).title}
            </p>
            <p className="text-sm">
              {achievements.rarest.holders <= 1
                ? "Only you have it."
                : `Only ${achievements.rarest.holders} players have it.`}
            </p>
          </div>
        </Rise>
      )}
      <Spacer />
    </>
  );
};

const TrophiesSlide: React.FC<{ wrapped: PlayerWrapped }> = ({ wrapped }) => (
  <>
    <Kicker>Tournaments and seasons</Kicker>
    <Spacer />
    <div className="space-y-8">
      {wrapped.tournaments.played > 0 && (
        <Rise delay={200}>
          <p className="text-2xl font-bold">You played in</p>
          <p className="text-7xl font-black">{wrapped.tournaments.played}</p>
          <p className="text-2xl font-bold">{wrapped.tournaments.played === 1 ? "tournament" : "tournaments"}.</p>
          {wrapped.tournaments.won.length > 0 && (
            <div className="mt-4 space-y-1">
              {wrapped.tournaments.won.map((tournament) => (
                <p key={tournament.id} className="text-xl">
                  🏆 You won{" "}
                  <Link to={`/tournament?tournament=${tournament.id}`} className="font-black underline">
                    {tournament.name}
                  </Link>
                </p>
              ))}
            </div>
          )}
        </Rise>
      )}
      {wrapped.bestSeason && (
        <Rise delay={900}>
          <p className="text-2xl font-bold">Your best season rank</p>
          <p className="text-7xl font-black">#{wrapped.bestSeason.rank}</p>
          <p className="text-lg">
            of {wrapped.bestSeason.players} players, in the season from {shortDate(wrapped.bestSeason.start)}.
          </p>
        </Rise>
      )}
    </div>
    <Spacer />
  </>
);

const RankChart: React.FC<{ rank: WrappedRank; year: number }> = ({ rank, year }) => {
  const width = 300;
  const height = 130;
  const yearStart = new Date(year, 0, 1).getTime();
  const yearEnd = new Date(year + 1, 0, 1).getTime();
  const ranks = rank.history.flatMap((point) => (point.rank === undefined ? [] : [point.rank]));
  const worst = Math.max(...ranks);
  const x = (time: number) => ((time - yearStart) / (yearEnd - yearStart)) * width;
  // Rank 1 at the top
  const y = (value: number) => (worst === 1 ? height / 2 : 8 + ((value - 1) / (worst - 1)) * (height - 16));
  // A new line starts after each period without a rank
  const segments: string[] = [];
  let current: string[] = [];
  for (const point of rank.history) {
    if (point.rank === undefined) {
      if (current.length > 0) segments.push(current.join(" "));
      current = [];
    } else {
      current.push(`${x(point.time).toFixed(1)},${y(point.rank).toFixed(1)}`);
    }
  }
  if (current.length > 0) segments.push(current.join(" "));
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36 overflow-visible" aria-hidden>
      <line x1={0} x2={width} y1={y(1)} y2={y(1)} stroke="currentColor" strokeOpacity={0.3} strokeDasharray="4 4" />
      <text x={width} y={y(1) - 4} textAnchor="end" fontSize={11} fill="currentColor" fontWeight={700}>
        #1
      </text>
      {segments.map((points, i) => (
        <polyline
          key={i}
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1}
        >
          <animate attributeName="stroke-dashoffset" from="1" to="0" dur="1.8s" begin="0.6s" fill="freeze" />
        </polyline>
      ))}
    </svg>
  );
};

const rankText = (value: number | undefined) => (value === undefined ? "Not ranked" : `#${value}`);

const RankSlide: React.FC<{ context: TennisTable; wrapped: PlayerWrapped }> = ({ context, wrapped }) => {
  const { rank } = wrapped;
  return (
    <>
      <Kicker>Your rank</Kicker>
      <Spacer />
      {rank.becameRankedAt !== undefined && (
        <>
          <div className="absolute left-1/2 top-1/3">
            <ConfettiExplosion particleCount={100} force={0.6} width={800} duration={3_000} />
          </div>
          <Rise delay={100} className="mb-6">
            <p className="text-3xl font-black">🎉 You became ranked!</p>
            <p className="text-lg">
              On {shortDate(rank.becameRankedAt)} you played game number {context.client.gameLimitForRanked} and joined
              the leaderboard.
            </p>
          </Rise>
        </>
      )}
      {rank.best && (
        <>
          <Rise delay={300}>
            <p className="text-2xl font-bold">Your best rank was</p>
          </Rise>
          <div
            className="animate-wrapped-pop text-[min(28vw,7rem)] font-black leading-none tracking-tighter"
            style={{ animationDelay: "500ms" }}
          >
            #{rank.best.rank}
          </div>
          <Rise delay={700}>
            <p className="text-lg">on {shortDate(rank.best.at)}.</p>
          </Rise>
        </>
      )}
      <Rise delay={900} className="mt-6">
        <RankChart rank={rank} year={wrapped.year} />
        <div className="flex justify-between text-sm font-bold mt-1">
          <span>1 Jan: {rankText(rank.start)}</span>
          <span>
            {yearEndLabel(wrapped.year)}: {rankText(rank.end)}
          </span>
        </div>
      </Rise>
      <Spacer />
    </>
  );
};

const NewOpponentsSlide: React.FC<{ context: TennisTable; wrapped: PlayerWrapped }> = ({ context, wrapped }) => {
  const first = wrapped.newOpponents[0];
  return (
    <>
      <Kicker>New opponents</Kicker>
      <Spacer />
      <Rise delay={100}>
        <p className="text-2xl font-bold">You played</p>
      </Rise>
      <BigNumber value={wrapped.newOpponents.length} />
      <Rise delay={500}>
        <p className="text-2xl font-bold">
          {wrapped.newOpponents.length === 1 ? "player" : "players"} for the first time.
        </p>
      </Rise>
      <div className="mt-6 grid grid-cols-4 gap-3">
        {wrapped.newOpponents.slice(0, 8).map((opponent, i) => (
          <div
            key={opponent.playerId}
            className="animate-wrapped-pop flex flex-col items-center text-center min-w-0"
            style={{ animationDelay: `${800 + i * 120}ms` }}
          >
            <ProfilePicture playerId={opponent.playerId} size={52} shape="circle" border={3} />
            <span className="text-xs font-bold mt-1 truncate w-full">{context.playerName(opponent.playerId)}</span>
          </div>
        ))}
      </div>
      {first && (
        <Rise delay={1_800} className="mt-6 text-lg">
          The first was {context.playerName(first.playerId)}, on {shortDate(first.firstPlayedAt)}.
        </Rise>
      )}
      <Spacer />
    </>
  );
};

const TwinSlide: React.FC<{ context: TennisTable; wrapped: PlayerWrapped }> = ({ context, wrapped }) => {
  const { you, twin } = wrapped.twin!;
  const rows: { label: string; you: string; twin: string }[] = [
    { label: "Games", you: fmtNum(you.games)!, twin: fmtNum(twin.games)! },
    { label: "Win rate", you: percent(you.winRate), twin: percent(twin.winRate) },
    { label: "Typical time", you: hourLabel(you.averageHour), twin: hourLabel(twin.averageHour) },
    { label: "Rating", you: fmtNum(Math.round(you.rating))!, twin: fmtNum(Math.round(twin.rating))! },
  ];
  return (
    <>
      <Kicker>Your twin</Kicker>
      <Spacer />
      <Rise delay={100}>
        <p className="text-2xl font-bold">The player with the year most like yours is</p>
      </Rise>
      <div className="flex items-center gap-4 mt-6">
        <div className="animate-wrapped-pop" style={{ animationDelay: "500ms" }}>
          <ProfilePicture playerId={twin.playerId} size={96} shape="circle" border={4} />
        </div>
        <Rise delay={700}>
          <p className="text-4xl font-black">{context.playerName(twin.playerId)}</p>
        </Rise>
      </div>
      <Rise delay={1_200} className="mt-8">
        <table className="w-full text-left">
          <thead>
            <tr className="text-xs font-bold uppercase tracking-widest opacity-80">
              <th className="pb-2" />
              <th className="pb-2">You</th>
              <th className="pb-2 truncate max-w-0">{context.playerName(twin.playerId)}</th>
            </tr>
          </thead>
          <tbody className="text-lg">
            {rows.map((row) => (
              <tr key={row.label}>
                <td className="py-1 text-sm">{row.label}</td>
                <td className="py-1 font-black tabular-nums">{row.you}</td>
                <td className="py-1 font-black tabular-nums">{row.twin}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Rise>
      <Spacer />
    </>
  );
};

const isYearOver = (year: number) => Date.now() >= new Date(year + 1, 0, 1).getTime();
const yearEndLabel = (year: number) => (isYearOver(year) ? "31 Dec" : "Now");

const HallOfFameSlide: React.FC<{ wrapped: PlayerWrapped }> = ({ wrapped }) => {
  const hallOfFame = wrapped.hallOfFame!;
  const change = hallOfFame.end - hallOfFame.start;
  const gains = hallOfFame.factors
    .map((factor) => ({ ...factor, change: factor.end - factor.start }))
    .filter((factor) => factor.change > 0)
    .sort((a, b) => b.change - a.change)
    .slice(0, 3);
  return (
    <>
      <Kicker>Hall of Fame</Kicker>
      <Spacer />
      <Rise delay={100}>
        <p className="text-2xl font-bold">
          {change >= 0 ? "Your Hall of Fame score went up by" : "Your Hall of Fame score went down by"}
        </p>
      </Rise>
      <BigNumber value={Math.abs(Math.round(change))} />
      <Rise delay={500}>
        <p className="text-2xl font-bold">points.</p>
        <p className="text-lg mt-2">
          From {fmtNum(Math.round(hallOfFame.start))} to {fmtNum(Math.round(hallOfFame.end))}.
        </p>
      </Rise>
      <Rise delay={800} className="mt-6 flex items-center gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest opacity-80">1 Jan</p>
          <p className="text-4xl font-black tabular-nums">
            {hallOfFame.startRank !== undefined ? `#${hallOfFame.startRank}` : "–"}
          </p>
        </div>
        <p className="text-3xl font-black opacity-80">→</p>
        <div>
          <p className="text-xs font-bold uppercase tracking-widest opacity-80">{yearEndLabel(wrapped.year)}</p>
          <p className="text-4xl font-black tabular-nums">#{hallOfFame.endRank}</p>
        </div>
      </Rise>
      <Rise delay={900}>
        <p className="text-sm mt-2 opacity-80">Your Hall of Fame rank among {hallOfFame.rankedPlayers} players.</p>
      </Rise>
      {gains.length > 0 && (
        <Rise delay={1_200} className="mt-8 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest opacity-80">Your biggest gains</p>
          {gains.map((gain) => {
            const factor = FACTORS.find((f) => f.key === gain.key);
            return (
              <div key={gain.key} className="flex items-center justify-between text-lg">
                <span>
                  {factor?.emoji} {factor?.name ?? gain.key}
                </span>
                <span className="font-black tabular-nums">
                  {fmtNum(Math.round(gain.change), { signedPositive: true })}
                </span>
              </div>
            );
          })}
        </Rise>
      )}
      <Spacer />
    </>
  );
};

const PersonalitySlide: React.FC<{ wrapped: PlayerWrapped }> = ({ wrapped }) => {
  const { personality } = wrapped;
  return (
    <>
      <Kicker>Your table personality</Kicker>
      <Spacer />
      <div className="flex flex-col items-center text-center">
        <Rise delay={100}>
          <p className="text-2xl font-bold">You are…</p>
        </Rise>
        <div
          className="animate-wrapped-pop text-[min(40vw,10rem)] leading-none my-6"
          style={{ animationDelay: "900ms" }}
        >
          {personality.icon}
        </div>
        <div className="absolute left-1/2 top-1/2">
          <ConfettiExplosion particleCount={120} force={0.6} width={900} duration={3_000} />
        </div>
        <Rise delay={1_300}>
          <p className="text-4xl font-black">{personality.title}</p>
          <p className="text-lg mt-3">{personality.description}</p>
        </Rise>
      </div>
      <Spacer />
    </>
  );
};

const SummarySlide: React.FC<{
  context: TennisTable;
  wrapped: PlayerWrapped;
  onClose: () => void;
  onRestart: () => void;
}> = ({ context, wrapped, onClose, onRestart }) => {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.href;
    const title = `${context.playerName(wrapped.playerId)}'s Tennis Table Wrapped ${wrapped.year}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // The player closed the share dialog
    }
  };

  const stats: { label: string; value: string }[] = [
    { label: "Games", value: fmtNum(wrapped.games)! },
    { label: "Wins", value: fmtNum(wrapped.wins)! },
    { label: "Win rate", value: percent(wrapped.winRate) },
    { label: "Rating", value: fmtNum(Math.round(wrapped.rating.change), { signedPositive: true })! },
  ];

  return (
    <>
      <Rise className="rounded-3xl ring-2 ring-current p-5 space-y-5">
        <div className="flex items-center gap-4">
          <ProfilePicture playerId={wrapped.playerId} size={72} shape="circle" border={3} />
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.2em] opacity-80">Wrapped {wrapped.year}</p>
            <p className="text-2xl font-black truncate">{context.playerName(wrapped.playerId)}</p>
            <p className="text-sm font-bold">
              {wrapped.personality.icon} {wrapped.personality.title}
            </p>
          </div>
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
          <p className="text-xs font-bold uppercase tracking-widest opacity-80 mb-2">Top opponents</p>
          <ol className="space-y-2">
            {wrapped.topOpponents.slice(0, 3).map((opponent, i) => (
              <li key={opponent.playerId} className="flex items-center gap-2">
                <span className="font-black w-4">{i + 1}</span>
                <PlayerChip context={context} playerId={opponent.playerId} size={28} />
              </li>
            ))}
          </ol>
        </Rise>
      </Rise>
      <Spacer />
      <Rise delay={1_000} className="flex flex-col gap-3">
        <button
          type="button"
          onClick={share}
          className="w-full py-3 rounded-full font-black text-lg ring-2 ring-current"
        >
          {copied ? "Link copied ✓" : "Share"}
        </button>
        <div className="flex justify-center gap-6 text-sm font-bold">
          <button type="button" onClick={onRestart} className="underline">
            Watch again
          </button>
          <button type="button" onClick={onClose} className="underline">
            Back to player page
          </button>
        </div>
      </Rise>
    </>
  );
};

const NoGamesSlide: React.FC<{ context: TennisTable; wrapped: PlayerWrapped; onClose: () => void }> = ({
  context,
  wrapped,
  onClose,
}) => (
  <>
    <Kicker>Tennis Table Wrapped {wrapped.year}</Kicker>
    <Spacer />
    <Rise delay={100} className="text-center space-y-4">
      <p className="text-6xl">🏓</p>
      <p className="text-3xl font-black">
        {context.playerName(wrapped.playerId)} played no games in {wrapped.year}.
      </p>
      <p className="text-lg">Play a game, and Wrapped has something to show.</p>
    </Rise>
    <Spacer />
    <button type="button" onClick={onClose} className="w-full py-3 rounded-full font-black text-lg ring-2 ring-current">
      Back to player page
    </button>
  </>
);

const TONES: WrappedTone[] = ["tertiary", "primary", "secondary"];

type SlideWithoutTone = Omit<WrappedSlide, "tone">;

/** The slides of a player's Wrapped. Slides without data are left out. */
export function buildWrappedSlides(
  context: TennisTable,
  wrapped: PlayerWrapped,
  actions: { onClose: () => void; onRestart: () => void },
): WrappedSlide[] {
  const { onClose, onRestart } = actions;
  if (wrapped.games === 0) {
    return [
      {
        id: "no-games",
        tone: "tertiary",
        content: <NoGamesSlide context={context} wrapped={wrapped} onClose={onClose} />,
      },
    ];
  }

  const slides: (SlideWithoutTone | false)[] = [
    { id: "intro", content: <IntroSlide context={context} wrapped={wrapped} /> },
    { id: "games", content: <GamesSlide context={context} wrapped={wrapped} /> },
    { id: "results", content: <ResultsSlide wrapped={wrapped} /> },
    (wrapped.rank.history.some((point) => point.rank !== undefined) || wrapped.rank.becameRankedAt !== undefined) && {
      id: "rank",
      content: <RankSlide context={context} wrapped={wrapped} />,
    },
    { id: "opponents", content: <TopOpponentsSlide context={context} wrapped={wrapped} /> },
    wrapped.newOpponents.length > 0 && {
      id: "new-opponents",
      content: <NewOpponentsSlide context={context} wrapped={wrapped} />,
    },
    (!!wrapped.nemesis || !!wrapped.favoriteVictim) && {
      id: "rivals",
      content: <RivalsSlide context={context} wrapped={wrapped} />,
    },
    !!wrapped.twin && { id: "twin", content: <TwinSlide context={context} wrapped={wrapped} /> },
    { id: "rating", content: <RatingSlide wrapped={wrapped} /> },
    (!!wrapped.biggestUpset || !!wrapped.painfulLoss) && {
      id: "odds",
      content: <OddsSlide context={context} wrapped={wrapped} />,
    },
    { id: "time", content: <TimeSlide wrapped={wrapped} /> },
    { id: "hours", content: <HoursSlide wrapped={wrapped} /> },
    wrapped.scored.games > 0 && { id: "points", content: <PointsSlide wrapped={wrapped} /> },
    !!wrapped.achievements &&
      wrapped.achievements.total > 0 && {
        id: "achievements",
        content: <AchievementsSlide context={context} wrapped={wrapped} />,
      },
    (wrapped.tournaments.played > 0 || !!wrapped.bestSeason) && {
      id: "trophies",
      content: <TrophiesSlide wrapped={wrapped} />,
    },
    !!wrapped.hallOfFame &&
      wrapped.hallOfFame.end > 0 && { id: "hall-of-fame", content: <HallOfFameSlide wrapped={wrapped} /> },
    { id: "personality", content: <PersonalitySlide wrapped={wrapped} /> },
    {
      id: "summary",
      content: <SummarySlide context={context} wrapped={wrapped} onClose={onClose} onRestart={onRestart} />,
    },
  ];
  return slides
    .filter((slide): slide is SlideWithoutTone => slide !== false)
    .map((slide, i) => ({ ...slide, tone: TONES[i % TONES.length] }));
}

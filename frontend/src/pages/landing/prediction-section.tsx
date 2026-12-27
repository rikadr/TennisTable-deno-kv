import { useState } from "react";
import { createDemoEvents } from "../../client/demo/demo-events";
import { DEMO_SLUG } from "../../client/demo/demo-tenant";
import { TennisTable } from "../../client/client-db/tennis-table";
import { Predictions } from "../../client/client-db/predictions";
import { inputClass } from "../../common/form-field";
import expectedLeaderboardImage from "../../img/start-page/expected-leaderboard.webp";
import expectedScoreImage from "../../img/start-page/expected-score.webp";

const HOW_IT_WORKS: { title: string; text: string }[] = [
  {
    title: "It learns from every point",
    text: "The model finds one skill level for each player from all games, sets and points in the office. A clear win counts more than a close one.",
  },
  {
    title: "It predicts games nobody has played",
    text: "Two players who never met still get a prediction. The model follows the chain of opponents between them.",
  },
  {
    title: "It follows the game live",
    text: "Track a game, and the win chance moves after each point, on the phone and on the TV.",
  },
  {
    title: "It looks ahead in tournaments",
    text: "See the chance of each player to win the tournament, and the round where each player will most likely go out.",
  },
];

const EXPECTED: { title: string; text: string; image: string; height: number; alt: string }[] = [
  {
    title: "The expected leaderboard",
    text: "Compare the leaderboard of today with the one the model expects. The lines show who is too high, and who is too low.",
    image: expectedLeaderboardImage,
    height: 958,
    alt: "The leaderboard of today next to the expected leaderboard. Noah goes from number 9 to number 6.",
  },
  {
    title: "Your expected score",
    text: "The score graph of each player can also show the expected score after each game. When the thin white line is higher, you are better than your score.",
    image: expectedScoreImage,
    height: 819,
    alt: "The score of Noah over time, with a thin white line for the expected score, which is 133 points higher today",
  },
];

/** The prediction model of the app, with the games of the demo, so that a visitor can try it here. */
export const PredictionSection: React.FC<{ className?: string; headingClass?: string }> = ({
  className,
  headingClass,
}) => (
  <div className={className}>
    <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
      <div>
        <h2 className={headingClass}>Know the favorite before the first serve</h2>
        <p className="mt-4 text-lg font-normal">
          A statistical model predicts each game in your office. We tested it on 1,734 real games. It predicted each one
          from only the games before it.
        </p>
        <p className="mt-4 text-lg font-normal">
          Each prediction shows how sure the model is, and the app shows how it got the number.
        </p>
      </div>
      <TryThePrediction />
    </div>
    <dl className="mt-14 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
      {HOW_IT_WORKS.map(({ title, text }) => (
        <div key={title}>
          <dt className="text-xl font-bold">{title}</dt>
          <dd className="mt-2 opacity-80">{text}</dd>
        </div>
      ))}
    </dl>
    <div className="mt-20 md:mt-28 max-w-2xl">
      <h2 className={headingClass}>See who is better than their rank</h2>
      <p className="mt-4 text-lg font-normal">
        A score also depends on who you play, and how often. The expected score removes that effect. It is the score you
        would have if all ranked players played each other the same number of times.
      </p>
    </div>
    <div className="mt-10 grid gap-x-16 gap-y-14 md:grid-cols-2">
      {EXPECTED.map(({ title, text, image, height, alt }) => (
        <div key={title} className="max-w-md">
          <h3 className="text-2xl font-bold">{title}</h3>
          <p className="mt-3 text-lg font-normal md:min-h-[8.75rem] lg:min-h-0">{text}</p>
          <img
            src={image}
            width={640}
            height={height}
            alt={alt}
            loading="lazy"
            className="mt-6 w-full h-auto rounded-2xl"
          />
        </div>
      ))}
    </div>
    <a
      href={`/${DEMO_SLUG}/simulations/expected-leaderboard`}
      className="mt-8 inline-block py-2 text-lg font-semibold underline underline-offset-4 hover:opacity-80"
    >
      See the expected leaderboard in the demo
    </a>
  </div>
);

const TryThePrediction: React.FC = () => {
  const [tennisTable] = useState(() => new TennisTable({ events: createDemoEvents(Date.now()) }));
  const [predictions] = useState(() => new Predictions(tennisTable));
  const [player1, setPlayer1] = useState("demo-maya");
  const [player2, setPlayer2] = useState("demo-olivia");

  const prediction = predictions.getPredictedFraction(player1, player2);
  const { won, lost } = predictions.getDirectGameStats(player1, player2);
  const percent = Math.round((prediction?.fraction ?? 0.5) * 100);
  const [name1, name2] = [tennisTable.playerName(player1), tennisTable.playerName(player2)];

  const playerSelect = (label: string, value: string, other: string, onChange: (id: string) => void) => (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className={inputClass}>
      {tennisTable.players
        .filter(({ id }) => id !== other)
        .map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
    </select>
  );

  return (
    <div className="rounded-2xl p-5 xs:p-6 bg-primary-background text-primary-text">
      <h3 className="text-xl font-bold">Who wins the next game?</h3>
      <div className="mt-4 grid grid-cols-2 gap-4">
        {playerSelect("Player 1", player1, player2, setPlayer1)}
        {playerSelect("Player 2", player2, player1, setPlayer2)}
      </div>
      <output className="block">
        <span className="sr-only">
          {name1} has a win chance of {percent}% against {name2}.
        </span>
        <span aria-hidden className="mt-6 flex justify-between text-5xl font-bold tabular-nums">
          <span>{percent}%</span>
          <span>{100 - percent}%</span>
        </span>
      </output>
      <div aria-hidden className="mt-3 h-4 rounded-full overflow-hidden bg-primary-text">
        <div
          className="h-full bg-tertiary-background transition-all duration-500 motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-4 text-base font-normal">
        {name1} won {won} of {won + lost} games against {name2}. The model also uses the other{" "}
        {tennisTable.games.length - won - lost} games in the demo office. The confidence is{" "}
        {Math.round((prediction?.confidence ?? 0) * 100)}%.
      </p>
      <a
        href={`/${DEMO_SLUG}/1v1?player1=${player1}&player2=${player2}`}
        className="mt-4 inline-block py-2 font-semibold underline underline-offset-4 hover:opacity-80"
      >
        See their games in the demo
      </a>
    </div>
  );
};

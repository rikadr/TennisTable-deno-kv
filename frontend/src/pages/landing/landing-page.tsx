import { useEffect } from "react";
import { Helmet, HelmetProvider } from "react-helmet-async";
import { DEMO_SLUG } from "../../client/demo/demo-tenant";
import { classNames } from "../../common/class-names";
import achievementsImage from "../../img/start-page/achievements.webp";
import compareImage from "../../img/start-page/compare.webp";
import dashboardImage from "../../img/start-page/dashboard.webp";
import gameImage from "../../img/start-page/game.webp";
import leaderboardImage from "../../img/start-page/leaderboard.webp";
import tournamentImage from "../../img/start-page/tournament.webp";
import { CreateOffice } from "./create-office";
import { OpenOfficeForm, YourOffices } from "./open-office";

const DEMO_PATH = `/${DEMO_SLUG}`;

const FEATURES: { title: string; text: string; image: string; alt: string }[] = [
  {
    title: "Track a game point by point",
    text: "Use your phone as the scoreboard. After the game, see the win chance after each point, the serves and the longest runs. In a hurry? Add only the result.",
    image: gameImage,
    alt: "Details of a game, with a graph of the win chance after each point",
  },
  {
    title: "Run a tournament at lunch",
    text: "Players sign up on their own phones. The app makes the groups and the bracket, finds the next games, and can give each player a second chance.",
    image: tournamentImage,
    alt: "A tournament bracket with 8 players",
  },
  {
    title: "Find out who is the favorite",
    text: "Compare 2 players to see their history and the win chance in the next game. The prediction uses all games in the office.",
    image: compareImage,
    alt: "Two players with 6 wins each, and a win chance of 57% to 43%",
  },
  {
    title: "Give everyone something to play for",
    text: "A new season starts each quarter, so everyone gets a new start. Players also earn more than 80 achievements, not only the players at the top.",
    image: achievementsImage,
    alt: "The achievements of an office",
  },
];

const MORE_FEATURES: { title: string; text: string }[] = [
  { title: "Live score on a TV", text: "Show the sets, the points and the win chance on a big screen." },
  { title: "Your year in review", text: "Each player gets a summary of the year, with the best games and rivals." },
  { title: "Profile pictures", text: "Take a picture with the phone, and see the face on the leaderboard." },
  { title: "Hall of Fame", text: "Players who leave the office keep their place in its history." },
  { title: "Statistics", text: "See the most active days, the player network and the skill over time." },
  { title: "On the home screen", text: "Add your office to the home screen, and open it like an app." },
];

const STEPS = [
  "Write the name of your office, and select a username and a password.",
  "Add the players.",
  "Share the address. All players can then add games, without a login.",
];

const orangeButton =
  "inline-block rounded-lg px-6 py-3 text-lg font-semibold bg-tertiary-background text-tertiary-text hover:opacity-80";
const width = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const heading = "text-3xl md:text-4xl font-bold";

/** The home page. It is outside the router, because the router needs a tenant. */
export const LandingPage: React.FC = () => {
  useEffect(() => {
    // The browser looks for the target of a link before React shows the page.
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    <HelmetProvider>
      <Helmet>
        <title>Tennis🏆💔Table - The table tennis leaderboard for your office</title>
        <link
          rel="icon"
          href={`data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox='0 0 100 100'><text y='.9em' font-size='90'>🏓</text></svg>`}
        />
      </Helmet>
      <div className="theme-start bg-secondary-background text-secondary-text">
        {/* Clip, not hidden: a hidden overflow can still scroll, and then the header is gone. */}
        <div className="relative overflow-clip bg-primary-background text-primary-text">
          <TableLines />
          <header className={classNames(width, "relative flex items-center justify-between gap-4 pt-8")}>
            <span className="text-lg xs:text-xl font-bold">Tennis🏆💔Table</span>
            <a href="#open-office" className="py-2 font-semibold underline underline-offset-4 hover:opacity-80">
              Open your office
            </a>
          </header>

          <section className={classNames(width, "relative mb-0 pt-10 md:pt-16")}>
            <div className="max-w-3xl">
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold leading-tight md:leading-tight">
                The table tennis leaderboard for your office
              </h1>
              <p className="mt-4 text-lg md:text-xl font-normal">
                Add a game in a few seconds. The app updates the ranking, runs your tournaments, and shows who is the
                favorite in the next game.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#create-office" className={orangeButton}>
                  Create your office
                </a>
                <a
                  href={DEMO_PATH}
                  className="inline-block rounded-lg px-6 py-3 text-lg font-semibold ring-2 ring-inset ring-primary-text hover:opacity-80"
                >
                  Try the demo
                </a>
              </div>
              <YourOffices className="mt-8" />
            </div>

            <div className="relative mt-12 md:mt-16">
              <img
                src={dashboardImage}
                width={1600}
                height={1025}
                alt="The dashboard of an office, with the leaderboard, the season, the tournaments and the recent games"
                className="hidden md:block w-[88%] h-auto rounded-t-xl shadow-2xl"
              />
              <img
                src={leaderboardImage}
                width={640}
                height={1206}
                alt="The leaderboard on a phone"
                className="mx-auto -mb-24 w-64 h-auto rounded-3xl border-4 border-secondary-text shadow-2xl md:absolute md:right-0 md:-top-12 md:mb-0 md:w-48 lg:w-64"
              />
            </div>
          </section>
        </div>

        <main>
          <section className={classNames(width, "mb-0 py-16 md:py-24")}>
            <h2 className={classNames(heading, "max-w-2xl")}>Each game counts</h2>
            <p className="mt-4 max-w-2xl text-lg font-normal">
              The ranking uses Elo, the same system as in chess. You win more points when you beat a better player, so a
              game against the best player in the office is always worth it.
            </p>
            <div className="mt-12 md:mt-16 flex flex-col gap-16 md:gap-24">
              {FEATURES.map((feature, index) => (
                <Feature key={feature.title} {...feature} imageFirst={index % 2 === 1} />
              ))}
            </div>
          </section>

          <section className="mb-0 bg-secondary-text text-secondary-background">
            <div className={classNames(width, "py-16 md:py-24")}>
              <h2 className={heading}>Also in the app</h2>
              <dl className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                {MORE_FEATURES.map(({ title, text }) => (
                  <div key={title}>
                    <dt className="text-xl font-bold">{title}</dt>
                    <dd className="mt-1 opacity-80">{text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          <section className="mb-0 bg-tertiary-background text-tertiary-text">
            <div className={classNames(width, "py-12 flex flex-col md:flex-row md:items-center justify-between gap-6")}>
              <div>
                <h2 className={heading}>Try it before you create an office</h2>
                <p className="mt-2 text-lg font-normal">
                  The demo has 10 players and 6 months of games. Add a game and see what changes.
                </p>
              </div>
              <a
                href={DEMO_PATH}
                className="self-start md:self-auto shrink-0 rounded-lg px-6 py-3 text-lg font-semibold bg-secondary-text text-secondary-background hover:opacity-80"
              >
                Open the demo
              </a>
            </div>
          </section>

          <div className="bg-primary-background text-primary-text">
            <div className={classNames(width, "py-16 md:py-24 grid gap-14 md:grid-cols-2")}>
              <div>
                <h2 className={heading}>Start in 1 minute</h2>
                <ol className="mt-6 flex flex-col gap-4 text-lg list-decimal pl-6">
                  {STEPS.map((step) => (
                    <li key={step} className="pl-2">
                      {step}
                    </li>
                  ))}
                </ol>
                <section id="open-office" className="mb-0 mt-14 max-w-sm scroll-mt-8">
                  <h2 className="mb-4 text-2xl font-bold">Is your office already here?</h2>
                  <OpenOfficeForm />
                </section>
              </div>
              <section id="create-office" className="mb-0 scroll-mt-8">
                <h2 className="mb-4 text-2xl font-bold">Create your office</h2>
                <CreateOffice />
              </section>
            </div>
          </div>
        </main>
      </div>
    </HelmetProvider>
  );
};

const Feature: React.FC<(typeof FEATURES)[number] & { imageFirst: boolean }> = ({
  title,
  text,
  image,
  alt,
  imageFirst,
}) => (
  <div className="grid items-center gap-8 md:grid-cols-2 md:gap-16">
    <div className={classNames("max-w-md", imageFirst && "md:order-last")}>
      <h3 className="text-2xl md:text-3xl font-bold">{title}</h3>
      <p className="mt-3 text-lg font-normal">{text}</p>
    </div>
    <div className="flex justify-center rounded-2xl px-6 pt-8 overflow-hidden bg-primary-background">
      <img
        src={image}
        width={640}
        height={1206}
        alt={alt}
        loading="lazy"
        className="w-72 h-auto aspect-[4/5] object-cover object-top rounded-t-3xl border-4 border-b-0 border-secondary-text"
      />
    </div>
  </div>
);

/** The white lines of a table tennis table, seen from above, and a ball. */
const TableLines: React.FC = () => (
  <div aria-hidden className="absolute inset-0">
    <div className="absolute inset-x-2 sm:inset-x-4 top-2 sm:top-4 -bottom-4 border-4 border-primary-text/80" />
    <div className="absolute inset-y-4 right-[22%] w-0.5 bg-primary-text/40 hidden lg:block" />
    <div className="absolute hidden lg:block right-[9%] top-40 size-14 rounded-full bg-tertiary-background shadow-[10px_18px_12px_rgba(0,0,0,0.3)]" />
  </div>
);

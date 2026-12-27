import { ChangelogTag } from "./changelog-tags";

/** A paragraph or a bullet list. Keeps posts writable without a markdown dependency. */
export type ChangelogBlock = { kind: "text"; text: string } | { kind: "list"; items: string[] };

export type ChangelogPost = {
  /** Url slug. Stable - it is a permalink. */
  slug: string;
  title: string;
  /** ISO date (yyyy-mm-dd). */
  date: string;
  tags: ChangelogTag[];
  /** One or two sentences, shown in the list view. */
  summary: string;
  body: ChangelogBlock[];
};

const text = (value: string): ChangelogBlock => ({ kind: "text", text: value });
const list = (...items: string[]): ChangelogBlock => ({ kind: "list", items });

/**
 * Backfilled from the git history, newest first.
 *
 * The bar for a post: it changes something players can see or try, or it is a
 * significant change under the hood. Small fixes, admin-only tweaks and
 * internal plumbing are left out.
 *
 * A small change to a feature that already has a post is an edit to that post,
 * not a new one - and if it is not worth the edit, it is not worth recording at
 * all. See the Changelog section of CLAUDE.md for the full criteria.
 *
 * `new-feature` is for a feature that did not exist before. Anything added
 * inside a feature that already shipped is a `feature-update`, however new it
 * is to play with - new achievements update Achievements, a tournament format
 * or tab updates Tournaments, and a new theme updates Theme support.
 *
 * Write in ASD-STE100 Simplified Technical English: short sentences, active
 * voice, simple present tense, one idea per sentence, consistent terms, and no
 * idioms, metaphors or humour. Keep only the most valuable content. The reader
 * must understand a post quickly and correctly. Write about what is new, and
 * describe the behaviour before the change only where that is necessary.
 */
export const CHANGELOG_POSTS: ChangelogPost[] = [
  {
    slug: "ranking-rules-and-start-elo",
    title: "Ranking rules and a start Elo from the expected score",
    date: "2026-12-27",
    tags: ["feature-update", "technical"],
    summary:
      "A new player becomes ranked when the player meets the ranking rules. The player then starts at the expected score, not at 1000.",
    body: [
      text(
        "An admin sets the ranking rules. A player becomes ranked at the first game where the player meets all 3 rules:",
      ),
      list(
        "A minimum number of different opponents.",
        "A minimum number of games.",
        "A minimum number of games with all points recorded.",
      ),
      text(
        "The player page and the unranked players on the dashboard show the progress toward each rule. No player is ranked until 5 players meet the rules.",
      ),
      text(
        "When a player becomes ranked, the app calculates the expected score from the games up to that time. The player starts with that score, rounded to the nearest 50. A game moves points only when both players are ranked. So the games before a player is ranked change no score, and the total of all points stays the sum of the start scores.",
      ),
      text(
        "The leaderboard gives each player a different place. Players with the same score are in this order: more wins, more games, the earlier first game, the earlier registration.",
      ),
      text(
        "The scores, the ranks and the score history change for all players, also back in time. Before, every player started at 1000. A new player who was weaker or stronger than 1000 moved points to or from the ranked players for many games. The new scores are more correct.",
      ),
    ],
  },
  {
    slug: "create-your-own-office",
    title: "Create a new office on the start page",
    date: "2026-12-26",
    tags: ["new-feature"],
    summary: "Anyone can now create an office for a new group of players. The office works immediately.",
    body: [
      text(
        'Open `officepong.vercel.app` and select "Create a new office". Write the name of the office, and a username and a password for the first admin.',
      ),
      list(
        "Each office has its own players, games, leaderboard, seasons and tournaments.",
        "You cannot change the address of an office later.",
        "An admin can change the name, the theme and the game limit in the Settings tab on the admin page.",
        "Anyone who knows the address can see the office and add games.",
      ),
    ],
  },
  {
    slug: "one-site-for-all-offices",
    title: "One site for all offices, at a new address",
    date: "2026-12-26",
    tags: ["technical"],
    summary:
      "The app has a new address: `officepong.vercel.app`. All offices use the same site, and each office has its own path.",
    body: [
      text(
        "The first part of the path is the office, for example `officepong.vercel.app/optio`. The old addresses and the links to them send you to the new address.",
      ),
      list(
        "Log in again if you have a user.",
        "Select your theme again on the settings page if you changed it.",
        "If you installed the app on your phone, install it again from the new address.",
        "Each office is its own app on your phone. Open the office before you add it to the home screen.",
      ),
      text(
        "Before this change, each office had its own site and its own server. Now one site and one server serve all offices. The server finds the office in each request, and reads only the data of that office. A new office does not need a new deployment.",
      ),
    ],
  },
  {
    slug: "wrapped-2026",
    title: "Wrapped 2026: a summary of your year",
    date: "2026-12-07",
    tags: ["new-feature"],
    summary:
      "Each player has a Wrapped: a set of full-screen slides that show the year of the player. Open it with the Wrapped 2026 button on the player page.",
    body: [
      text(
        "The player page shows a Wrapped 2026 button when the player played 1 or more games in 2026. In December and January, a banner on the dashboard tells that Wrapped is ready. Tap the right side for the next slide and the left side for the previous slide.",
      ),
      list(
        "Games played, days played, and your position in the league by games played.",
        "Wins, win rate, and your rank over the year. The slide shows the day you became ranked.",
        "Your top 5 opponents, your new opponents, your nemesis and the opponent you beat most.",
        "Your twin: the player with the year most like yours.",
        "The change of your rating, your biggest upset win and your most painful loss.",
        "Your games per month and per hour, and the points and sets of the year.",
        "Your achievements of the year and the rarest of them.",
        "Tournaments, your best season rank, the change of your Hall of Fame score and rank, and your table personality.",
      ),
      text(
        "The biggest upset and the most painful loss use the prediction model of the app. The win chance is the prediction just before the game, the same value as on the game details page. A game counts only when both players have 5 or more games before it and the prediction has a confidence of 10% or more.",
      ),
      text(
        "The last slide is a summary card with a Share button. In December, Wrapped shows the current year. From January to November, it shows the previous year.",
      ),
    ],
  },
  {
    slug: "game-details-after-values-with-a-late-score",
    title: "Correct values on game details when a player adds or changes a score later",
    date: "2026-11-26",
    tags: ["bug-fix"],
    summary:
      "The game details and What changed pages use the current score of each game, also when a player adds or changes the score after the game.",
    body: [
      text(
        "The app counts a score at the time its game was played. A score that a player adds or changes later on the edit page applies to that game and to the games after it.",
      ),
      text(
        "This changes the values before and after a game on the game details page: the Ranks and scores table, the expected score, the Hall of Fame score and the win prediction. The What changed page and the Hall of Fame history use the same rule.",
      ),
      text(
        "Before this change, these values counted a score at the time a player stored it. For a game scored later, the app calculated the values without the score. For a changed score, it used the old score. The leaderboards were correct.",
      ),
    ],
  },
  {
    slug: "tracked-game-saves-on-end-match",
    title: "A tracked game saves on End Match and continues after you leave",
    date: "2026-11-26",
    tags: ["feature-update"],
    summary:
      "The End Match button of the game tracker saves the game immediately. A tracked game that you leave stays on the device, and you can continue it.",
    body: [
      text(
        "The End Match button saves the game and opens the game details page. That page shows the score, the win % graph and the point log. The tracker has no review step and no Confirm button. Before this change, the app lost a game when a player left that step.",
      ),
      text(
        "The game tracker stores the game on the device after each point. If you leave the page or close the browser, the Add game page opens the tracker again with the same score. The stored game stays until you save it or cancel it.",
      ),
      text(
        "The new Cancel match button below the score deletes the tracked game. Use it to start a different game on a device that has a stored game.",
      ),
    ],
  },
  {
    slug: "sweet-tooth-missed-on-a-skipped-count",
    title: "Sweet Tooth 🥯 was not given to some players",
    date: "2026-11-19",
    tags: ["bug-fix"],
    summary:
      "Sweet Tooth 🥯 now goes to each player with 5 or more donut sets won. Some players with 6 or more sets did not have it.",
    body: [
      text(
        "A player earns Sweet Tooth 🥯 in the game that takes the count of donut sets won to 5 or more. The date of the achievement is the date of that game.",
      ),
      text(
        "Before this change, the app gave the achievement only at a count of exactly 5. A game with 2 or more donut sets can take the count from 4 to 6. A player with such a game did not get the achievement.",
      ),
      text(
        "The app calculates achievements from the full history, so these players now have the achievement. The number of players who hold Sweet Tooth 🥯, and its rarity rank, can be different from before.",
      ),
    ],
  },
  {
    slug: "5-new-achievements-arch-rivals-turnaround-set-point-saver-server-master-season-closer",
    title: "5 new achievements: Arch Rivals, Turnaround, Set Point Saver, Server Master and Season Closer",
    date: "2026-11-07",
    tags: ["feature-update"],
    summary:
      "5 new achievements. 3 of them use the point-by-point data of tracked games, and Server Master is the first to use the serve data.",
    body: [
      list(
        "Arch Rivals 🆚 - play as many games against one opponent as any pair in league history. Both players earn it, one time for each pair. The first record needs 20 games.",
        "Turnaround 🔄 - win a set where you trailed by 6 or more points. Each such set earns it.",
        "Set Point Saver 🛡️ - win 5 sets where the opponent had the set point. You earn it one time.",
        "Server Master 🤵 - win 10 of your serve points in a row in one game. The points of the opponent's serve do not stop the run. The achievement shows the run of the game that earned it, and the progress shows your longest run.",
        "Season Closer 🔚 - play in the last game of a season. Both players earn it when the season ends.",
      ),
      text(
        "Turnaround, Set Point Saver and Server Master count only tracked games. Server Master also needs the serve data, which older tracked games do not have. The app calculates achievements from history, so earlier games also count.",
      ),
    ],
  },
  {
    slug: "perfect-week-no-losses-and-winning-week",
    title: "Perfect Week needs a week with no losses, and new achievement Winning Week",
    date: "2026-11-06",
    tags: ["feature-update"],
    summary:
      "Perfect Week 🗓️ now needs zero losses in the week. Winning Week 📈 is new and uses the previous Perfect Week rule.",
    body: [
      list(
        "Winning Week 📈 - win a game on each of 5 consecutive days in the same week. Monday to Friday, Tuesday to Saturday and Wednesday to Sunday all count. Losses do not stop it.",
        "Perfect Week 🗓️ - the same 5 consecutive won days, and no losses from Monday to Sunday.",
      ),
      text(
        "The app gives a Perfect Week only after the week ends, because a loss on a later day stops it. Perfect Day ☀️ works the same way for one day.",
      ),
      text(
        "The app calculates achievements from history. Each earlier Perfect Week is now a Winning Week. Only the weeks with no losses also keep a Perfect Week.",
      ),
    ],
  },
  {
    slug: "player-network-top-opponents",
    title: "Player network: link by top opponents",
    date: "2026-11-05",
    tags: ["feature-update"],
    summary:
      "The player network has a new link mode. It links 2 players when each is in the top opponents list of the other.",
    body: [
      text(
        'Select "Top opponents" above the graph. The slider sets the length of the top list for each player. At 3, the list is the 3 opponents with the most games against that player.',
      ),
      text(
        "A link shows only when both players have the other in their list. On a tie in game count, the opponent with the more recent game ranks higher.",
      ),
      text(
        'Clear "Include retired players" to remove the retired players and their games from the graph. Then a top list contains only active players. This works in both link modes.',
      ),
    ],
  },
  {
    slug: "tv-overlay-set-by-set-score",
    title: "New TV overlay with set scores and win chance",
    date: "2026-11-03",
    tags: ["feature-update"],
    summary:
      "The TV overlay has a new layout for a 16:9 broadcast. It shows the score of each set and the live win chance.",
    body: [
      list(
        "The scoreboard is at the top centre. Player 1 is on the top row and player 2 is on the bottom row.",
        "Each set has a section after the names. The current set is on the right, with black text on white.",
        "When a set ends, the score of the set winner gets a yellow background. A new section at 0-0 starts.",
        "A yellow dot before a name shows the player who must serve.",
      ),
      text(
        "The win chance bar is at the bottom centre. Player 1 is orange and player 2 is blue. A colour tab before each name in the scoreboard shows which colour is which player.",
      ),
      text(
        "After each set, the overlay shows a chart of the win chance for the match so far for 20 seconds. When the admin ends the match, the scoreboard and the chart stay on the screen until the next game starts.",
      ),
      text(
        "The overlay uses fixed colours, not the player colours. A green player colour disappeared when the broadcast removed the green background.",
      ),
    ],
  },
  {
    slug: "predictions-from-player-strengths",
    title: "Win predictions use all games",
    date: "2026-10-11",
    tags: ["feature-update", "technical"],
    summary:
      "The app fits 1 skill level to each player from all games, and predicts each game from the gap between the 2 skill levels. The predictions are more accurate, most of all for players who never played each other.",
    body: [
      text(
        "Each game has an effect on each prediction, through chains of opponents of any length. Before, the app used the games between the 2 players and chains through 1 or 2 other players only.",
      ),
      list(
        "The game result counts most, then the sets, then the points. A game with no score adds only its result.",
        "Each player starts at the average skill level. The first games move a new player far, so 1 bad game puts the player low at once.",
        "The confidence shows how much evidence there is for the gap between the 2 skill levels.",
        "The predictions tab of a player shows how the app calculates each prediction: the 2 skill levels, the gap, the evidence and the confidence.",
      ),
      text(
        "A test predicted each of the last 1 734 games from the games before it. The log loss was 0.474, not 0.523. For players who never played each other, it was 0.305, not 0.493. A lower log loss is better.",
      ),
      text(
        "With real data, the predictions between ranked players change by 7.7 percentage points on average. The largest changes are for players with few games who never played each other. 25 of 39 expected ranks change.",
      ),
    ],
  },
  {
    slug: "achievements-in-web-worker",
    title: "The app calculates achievements in the background",
    date: "2026-10-11",
    tags: ["technical"],
    summary:
      "A web worker calculates the achievements, so the pages show without waiting for them. The achievements and the Hall of Fame show when the calculation is done.",
    body: [
      text(
        "The app calculates all achievements, and the progression of all players, in a web worker. Before, the browser calculated them when you opened a page, and the page stopped until the calculation was done.",
      ),
      text(
        'While the calculation runs, the pages that need achievements show "Calculating achievements…". These are the achievements pages, the achievements tab of a player, the recent achievements on the dashboard and the Hall of Fame.',
      ),
      text(
        "The progression of all players is also 7 times faster. With real data, it takes 0.2 seconds, not 1.5 seconds.",
      ),
    ],
  },
  {
    slug: "record-grace-period",
    title: "No awards for 5 league records in the first 7 days of a league",
    date: "2026-10-10",
    tags: ["feature-update"],
    summary:
      "Earliest Game, Latest Game and Hero of the Day, Week and Month give no awards in the first 7 days after the first game of a league.",
    body: [
      text(
        "When a league starts, all records are low, so almost every game set one of these records. In the first 7 days, the records change, but nobody earns them.",
      ),
      text(
        "After the 7 days, a game must reach the records that the first 7 days set. The other league records already need a minimum value, so they do not change.",
      ),
      text(
        "The app calculates the achievements from the full game history. Awards from the first 7 days of the league are gone.",
      ),
    ],
  },
  {
    slug: "record-achievements-award-a-tie",
    title: "League record achievements now award a tie",
    date: "2026-10-10",
    tags: ["feature-update"],
    summary:
      "A result that equals a league record now earns the achievement. Only a better result moves the record and its holder.",
    body: [
      text("These achievements now go to a result that equals the league record:"),
      list(
        "Longest Win Streak, Longest Lose Streak and Yin Yang",
        "David and Goliath",
        "Marathon Set, Shootout and Yin Yang Points",
        "Hero of the Day, Hero of the Week and Hero of the Month",
        "Earliest Game and Latest Game",
      ),
      text(
        "A tie earns the achievement, but the record and its holder do not change. Only a better result moves the record. Leap Frog and Choker already use this rule.",
      ),
      text(
        "When 2 players reach the record in the same game, both players earn it. The progress bar ends at the record, not at 1 more than the record. The app calculates the achievements from the full game history, so players get new awards for games they played before this change.",
      ),
    ],
  },
  {
    slug: "recent-achievements-search",
    title: "Search on the recent achievements list",
    date: "2026-10-09",
    tags: ["feature-update"],
    summary: "The Recent view of the achievements page has a search field. More achievements fit on one screen.",
    body: [
      text(
        "Type in the search field to find an achievement by its name or description, or by the player who earned it.",
      ),
      text(
        "The list puts the achievements under a heading for each day. Each row is smaller, so more achievements fit on the screen. The list shows 100 achievements first, and Show more adds 100 more.",
      ),
      text(
        "The search looks at all achievements, so it clears the achievement filter. When you select an achievement, the app clears the search.",
      ),
      text("The search is in the url, so you can share a link."),
    ],
  },
  {
    slug: "collector-even-steven-student-mentor-achievements",
    title:
      "7 new achievements: Collector, Even Steven, Student Becomes Master, Mentor, Tug of War, Yin Yang Points and Rock Paper Scissors",
    date: "2026-10-08",
    tags: ["feature-update"],
    summary:
      "Collector 🃏, Even Steven ⚖️, Student Becomes Master 🎓, Mentor 🧑‍🏫, Tug of War 🤼, Yin Yang Points 🌗 and Rock Paper Scissors ✂️ are new achievements.",
    body: [
      list(
        "Collector 🃏 - win a set with each losing score from 11–0 to 11–9. A deuce set does not count.",
        "Even Steven ⚖️ - have as many wins as losses against one opponent, after 20 or more games together. Both players earn it.",
        "Student Becomes Master 🎓 - beat your first opponent after you lost your first game to them.",
        "Mentor 🧑‍🏫 - a player who played their first game against you reaches the top 3 on the leaderboard.",
        "Tug of War 🤼 - play a set where the lead changes 5 or more times. A tie is not a lead change. Only tracked games count. Both players earn it.",
        "Yin Yang Points 🌗 - play as many alternating points in a row as anyone in the league history. The run continues across sets. Only tracked games count. Both players earn it.",
        "Rock Paper Scissors ✂️ - in one day, you beat a player and that player beats a third player. The third player beats you. All 3 players earn it with the last game of the cycle.",
      ),
      text(
        "You can earn Mentor 1 time for each player, Tug of War 1 time for each game, and Rock Paper Scissors 1 time for each cycle. Yin Yang Points is a league record. A run that equals the record earns it, and only a longer run takes the record from the players who hold it. You can earn each of the other 3 achievements 1 time.",
      ),
      text(
        "Progress for Even Steven uses the active opponent of 20 or more games who is closest to equal. 0% is 20 or more games from equal. Progress for Mentor uses your highest player on the leaderboard without a Mentor. 0% is last place and 100% is 3rd place.",
      ),
      text(
        "The app also checks the games that players played before this change. Collector, Tug of War and Yin Yang Points are in the Game Feats group. The other 4 are in the Social group.",
      ),
    ],
  },
  {
    slug: "bad-side-bandit-new-rule",
    title: "Bad Side Bandit has a new rule",
    date: "2026-10-08",
    tags: ["feature-update"],
    summary:
      "To earn Bad Side Bandit 😵, win 10 games where you played more sets on the bad side of the table than your opponent.",
    body: [
      text(
        "A game counts when you win it and the game records more sets with you on the bad side than with your opponent on the bad side. A set with 2 equal sides, or with no recorded side, does not count.",
      ),
      text(
        "The previous rule counted the sets you won from the bad side. The app calculates the achievement again from all games, so some players can lose it and other players can get it.",
      ),
    ],
  },
  {
    slug: "choker-achievement",
    title: "New achievement: Choker",
    date: "2026-10-08",
    tags: ["feature-update"],
    summary:
      "Choker 😬 is a new league record achievement. Lose a set you led by as many points as the record, or more.",
    body: [
      text(
        "The lead is the largest number of points you were ahead in the set. Only games tracked point by point count, because only they show the score during the set.",
      ),
      text(
        "A lead of 3 points sets the first record. After that, a lead equal to the record earns Choker. Only a larger lead changes the record holder.",
      ),
      text(
        "The game winner can also earn it for a set they lost. The app also checks the tracked games that are already played. Choker is in the Game Feats group.",
      ),
    ],
  },
  {
    slug: "double-donut-achievement",
    title: "2 new achievements: Double Donut and First to Finish",
    date: "2026-10-05",
    tags: ["feature-update"],
    summary: "Double Donut 🥨 and First to Finish ✅ are new achievements. You can earn each of them more than 1 time.",
    body: [
      list(
        "Double Donut 🥨 - win 2 or more donut sets in one game. You can earn it again in each game that qualifies.",
        "First to Finish ✅ - be the first player to complete all your matches in the group play of a tournament.",
      ),
      text(
        "For First to Finish, your last match must be a played game or a skipped match that you win. When 1 game completes the group play of its 2 players, both players earn it. You can earn it 1 time in each tournament.",
      ),
      text(
        "The app also checks the games and tournaments that are already played. Double Donut is in the Game Feats group. First to Finish is in the Competition group.",
      ),
    ],
  },
  {
    slug: "bad-side-compared-with-the-same-player",
    title: "Bad side statistics that remove the difference in level",
    date: "2026-10-02",
    tags: ["feature-update"],
    summary:
      "The bad side card on the statistics page shows the points per set the bad side costs, and how often a player with more sets on the bad side wins a close matchup.",
    body: [
      list(
        "Points per set on the bad side: the points a player loses per set on the bad side. It compares the player with themselves on the good side. It uses sets 1 and 2, because the players change sides after set 1.",
        "More sets on the bad side, in a close matchup: how often the player with more sets on the bad side wins the game. It also shows the share that the ratings expect.",
      ),
      text(
        "Each number shows 2 values: one for close matchups and one for all games. A close matchup has a rating gap below 100 before the game. In an uneven matchup the stronger player wins almost all points on both sides, so the side shows a smaller effect.",
      ),
      text(
        "A chart shows the points per set by the hour the game starts in, because the light changes during the day. An hour shows when it has 20 of these games.",
      ),
      text(
        "The old share of the sets and the points won on the bad side mixed the side with the level of the players. The stronger player often takes the bad side, and then wins most sets on it. If you used those shares to judge the bad side, use the new numbers instead. The old shares are removed.",
      ),
    ],
  },
  {
    slug: "compare-1v1-layout",
    title: "New layout for Compare 1v1",
    date: "2026-10-02",
    tags: ["feature-update", "removed-feature"],
    summary:
      "Compare 1v1 shows the wins, the win chance and the games between 2 players. On a wide screen the games are next to the wins.",
    body: [
      text(
        "Select the name of a player to change the player. Select the picture to open the player page. A button between the players swaps the 2 sides.",
      ),
      text(
        "Each player has a pillar with the number of wins. Below the pillars, the page shows the share of the games that each player won. The win chance box has a Prediction history button that opens the predictions tab of the player page.",
      ),
      text(
        "The list of games shows 1 line for each game. The trophy is in the column of the winner, with the Elo that the winner got. The column headers stay on the screen when you scroll. Select a name in the column headers to open the player page.",
      ),
      text("The page no longer shows the box with the streaks, the score comparison and the score exchange."),
    ],
  },
  {
    slug: "group-play-tab-refresh",
    title: "New layout for the group play tab",
    date: "2026-10-01",
    tags: ["feature-update"],
    summary:
      "The group play tab has new standings and group cards. The tab fits all screen sizes without a sideways scroll.",
    body: [
      list(
        "The standings show the number of games that each player has left to play.",
        "A dashed line shows the cut-off for the finals. Below the line, the players are muted.",
        "Each group card shows a progress bar. In the All games view, the games left to play are at the top.",
        "A group card shows its group size factor when the factor is not 1.",
      ),
      text(
        "On a phone the standings show the points in a column. The wins, the losses, the skips and the games left are on a line below each name. On a wider screen each value has its own column.",
      ),
      text(
        "Each group card has 2 views: Players and All games. The Players view shows first. It shows 1 row for each player, with the number of games completed and the pictures of the opponents. A ribbon below each picture shows the result: 🏆 a win, 🆓 a win on a skip, 💔 a loss, ⛔ a loss on a skip. The rows are in the tie-breaker order.",
      ),
      text(
        "Open a row to see 1 line for each opponent, with the result and the sets. Select a line to open the same menu as a game card. A link to a group game opens the row of player 1 and moves the page to the line of player 2. Select a player in the standings to move the page to the row of that player in the group card. Select the picture or the name in a row to open the player page.",
      ),
    ],
  },
  {
    slug: "recent-games-tags",
    title: "Tags on the recent games page",
    date: "2026-10-01",
    tags: ["feature-update"],
    summary: "The recent games page shows tags for notable games, for example tournament games and achievements.",
    body: [
      text("A game can have these tags:"),
      list(
        "🏆 The tournament round, when the game is a tournament game.",
        "🆕 First meeting: the first game between the 2 players. The game details page also shows this tag.",
        "Each achievement that the game earned, with its icon. 1 tag names all the players who earned it.",
      ),
      text(
        "On a wide screen the tags have their own column. On a phone they show on a line below the game. Hold the pointer on a tag to see the full text.",
      ),
    ],
  },
  {
    slug: "dashboard",
    title: "A new dashboard replaces the leaderboard page",
    date: "2026-10-01",
    tags: ["feature-update"],
    summary:
      "The landing page is now a dashboard. It shows the leaderboard first and uses more columns on wider screens.",
    body: [
      list(
        "Phones show 1 column. The leaderboard comes directly after the live game and tournament cards.",
        "Tablets show 2 columns, and laptops and office screens show 3.",
        "Very wide screens show 4 columns. Live games and tournaments get a column only when they have content.",
      ),
      text(
        "The top 3 players stand on a podium with their score. The table below lists all ranks, also the top 3. It shows the gap in score to the player above, and the win-loss ratio on the overall leaderboard. The Overall and Season buttons are on the leaderboard card.",
      ),
      text(
        "The buttons also select the data of the recent games, the leaderboard changes and the unranked players. The dashboard shows all the information of the old leaderboard page.",
      ),
      text("The page is at `/dashboard`. Links to `/leader-board` open the dashboard."),
    ],
  },
  {
    slug: "symmetric-win-predictions",
    title: "Win predictions are the same in both directions",
    date: "2026-09-30",
    tags: ["bug-fix", "technical"],
    summary:
      "The win prediction for player A against player B is now 100% minus the prediction for B against A. Some predictions, expected scores and ranks change.",
    body: [
      text("The app now calculates each prediction in the same way for the 2 players of a pair:"),
      list(
        "A chain through 2 other players counts both player orders. Before, it counted only 1.",
        "A chain with a 0% link and a 100% link gives no information. Before, it gave 0% in both directions.",
        "The set and point lookups use the average of the 2 directions. Before, they were not exactly symmetric.",
      ),
      text(
        "With real data, the predictions between ranked players change by 0.5 percentage points on average, and by up to 4.7. The expected scores change by up to 11 points, and 4 expected ranks change.",
      ),
      text(
        "The app now also keeps the direct prediction for each pair, and it shares the chains of each player between pairs. The expected line in the score graph shows about 15 times faster.",
      ),
    ],
  },
  {
    slug: "exact-tournament-win-chances",
    title: "Exact win chances for single elimination tournaments",
    date: "2026-09-30",
    tags: ["feature-update", "technical"],
    summary:
      'The Win chance tab and the "How far will you go?" tab calculate a single elimination bracket exactly. The prediction graph is up to 18 times faster.',
    body: [
      text(
        'In a single elimination bracket, the app calculates the chance of each player to win each game, from the first round to the final. The result has no random variation, and the tab shows "Exact calculation". The "How far will you go?" tab uses the same calculation for the chance of each stage.',
      ),
      text(
        'During group play, the app simulates the group play and calculates the bracket exactly for each simulation. The Win chance tab needs 25 times fewer simulations for the same accuracy. The "How far will you go?" tab keeps all the simulations, because the group play places come only from the simulation.',
      ),
      text(
        "A double elimination bracket still uses simulations, and each simulation is faster. All time points of the graph use the same random numbers. The lines move 23% to 58% less from one point to the next, so a change comes more from the played games.",
      ),
    ],
  },
  {
    slug: "expected-score-points-pool",
    title: "Expected scores use a direct calculation",
    date: "2026-09-29",
    tags: ["bug-fix", "technical"],
    summary:
      "The app calculates the expected scores directly, not with a simulation. The result is exact and the same each time. Some expected scores and ranks change.",
    body: [
      text(
        "The expected leaderboard, the expected score of an unranked player and the expected line in the score graph use the new calculation. For each player, the calculation finds the score where the expected results against all opponents equal the predicted results. The expected leaderboard shows in less than 1 second, and the score graph shows about 2 times faster.",
      ),
      text("The change also corrects 3 errors in the previous simulation:"),
      list(
        "The simulation gave a small advantage in each pair to the player who played first. With real data, this moved expected scores by up to 84 points.",
        "The simulation started all players at 1000. Now the total of the expected scores is equal to the total of the current scores.",
        "The expected line in the score graph showed 1000 before the player was in the simulation. Now the line starts at that time.",
      ),
      text(
        "The calculation has no random variation from K = 32, so the gaps between the expected scores are up to about 15 points smaller.",
      ),
    ],
  },
  {
    slug: "group-play-elimination-threshold",
    title: "Elimination threshold for group play",
    date: "2026-09-26",
    tags: ["feature-update"],
    summary:
      "An admin can set the number of players who advance from group play to the bracket, or set no elimination.",
    body: [
      text(
        "A tournament with group play has a new option: the elimination threshold. It sets the number of players who advance to the bracket.",
      ),
      list(
        "Default: the biggest full power of 2. For example, 8 of 11 players advance. This is the same as before.",
        "Custom number: the best players in the total group play standings advance, for example the top 6.",
        "No elimination: all players advance to the bracket.",
      ),
      text(
        "When fewer players sign up than the threshold, all players advance. The admin can change the threshold until the last group play game is played. The info tab shows a custom threshold next to the format.",
      ),
    ],
  },
  {
    slug: "tournament-how-far-will-you-go",
    title: "Stage predictions for tournaments",
    date: "2026-09-25",
    tags: ["feature-update"],
    summary:
      'The tournament Predictions tab has a new "How far will you go?" tab. It shows the stage where each player will most likely leave the tournament.',
    body: [
      text(
        'The Predictions tab now has 2 tabs. "Win chance" holds the win % predictions. "How far will you go?" simulates the rest of the tournament many times from the current state. It counts the stage where each player leaves the tournament.',
      ),
      list(
        "All players: each player with their most frequent stage. The list starts with Winner, then Final, then the earlier rounds.",
        "Per player: all stages, each with a bar for the chance to leave the tournament there. Click a player in the list to open this view.",
        "Double elimination: each player has 2 stages. The first is where they leave the first chance bracket. The second is where they leave the tournament.",
        'Group play: a player who does not qualify gets their place in the total group play standings, for example "9th place".',
      ),
      text("A stage that played games already decide shows 100% and a ✓ mark."),
    ],
  },
  {
    slug: "random-group-seeding",
    title: "Random group seeding in tournaments",
    date: "2026-09-22",
    tags: ["feature-update"],
    summary: "An admin can set a group play tournament to divide the players into groups by a random draw.",
    body: [
      text(
        "A tournament with group play has a new option: random group seeding. When it is on, the app draws the group seeding at random when the tournament starts. The strong players can then meet in the same group.",
      ),
      text(
        "By default the app seeds the groups by leaderboard rank, then signup time. This default order still breaks ties in the group scores, also when the seeding is random. The info tab shows both orders.",
      ),
      text(
        'The tournament page has a "Live draw" button for these tournaments. Before the start, the page shows a countdown. When the tournament starts, the page reveals the drawn players one at a time, group by group. When a group is complete, the page sorts its players in the default order. Everyone who has the page open sees the same reveal at the same time. If you open the page late, the show plays from the start, and a "Next" button skips one step at a time until you are at the live position. At the end, the page opens the group play tab.',
      ),
      text(
        "The leaderboard shows a banner for the live draw from 5 days before the draw. The banner shows the countdown and opens the live draw page. It stays for 1 hour after the show, so you can watch the replay.",
      ),
      text(
        'Before the start, everyone can click "Preview the show" to see a simulated draw. It puts the signed up players in a random order. The page marks it clearly as a simulation. It is not the real draw and changes nothing.',
      ),
    ],
  },
  {
    slug: "kingslayer-per-opponent",
    title: "Kingslayer for each different #1 player",
    date: "2026-09-16",
    tags: ["feature-update"],
    summary: "Kingslayer ⚔️ gives a badge for each different player you beat while they are ranked #1.",
    body: [
      text(
        "You get the Kingslayer badge each time you beat a different player who is #1 on the leaderboard. Each opponent gives the badge one time. A second win against the same #1 player does not give a new badge. Before this change, Kingslayer was one time only.",
      ),
      text(
        "The app calculates the achievement from all games. If you beat more than one different #1 player in the past, you have the additional badges now.",
      ),
    ],
  },
  {
    slug: "game-details-tournament-section",
    title: "Tournaments on the game details page",
    date: "2026-08-31",
    tags: ["feature-update"],
    summary: "The game details page shows the tournaments a game was part of, and the round it was played in.",
    body: [
      text(
        "A tournament game gets a Tournaments section on its details page. A row gives the name of the tournament, and the round or the group of the game. Examples are Group 3, Quarter Finals, Second Chance Round 2 and the Final.",
      ),
      text(
        "A click on a row opens the tournament page on the tab that holds the game, and scrolls to the game card. The menu of a played game on the tournament page goes the other way: it has a Game details option.",
      ),
      text(
        "Two tournaments that run at the same time both count a game between their players. Such a game shows one row for each tournament.",
      ),
    ],
  },
  {
    slug: "career-score-counts-table-sides",
    title: "The career score counts the table sides",
    date: "2026-08-31",
    tags: ["feature-update"],
    summary: "A game that records the side of the table gives 1 more point in the Data Volume factor.",
    body: [
      text(
        "The Data Volume factor of the Hall of Fame score gives 1 point for a game with the sets won, 1 point for a game with the set points, and 1 point for a game tracked live. A game that records the side of the table in one set or more now gives 1 point as well.",
      ),
      text(
        "The score of every player with such a game goes up, and the ranks on the Hall of Fame page move. Record the sides on the game tracker, the add game form or the edit score page to get the point.",
      ),
    ],
  },
  {
    slug: "leaderboard-changes-on-game-details",
    title: "Ranks, scores and achievements on game details",
    date: "2026-08-31",
    tags: ["feature-update"],
    summary:
      "The game details page shows the ranks and the scores that the game changed for the 2 players. It also shows the achievements the game earned.",
    body: [
      text(
        "Each player gets a table with the value before the game, the value after it, and the change. The first rows are the rank and the Elo on the overall leaderboard, and the expected score. The other rows are the rank and the score on the season leaderboard, and the Hall of Fame score. A row opens the page that shows that number.",
      ),
      text(
        "The table shows a dash where the player has no value. An unranked player has no rank, but keeps the Elo. A player with no earlier game in the season starts the season score at 0. A game in the break between 2 seasons changes no season score, and the page says so.",
      ),
      text(
        "The expected score and the Hall of Fame score need the state of every player before the game and after it. The app calculates them in a web worker. The page opens at once, and the 2 scores come a moment later.",
      ),
      text(
        "The page also lists the achievements the game earned. Each achievement records the game that earned it. A Perfect Day records the last win of the day. The list can hold an achievement of a player who did not play the game. A game that changes the leaderboard can put another player on the podium.",
      ),
    ],
  },
  {
    slug: "profile-picture-screen",
    title: "A new screen for the profile picture",
    date: "2026-08-31",
    tags: ["feature-update"],
    summary:
      "The camera shows the circle of the picture while you take the photo. You then drag the photo and zoom it, and 3 previews show the result.",
    body: [
      text(
        "The camera shows a circle on the picture. The circle is the part the app shows on a round picture, and the corners are dark. You frame the photo 1 time. Before this change you took the photo first, and you cut it after.",
      ),
      text(
        "After the photo you drag it, and you zoom it with 2 fingers or with the slider. 3 previews show the picture at the size of the leaderboard, of a game and of the player page. 1 button saves it.",
      ),
      text(
        "A button changes between the front camera and the back camera, so you can take the photo of an other player. An image from the device also works. If the browser blocks the camera, the screen says so and gives the way from the device.",
      ),
    ],
  },
  {
    slug: "new-player-in-3-steps",
    title: "New player in 3 steps",
    date: "2026-08-31",
    tags: ["feature-update"],
    summary:
      "The new player page has 3 steps: the name, the color and the photo. The color is permanent, and the page now says so before you create the player.",
    body: [
      text(
        "Step 1 takes the name of the player. Step 2 shows 8 colors, and you select 1 of them. A button gives 8 other colors. Step 3 starts after the app creates the player, and it takes the photo of the player.",
      ),
      text(
        "The color of a player is permanent. You cannot change the color after the app creates the player. Step 2 gives this warning, and it starts with no color. You must select a color before the create button works.",
      ),
      text(
        "The photo step encourages a photo for each new player. You can use the camera, or select an image from your device, or add the photo later. Before this change, the app opened the page of the new player and asked for no photo.",
      ),
    ],
  },
  {
    slug: "the-baker-achievement",
    title: "New achievement: The Baker 🧑‍🍳",
    date: "2026-08-28",
    tags: ["feature-update"],
    summary:
      "The Baker 🧑‍🍳 is a new achievement for the player who gives away 5 donut sets. The achievement for 5 donut sets won is now Sweet Tooth 🥯.",
    body: [
      text(
        "A donut set is a set that the loser of the game loses without a point. The winner of the set takes the donut, and the loser gives it. The Baker 🧑‍🍳 counts the donut sets you give away in your career. You earn the achievement 1 time at 5 sets.",
      ),
      text(
        "The Progress tab on the player page shows how many of the 5 sets you have. The Game Feats group holds the achievement, next to the achievements for the donut sets you win.",
      ),
      text(
        "The count continues after you earn the achievement. The Details view on the achievements page lists the 5 holders with the highest counts.",
      ),
      text(
        "The achievement for 5 donut sets won keeps the same rule, but it has a new name: Sweet Tooth 🥯. The previous name was Donuts to Share.",
      ),
    ],
  },
  {
    slug: "bad-side-bandit-achievement",
    title: "New achievement: Bad Side Bandit 😵",
    date: "2026-08-24",
    tags: ["feature-update"],
    summary: "Bad Side Bandit 😵 is a new achievement. Win 10 sets from the bad side of the table.",
    body: [
      text(
        "A game can record the player who has the bad side of the table in each set. A set counts when the player on the bad side wins it. The count is for your career, and you earn the achievement 1 time.",
      ),
      text(
        "A set needs the recorded side and the set points. The side names the player on the bad side, and the points name the player who wins the set. A set with 2 equal sides, or with no recorded side, does not count.",
      ),
      text(
        "The result of the game does not matter. A player who loses the game gets the credit for each set they win from the bad side.",
      ),
      text("The Progress tab on the player page shows how many of the 10 sets you have."),
    ],
  },
  {
    slug: "correct-start-time-on-tracked-games",
    title: "Correct start time on tracked games",
    date: "2026-08-23",
    tags: ["bug-fix", "technical"],
    summary:
      "The game tracker reads the system clock, so a tracked game records the correct start time. A game tracked before this fix can show a start time that is hours too early.",
    body: [
      text(
        "The game tracker and the live game admin page take the time of the start and of each point from the system clock. The start time on the game details page is now correct.",
      ),
      text(
        "The trackers used a clock that counts from the moment the page loads. That clock stops while the device sleeps, so it fell behind the system clock. A page that stayed open between 2 games lost the time the device slept. The next game then recorded a start time that was too early.",
      ),
      text(
        "The start time of a game tracked before this fix can be wrong by hours. The duration, the set times and the breaks of these games stay correct, because the app stores them as the time between 2 points.",
      ),
    ],
  },
  {
    slug: "table-sides-on-tracked-games",
    title: "Games record the side of the table",
    date: "2026-08-20",
    tags: ["feature-update", "technical"],
    summary:
      "A game records the player who has the bad side of the table in each set. The trackers record it live, and the add game form takes it with the set points.",
    body: [
      text(
        "The game tracker and the live game admin page have a selector below the serve tracker. It gives 3 options: the first player has the bad side, the 2 sides are equally good, or the second player has the bad side.",
      ),
      text(
        "The side locks with the first point of the set, the same as the first server. After each set the tracker moves the bad side to the other player, because the players usually change sides. Correct it at 0-0 when the players keep the same side.",
      ),
      text(
        "The add game form and the edit score page have the same selector below the points of each set. The first side you select fills all the sets, and the other sets alternate from it. A selection of equal sides fills every set with equal sides. Correct the sets that did not follow the pattern, or remove the sides you do not know. The sides do not need the set points — the sets won are enough. An edit that changes only the sides keeps the point log of a tracked game.",
      ),
      text(
        'The `GAME_SCORE` event stores one side per set in `gameWinnerSides`, from the side of the game winner: "G" for the good side, "B" for the bad side, "N" for 2 equal sides and null for a set nobody recorded. The list is independent of the set points.',
      ),
      text(
        "The game details page shows the side of every set, also for a game without tracking data. The statistics page shows what the bad side costs: the Games tab has a card with the share of the sets and the points that the player on the bad side wins, over all games that record the sides.",
      ),
    ],
  },
  {
    slug: "leap-frog-and-party-pooper-rules",
    title: "New rules for Leap Frog and Party Pooper",
    date: "2026-08-20",
    tags: ["feature-update"],
    summary:
      "Leap Frog now goes to a jump that equals the league record. Party Pooper now needs an opponent with 4 wins, not 5.",
    body: [
      text(
        "Leap Frog 🐸 goes to a player who jumps as many leaderboard ranks in one game as the league record. Before this change the jump had to be larger than the record. A jump that equals the record earns the achievement, and only a larger jump raises the record.",
      ),
      text(
        "Party Pooper 💩 goes to a player who hands an opponent the first loss of a day the opponent won 4 or more games. The count was 5 before. At 4 wins the next win earns the opponent a Perfect Day, so the loss takes a Perfect Day they were about to get.",
      ),
      text(
        "The app calculates the achievements from the full game history. Players get the new awards for the games they played before this change.",
      ),
    ],
  },
  {
    slug: "achievement-details-view",
    title: "Details view on the achievements page",
    date: "2026-08-20",
    tags: ["feature-update"],
    summary:
      "The achievements page gets 3 views: Recent, Details and Progress. Details shows the stats of one achievement, or of all achievements together.",
    body: [
      text(
        "The achievements page now has 3 views of the same achievement. Recent lists every time players earn it, newest first. Details shows its stats. Progress shows how close each player is to it. The filter selects the achievement, and it applies to all 3 views.",
      ),
      list(
        "How many times players earn it, and how many players hold it.",
        "Its rarity rank, such as 7th rarest of 70, by the number of players who hold it.",
        "The players who hold it most, and the players closest to earning it.",
        "The first time and the last time a player earns it.",
        "How many times players earn it each month.",
        "The typical time from a player's first game to the achievement.",
        "The highest, the lowest and the average value, for an achievement that measures one.",
        "The 5 holders with the highest counts, for an achievement that counts past its target, such as Sweet Tooth 🥯.",
        "The current record, in a card at the top, for an achievement that holds a league record. The card shows the value, the holders, and the date of the record.",
        "The record over time, for an achievement that holds a league record.",
        "Each record step shows the value, the holder, and how long the record stands.",
      ),
      text(
        "Select All Achievements in the filter to see the whole league: the rarest and the most common achievements, the achievements nobody earns, the players with the most achievements, and the achievements earned each month.",
      ),
      text(
        "Click the name of an achievement in the Recent list to open its Details view. Buttons in the Details view go to the previous, the next, or a random achievement. The view and the achievement are in the url, so you can share a link.",
      ),
    ],
  },
  {
    slug: "tournament-points-in-a-past-state",
    title: "Correct tournament points in a past state",
    date: "2026-08-19",
    tags: ["bug-fix"],
    summary:
      "The app gave tournament points for a tournament that had not started, or that no person had created yet, when it calculated a state at a time in the past.",
    body: [
      text(
        "A tournament now gives points only from the day it starts. The tournament logic uses the time of the state that the page shows. Before this change it used the current time, so a tournament with a later start date still built a bracket and gave points.",
      ),
      text(
        "A second fault gave points for a tournament that did not exist yet. Some old signup events are earlier than the create event of their tournament. The app made a tournament from the signup alone, with no name and no start date, and put every game ever played into it.",
      ),
      text(
        "The scores of today do not change. The pages that show a past state do change: the Hall of Fame score over time, and the Hall of Fame comparison on the What Changed page.",
      ),
    ],
  },
  {
    slug: "hall-of-fame-score-over-time",
    title: "Hall of Fame score over time",
    date: "2026-08-19",
    tags: ["feature-update", "technical"],
    summary:
      "The Hall of Fame player page has a new view. It shows a graph of the score of the player at up to 100 points in time.",
    body: [
      text(
        "The toggle above the score has a new option: Score over time. The graph starts on the day the player joined and ends now.",
      ),
      text(
        "A second toggle selects what the graph shows. Cumulative stacks the 9 sections as areas, with a solid color for each section. The top edge of the stack is the total score. A legend below the graph shows which color is which section. Delta stacks the same areas, with the points each section gained in each period. A section picker filters both to the total score or to 1 of the 9 sections.",
      ),
      text(
        "A scale toggle sets how the app stacks the sections. Absolute stacks the score in points. Relative stacks the share of each section, so every point in time fills the full height and the 9 shares add up to 100%.",
      ),
      list(
        "The first point is the day the player was created.",
        "The last point is now.",
        "The points are never closer than 1 day, and never more than 100 in total.",
        "Zoom buttons and a pan slider show a part of the timeline.",
      ),
      text(
        "The app projects the full state of every player at each timestamp and scores the player against it. The score depends on what all other players did, so each point needs a complete calculation. The work runs in a web worker and shows a progress bar.",
      ),
    ],
  },
  {
    slug: "game-details-set-and-situation-graphs",
    title: "2 new graphs on game details",
    date: "2026-08-18",
    tags: ["feature-update"],
    summary:
      "The game details page has 2 new graphs for a game tracked live. They show the points of both players through each set, and how the 2 players compare in 5 situations.",
    body: [
      text(
        "Points through each set gives 1 square graph per set. A line climbs by 1 for each point its player wins. The gap between the 2 lines is the lead, and a steep run is a streak. The line of the game loser is dashed.",
      ),
      text(
        "Points won by situation puts both players on 1 shape. Each axis is the percent of that situation's points the player won. The larger shape on an axis is the player who owned the situation.",
      ),
      list(
        "All points: every point of the game",
        "Own serve: the points the player served",
        "Their serve: the points the opponent served",
        "Long points: the slower half of the points",
        "Short points: the faster half of the points",
      ),
      text(
        "The graph of the time each point took is gone. It showed the pace of the game, but it told you little about the play.",
      ),
    ],
  },
  {
    slug: "skill-rating-over-time",
    title: "Skill rating over time",
    date: "2026-08-18",
    tags: ["new-feature", "technical"],
    summary:
      "A new page under Simulations shows a skill curve for each player. A win by a large margin counts for more, and the rating does not change when a player retires.",
    body: [
      text(
        "The page is at Simulations, Skill rating over time. Select any number of players to compare their curves. Select one player to also see the uncertainty of the rating. A filter adds the unranked and the retired players to the list.",
      ),
      text(
        "The method is Whole History Rating. It fits every game in the history at once, and it gives each player one rating per day they played. A rating of 1 000 is the skill of a new player. This anchor keeps the numbers comparable between 2024 and today.",
      ),
      text("The score of a game changes how much a result moves a rating:"),
      list(
        "A win by 11-2 moves a rating more than a win by 11-9.",
        "A win where you drop a set moves a rating less than a win in straight sets.",
        "The game result decides the direction. The sets and the points then refine it.",
        "Set scores are newer than the league, so a rating is more exact over the recent period. A game with no score still counts in full.",
      ),
      text(
        "The rating uses played games only. A retirement today does not change the history of any player, and the rating does not depend on who is on the leaderboard. A result from today also sharpens the estimate of a player months back, so a curve can change when new games arrive. The expected score on the player page answers a different question: your place in the field of active players. Both numbers stay.",
      ),
    ],
  },
  {
    slug: "statistics-page",
    title: "Statistics page",
    date: "2026-08-18",
    tags: ["new-feature"],
    summary:
      "A new page shows how the whole league plays. It gives shares, medians and percentages, and never a number of games.",
    body: [
      text("Open the Statistics page from the Other item in the menu. It has four tabs:"),
      list(
        "Activity shows the busy months, weeks, days of the week and times of the day.",
        "Games shows one section per level of detail: the game, the set, the point and the fully tracked game. A section gives only the statistics that its level makes possible, and the share of the games it covers.",
        "Matchups shows the rating gap between the two players, and how often the weaker player wins.",
        "League shows the rating spread, the pairs of players who have met, and the movement on the leaderboard.",
      ),
      text(
        "Each chart uses a percent axis. The chart of the days of the week gives the share of all games. The charts with many groups compare each group to the busiest group, which reads 100%.",
      ),
      text(
        "The page shows the difference between periods and matchups. It gives the pace of the whole league in games per day, week and month. It never shows how many games one player plays.",
      ),
    ],
  },
  {
    slug: "hall-of-fame-scoring-weights",
    title: "New weights in the career score",
    date: "2026-08-17",
    tags: ["feature-update"],
    summary:
      "Time at the top of the leaderboard now counts the top 5 places. Each Elo point above the start rating now gives 2 points.",
    body: [
      text(
        "The Time at the Top factor gives points for each day you spent near the top of the leaderboard. A day counts once, at the best place you held that day:",
      ),
      list(
        "A day at place 1 gives 1.5 points.",
        "A day at place 2 or 3 gives 1 point.",
        "A day at place 4 or 5 gives 0.5 points.",
      ),
      text(
        "The factor counted only the top 3 before this change. It gave 1 point for a day at place 1, and 0.5 points for a day at place 2 or 3.",
      ),
      text(
        "The All-Time High factor also changed. Each Elo point above the start rating of 1 000 now gives 2 points, not 1 point.",
      ),
      text("Both changes move the ranks on the Hall of Fame page."),
    ],
  },
  {
    slug: "point-times-and-serves-on-tracked-games",
    title: "Tracked games record point times and serves",
    date: "2026-08-16",
    tags: ["feature-update", "technical"],
    summary:
      "A game tracked live now records when each point was scored and who served each set. The game details page shows the duration and the serve statistics.",
    body: [
      text(
        "The `GAME_SCORE` event stores the start of the match as a full timestamp. Each point after it is the time since the previous point, in tenths of a second. The event also stores who served the first point of each set, which tracker recorded the game, and how many points the person undid.",
      ),
      text(
        "The game details page shows the duration of the game and the time it started. For each player it shows the percent of points won on their own serve, and the longest run of points in a row.",
      ),
      text(
        "A table gives every set: the score, who served the first point, the time the set took, and the break before it.",
      ),
      text(
        "The time between 2 points includes everything that happens between the rallies. A player can collect the ball or speak. Read the value as the pace of the game, not as the length of a rally.",
      ),
      text("Only games tracked live record the data. An edited score removes it, together with the point log."),
    ],
  },
  {
    slug: "on-the-record-achievement",
    title: "New achievement: On the Record 🔴",
    date: "2026-08-16",
    tags: ["feature-update"],
    summary: "On the Record 🔴 is a new achievement. Play 5 games that are tracked point by point.",
    body: [
      text(
        "A game is tracked when a person records each point on the track game page or the broadcasted live game. The game lists show a 🔴 mark next to the score of a tracked game.",
      ),
      text(
        "Both players of a tracked game get the credit, and the result of the game does not matter. The count is for your career, and you earn the achievement 1 time.",
      ),
      text(
        "A game added with the normal form does not count. An edited score removes the point log, so an edit also removes the game from your count.",
      ),
      text("The Progress tab on the player page shows how many of the 5 games you have."),
    ],
  },
  {
    slug: "game-details-page",
    title: "Game details page",
    date: "2026-08-13",
    tags: ["new-feature"],
    summary:
      "Each game has a page with the score, the Elo it moved, the win % prediction before and after the game, and a win % graph for games tracked live.",
    body: [
      text(
        "A game in the recent games list, on the What changed page, or in the 1v1 match history opens the new game details page. In the other game lists, a click on the score opens the page. The page shows the players, the score, the time, and the Elo each player won or lost.",
      ),
      text(
        "The page shows the win % prediction between the 2 players before and after the game, each with its confidence.",
      ),
      text(
        "A game with a point-by-point log gets a win % graph. The app replays the recorded points through the live prediction model, with the prediction data from before the game. A 🔴 mark next to a score in the game lists shows that the game has the log.",
      ),
      text(
        "2 buttons open related pages: the head-to-head page for the 2 players, and the What changed page with the period of this game preselected.",
      ),
    ],
  },
  {
    slug: "hall-of-fame-counts-all-tournaments",
    title: "Hall of fame score counts all tournaments",
    date: "2026-08-13",
    tags: ["bug-fix"],
    summary:
      "The career score skipped a tournament when the admin did not set an explicit player order. Such tournaments now count, so some scores are higher.",
    body: [
      text(
        "The tournament part of the career score only counted tournaments with an explicitly set player order. A tournament that took its players from the signup list gave 0 points to every player, also to the winner. Such tournaments now count, for tournaments in progress and for completed tournaments.",
      ),
      text(
        "The score for a tournament in progress shows the round you stand in now. It grows as you advance, and it is the score you keep if you lose your next game.",
      ),
      text(
        "The score breakdown on a hall of fame player page now also shows double elimination results. The second chance semi final counts in the Semis tier, because it gives the same 100 points. Before this change, the points were part of the total but no tier showed them.",
      ),
    ],
  },
  {
    slug: "unranked-expected-score-simulation",
    title: "Expected score for unranked and retired players",
    date: "2026-08-13",
    tags: ["feature-update"],
    summary:
      "The Overview tab of an unranked or retired player has a button that calculates the expected score and rank for that player.",
    body: [
      text(
        "An unranked or retired player has no score on the leaderboard. The Overview tab of the player page has a button that calculates the expected score for that player.",
      ),
      text(
        "The calculation uses the same model as the expected leaderboard, with every ranked player and this player. The result shows the expected score and the expected rank.",
      ),
      text(
        "A warning shows before the calculation and with the result. An unranked player has insufficient data. A retired player has only old games, so the result can be out of date.",
      ),
      text(
        "The score graph of a retired player can also show the expected score. The line has a point at the last game of the player, and its last point is the moment the player retired.",
      ),
    ],
  },
  {
    slug: "point-by-point-log-on-tracked-games",
    title: "Tracked games record every point",
    date: "2026-08-13",
    tags: ["technical"],
    summary: "A game tracked live saves the order of every point, not only the set scores.",
    body: [
      text(
        "The track game page and the broadcasted live game record each point. When you save the game, the `GAME_SCORE` event stores one string per set. Each character is one point, in scoring order. `W` is a point to the game winner. `L` is a point to the game loser.",
      ),
      text(
        "A string ends when a player wins the set. The storage cost is 1 character for each point. Validation rejects a log that does not match the set points.",
      ),
      text(
        "Only games tracked live get the log. A game added with the normal form, an edited score, or a live game that started before this change saves without it.",
      ),
    ],
  },
  {
    slug: "live-win-prediction-extended-matches",
    title: "Live win% prediction supports extended matches",
    date: "2026-08-12",
    tags: ["feature-update"],
    summary:
      "The live prediction extends to the best of 5 or 7 sets when the players continue after a decided match. It no longer locks to 100% in an extra set.",
    body: [
      text(
        "The model simulates a match to the best of 3 sets. If a set starts after a player has 2 won sets, the simulation extends to the best of 5, and then to the best of 7. Before this change, the prediction locked to 100% in an extra set.",
      ),
      text(
        "The app finds the match format from the order of the completed sets. A score of 2-1 that goes through 2-0 keeps the match at the best of 5. A score of 2-1 that goes through 1-1 ends the match.",
      ),
      text(
        "A set score that has a winner counts as a won set immediately. The prediction does not change when you confirm the set and the set score returns to 0-0.",
      ),
    ],
  },
  {
    slug: "win-percent-graph-on-tracked-game-summary",
    title: "Win % graph on the tracked game summary",
    date: "2026-08-12",
    tags: ["feature-update"],
    summary: "The summary step of a tracked game shows a graph of the winner's win % after every point.",
    body: [
      text(
        "The app records the live win prediction after every point of a tracked game. The summary step shows the winner's win % over the game as a graph under the score.",
      ),
      text("A vertical line marks the end of each set. A horizontal line marks 50%."),
    ],
  },
  {
    slug: "what-changed-page",
    title: "What changed: compare the leaderboard between two times",
    date: "2026-08-11",
    tags: ["new-feature"],
    summary:
      "A new page shows how the leaderboards, the games and the achievements changed in a period that you select.",
    body: [
      text(
        "The new What changed page shows what changed in a period that you select. Buttons select common periods: the last game, today, yesterday, or the last 7, 30 or 365 days. The Custom button shows two inputs for a start time and an end time.",
      ),
      text(
        "The Leaderboards tab compares the overall leaderboard, the season leaderboard or the Hall of Fame score at the two times. A table shows each player with the rank and the score at the start, at the end, and the change in both. A toggle sorts the table by the rank at the start, the rank at the end, or the change in score. A player who joins or leaves a leaderboard in the period also gets a score change. The season score and the Hall of Fame score start at 0, and the overall leaderboard uses the elo of the player.",
      ),
      text(
        "On the overall leaderboard, a second toggle changes the data source between the actual leaderboard and the expected leaderboard at each of the two times.",
      ),
      text(
        "On the Hall of Fame score, a Breakdown toggle changes the rows of the table. All shows one row per player. Player shows one row per category of the score, for the player that you select. The All players option sums each category over all players. The rank then shows which category gives the most points. A click on a player in the All table shows the Player breakdown for that player.",
      ),
      text(
        "The Games tab and the Achievements tab list the games played and the achievements earned in the period. An achievement opens the Achievements tab of the player page, at that achievement. The season leaderboard needs a period within 1 season.",
      ),
      text("The page is in the Other menu."),
    ],
  },
  {
    slug: "error-messages-on-failed-saves",
    title: "Error messages when a save fails",
    date: "2026-08-11",
    tags: ["new-feature"],
    summary: "The app now shows an error message when it cannot save a game or another change.",
    body: [
      text(
        "The app now shows an error message when it cannot save a change to the server. Before, a failed save was silent, and the change could look saved when it was not.",
      ),
      text(
        "The message appears for games, tournament signups, skipped games, new players and profile photos. If you see the message, check your connection and try again.",
      ),
    ],
  },
  {
    slug: "achievement-progress-sections-and-search",
    title: "Sections and search on the achievement Progress tab",
    date: "2026-08-10",
    tags: ["feature-update"],
    summary: "The Progress tab on the player page groups the achievements into 8 sections and gets a search field.",
    body: [
      text(
        "The Progress tab on the player page now groups the achievements into 8 sections: Getting Started, Win Streaks, Resilience, Rank & Score, Game Feats, Social, Loyalty & Activity and Competition.",
      ),
      text(
        "The name of the section stays at the top of the screen while you scroll through its achievements. Each section shows how many of its achievements you have earned.",
      ),
      text(
        "A search field is at the top of the tab. The search matches the name and the description of an achievement.",
      ),
    ],
  },
  {
    slug: "2-new-season-achievements",
    title: "2 new achievements: So Close and Full Coverage",
    date: "2026-08-09",
    tags: ["feature-update"],
    summary: "So Close 😫 and Full Coverage 🗺️ are new season achievements. The app awards both when a season ends.",
    body: [
      list(
        "So Close 😫 - finish a season with a score within 10% of the winner's score. Every player within 10% earns it, at any rank.",
        "Full Coverage 🗺️ - play every other player who played in the season. The season must have 5 or more players.",
      ),
      text(
        "The Progress tab on the player page shows the Full Coverage players you have not played in the current season.",
      ),
    ],
  },
  {
    slug: "5-new-achievements",
    title: "5 new achievements",
    date: "2026-08-09",
    tags: ["feature-update"],
    summary:
      "Everybody's Opponent 🧩, Deuce Demon 🔱, Giant Hunting 🏹, Party Pooper 💩 and Yin Yang ☯️ are new achievements.",
    body: [
      list(
        "Everybody's Opponent 🧩 - play every currently ranked player at least once. Wins and losses both count.",
        "Deuce Demon 🔱 - win 10 deuce sets in total. A deuce set is won 12-10 or higher.",
        "Giant Hunting 🏹 - win 3 games against higher-ranked players in 1 day. Wins against the same player count. You can earn it again on a later day.",
        "Party Pooper 💩 - give a player their first loss on a day they had won 5 or more games. This removes their Perfect Day.",
        "Yin Yang ☯️ - a league record. Play the longest run of games where each result is different from the one before: win, loss, win, loss.",
      ),
      text(
        "Yin Yang works like the other league records. The first run of 5 alternating results sets the record. After that, only a longer run takes the record. The holder's award grows while their run continues.",
      ),
      text(
        "The Progress tab on the player page shows your progress for each achievement. For Everybody's Opponent it lists the ranked players you still need to play.",
      ),
    ],
  },
  {
    slug: "reunion-achievement",
    title: "New achievement: Reunion 🫂",
    date: "2026-08-07",
    tags: ["feature-update"],
    summary:
      "Reunion 🫂 is a new achievement. Play a game against an opponent when your previous game against each other was 1 year or more ago.",
    body: [
      text(
        "The app measures the gap for each pair of players. Games against other opponents do not reset the gap. Both players in the reunion game earn the achievement. The result of the game does not matter.",
      ),
      text(
        "You can earn the achievement many times. A new gap of 1 year or more with the same opponent earns it again. Each other opponent has an independent gap.",
      ),
      text(
        "The Progress tab on the player page lists your 5 longest open gaps against active players, with the number of days for each. Play one of those opponents to earn the achievement when the gap is 1 year or more.",
      ),
    ],
  },
  {
    slug: "sweet-revenge-achievement",
    title: "New achievement: Sweet Revenge 😈",
    date: "2026-08-06",
    tags: ["feature-update"],
    summary:
      "Sweet Revenge 😈 is a new achievement. Win a tournament match against a player who beat you in an earlier tournament match.",
    body: [
      text(
        "The loss and the revenge can be in the same tournament or in different tournaments. Group play matches and bracket matches both count. A skipped match does not count as a loss to avenge or as a revenge win.",
      ),
      text(
        "You earn the achievement 1 time for each loss you avenge. When the same opponent beats you again in a tournament, you can avenge the new loss. The award shows how many days the revenge took.",
      ),
      text(
        "The Progress tab on the player page lists the opponents you can avenge. A win against any of them in a tournament match earns the achievement.",
      ),
    ],
  },
  {
    slug: "performance-testing-page",
    title: "Performance testing page",
    date: "2026-08-06",
    tags: ["new-feature", "technical"],
    summary:
      "A new page under Other measures how long the app takes to calculate each feature, for example achievements or the leaderboard.",
    body: [
      text(
        "The app calculates all state from the event history in the browser. The new page measures the time for each of these calculations.",
      ),
      text(
        "Each test creates a fresh instance from the current events, so no cache changes the result. The timer measures only the feature calculation. You can run one test or all tests.",
      ),
      text(
        "The page covers event projection, the leaderboard, achievements, seasons, tournaments, predictions, the Hall of Fame and more. The audience is mostly engineers who want to find slow calculations.",
      ),
      text(
        "A button copies the results as JSON, together with data metrics: event, game, player, tournament and season counts, and the age of the game history. This makes it possible to compare how the times scale with the data across clients.",
      ),
    ],
  },
  {
    slug: "auto-refresh-on-new-deployments",
    title: "Automatic refresh on new deployments",
    date: "2026-08-06",
    tags: ["new-feature", "technical"],
    summary:
      "The app detects a new deployment and shows a popup. You can refresh now or wait. Without an answer, the page refreshes after 1 minute.",
    body: [
      text(
        "The app checks for a new deployment every 5 minutes, and when you return to the tab. When it finds one, a popup shows 2 choices: Refresh now, or Later. If you do not answer in 1 minute, the page refreshes automatically.",
      ),
      text(
        "The Later choice protects your work. Use it when you track a game or fill in a form. The popup returns after 30 minutes.",
      ),
      text(
        "Detection compares the file name of the deployed script bundle with the running one, so it needs no server support.",
      ),
    ],
  },
  {
    slug: "achievement-progress-best-values",
    title: "Best values on achievement progress",
    date: "2026-08-05",
    tags: ["feature-update"],
    summary:
      "The Progress tab on the player page shows a Best value for achievements with progress that resets. The value is your closest attempt.",
    body: [
      text(
        "Many achievements measure progress that resets. A loss ends a win streak, and a new day resets Perfect Day. The progress bar then shows 0 again. The new Best value keeps your closest attempt, next to the current progress.",
      ),
      list(
        "Counts: Unstoppable 🔥, Punching Bag 🥊, Never Give Up 🫠, Domination Streak 🎯, Humiliation Streak 👹, Hat Trick 🎩, Perfect Day ☀️, Perfect Week 🗓️, Best Friends 💙 and Group Play Star ⭐ show your best count.",
        "Best Friends, Domination Streak and Humiliation Streak also name the opponent. Group Play Star shows the size of the group play, for example 3 of 4.",
        "Ranks: On the Podium 🥉 and Touched the Throne 👑 show the best rank you have held. Kingslayer ⚔️ shows the best rank of a player you have beaten, and names the player. Season's Champion 🍁 shows your best rank in a finished season.",
        "Days: Regular 📅, Dedicated 🌟 and Veteran 🎖️ show your longest activity streak. Welcome Back 👋, Long Time No See 🙈 and A Cinderella Story 👸 show your longest absence.",
        "Score: Climber 🧗 shows the largest climb you have made above your low point, with the start and end Score.",
      ),
      text(
        "The streak records and the Hero records showed a personal best before. They now use the same Best display.",
      ),
      text("Group Stage Star has the new name Group Play Star ⭐. It matches the group play name in tournaments."),
    ],
  },
  {
    slug: "shootout-season-opener-and-record-david-goliath",
    title: "3 new achievements, and David & Goliath become league records",
    date: "2026-08-04",
    tags: ["feature-update"],
    summary:
      "Shootout 💥, Season Opener 🌱 and Milestone Game 🏁 are new. David 🪨 and Goliath 🗿 are now league records. Perfect Week 🗓️ accepts any 5 consecutive days.",
    body: [
      list(
        "Shootout 💥 - the league record for the most points in one game. Only the 3 legal sets with the most points count, so a best-of-5 game competes on equal terms with a best-of-3. A game with 60 points or more sets the first record. A game with an illegal set score does not compete at all. A score of 15-12 is illegal, because above 11 a player must win a set by exactly 2 points. Bonus points from house rules therefore cannot increase a total.",
        "Season Opener 🌱 - both players of the first game of a season earn this. It returns every quarter. All players see the same progress view, which counts down to the start of the next season. The view stays at 100% from the start of a season until the first game of it.",
        "Milestone Game 🏁 - both players of every 500th game in the league earn this. Deleted games do not count. All players see the same progress view, and it restarts at each milestone.",
      ),
      text(
        "David 🪨 and Goliath 🗿 are now league records instead of fixed thresholds. The first Score swing of 20 or more set the record. After that you must beat it: a larger gain in one game takes David, and a larger loss takes Goliath. Score is zero-sum, so one upset moves both records together. The app calculates achievements from history, so some earlier David and Goliath awards are gone. Only the record upsets remain, and the progress view shows the record and its holder.",
      ),
      text(
        "Perfect Week 🗓️ accepts a win on any 5 consecutive days in the same week. Monday to Friday, Tuesday to Saturday and Wednesday to Sunday all count. A run that continues into the next week does not count. A loss does not stop a run, because only the wins count.",
      ),
    ],
  },
  {
    slug: "hero-of-the-day-achievement",
    title: "3 new achievements: Hero of the Day, Week and Month",
    date: "2026-08-03",
    tags: ["feature-update"],
    summary:
      "Three league records for the most games in a period: one day, one week and one calendar month. The first period with 3 games sets each record.",
    body: [
      list(
        "Hero of the Day 🦸 - the most games in one calendar day.",
        "Hero of the Week 🦸‍♂️ - the most games in one week, Monday to Sunday.",
        "Hero of the Month 🦸‍♀️ - the most games in one calendar month.",
      ),
      text(
        "All three are league records, the same as Marathon Set and the streak records. A player holds them. The first player with 3 games in a period sets the record for that period. After that you must play more games than the record to take it. Wins and losses both count.",
      ),
      text(
        "You earn the award at the game that takes the record. If you play more games while you hold the record, the award shows the new game count. It does not become a second award. The three records are independent, so one busy day also adds to your week and your month.",
      ),
      text(
        "The progress view shows your current day, week and month against the records. It also shows your highest count and the holder of each record.",
      ),
    ],
  },
  {
    slug: "retirement-achievements",
    title: "2 new achievements for retiring and coming back",
    date: "2026-08-03",
    tags: ["feature-update"],
    summary: "Retired 🪦 is for a player who leaves the league. Back From The Dead 🧟 is for a player who returns.",
    body: [
      list(
        "Retired 🪦 - you earn this when you retire from the league. You earn it for each retirement.",
        "Back From The Dead 🧟 - you earn this when you return after a retirement. The card shows the length of your absence.",
      ),
      text("The 2-year comeback achievement had the Back From The Dead name before. It is now A Cinderella Story 👸."),
      text(
        "The Everyone's Progress view on the achievements page now includes retired players. Each one has a Retired badge.",
      ),
    ],
  },
  {
    slug: "win-chance-predictions-for-unranked-and-retired-players",
    title: "Win chance predictions for unranked and retired players on Compare 1v1",
    date: "2026-07-31",
    tags: ["feature-update"],
    summary:
      "Compare 1v1 predicts a game between retired players. For an unranked player it shows the prediction after you accept a warning.",
    body: [
      text(
        "A retired player now gets a prediction. Their game history is all the model needs, and retirement does not change that history.",
      ),
      text(
        "If one player or both players are unranked, the prediction card offers to show the prediction. Accept the warning and you get the same numbers as any other pair. A banner above the numbers shows that the data is thin. The predictions tab on a player page works the same way.",
      ),
      text(
        "A player with no games gets no prediction, and the card says so. A pair with no chain of games between them also gets no prediction. Before this change the card showed 0% at 0% confidence for such a pair.",
      ),
    ],
  },
  {
    slug: "longest-win-and-lose-streak-achievements",
    title: "2 new achievements: Longest Win Streak and Longest Lose Streak",
    date: "2026-07-30",
    tags: ["feature-update"],
    summary:
      "Two league records: one for consecutive wins and one for consecutive losses. The holder keeps the award, and the award grows with the streak.",
    body: [
      text(
        "Longest Win Streak goes to the player with the most wins in sequence. Longest Lose Streak goes to the player with the most losses in sequence. You take a record when you beat the streak that stands. The award shows the length of your streak.",
      ),
      text(
        "If you extend a streak that already holds the record, that award grows. You do not get a second award. A win of your 11th game in sequence gives you one award worth 11.",
      ),
      text(
        "You can earn each record more than once. A new streak that beats the record earns its own award, so 10 wins, a loss, then 11 wins gives you 2 awards. If another player passes you while your streak continues, you earn a second award when you pass them again. The first award keeps the value it had.",
      ),
      text(
        "The first record in each direction needs 3 games in sequence. A tie does not count, so you must beat the record. The Progress tab shows your current streak, your longest streak and the record holder. The progress bar tracks your current streak only.",
      ),
    ],
  },
  {
    slug: "tournament-predictions-stream-running-tallies",
    title: "Tournament predictions update while they run",
    date: "2026-07-30",
    tags: ["feature-update"],
    summary: "A prediction draws a result every 2,000 simulations, so the graph fills in while it runs.",
    body: [
      text(
        "The prediction graph and the table below it now update while a time point runs. The numbers are the total from the simulations that are complete, and they become stable as the count increases. The table shows the progress, for example 40,000 of 50,000 simulations.",
      ),
      text(
        "The progress bar also moves inside a time point. Every setting streams the results, but a fast setting completes before there is much to see.",
      ),
      text(
        "Before this change, a time point showed nothing until all of its simulations were complete. The estimates are useful much earlier.",
      ),
    ],
  },
  {
    slug: "tournament-statistics-timeline",
    title: "A Statistics tab on tournaments",
    date: "2026-07-30",
    tags: ["feature-update"],
    summary:
      "Two widgets next to the bracket and info tabs: a timeline of the parts of the tournament, and the player pairs the tournament brought together.",
    body: [
      text(
        "The Statistics tab is next to the bracket and info tabs. It holds one widget for each statistic. The timeline draws one bar for each part of the tournament, across the days since the start.",
      ),
      list(
        "Group play, with one bar for each group",
        "The bracket, with one bar for each round",
        "For double elimination: the first chance bracket, the second chance bracket and the final as separate sections",
      ),
      text(
        "The clock for a round starts when the round becomes possible to play, and stops at its last game. A round becomes possible when the round before it is complete. For a second chance bracket round, the first chance bracket round that sends players to it must also be complete. The wait for players is therefore part of the time. Group play is the exception, because its groups run together from the start of the tournament.",
      ),
      text(
        "New connections is the second widget. It shows the players and pairs that the tournament brought together, measured against the club at the start of the tournament. One baseline keeps the numbers stable, so a pair that meets in group play and again in the bracket is one first meeting. Skipped games, byes and walkovers do not count.",
      ),
      list(
        "First-ever meetings - pairs who had never played each other",
        "Reunions - pairs who had not met for 6 months or more, and the length of the interval",
        "First game ever - players who had never played in the club",
        "Back after a break - players who return after 6 months or more, with the longest absence first",
        "First tournament - every player for whom this was a first tournament",
      ),
    ],
  },
  {
    slug: "player-pairings-widget",
    title: "Player pairings on the player page",
    date: "2026-07-28",
    tags: ["new-feature"],
    summary:
      "A widget in the Statistics tab. It groups the other players by the number of players that connect them to you.",
    body: [
      text(
        "The first column shows the players you have played, with the highest number of games first. The next column shows the players you have not played but who share an opponent with you. Then come the players 2 steps away, and so on. The last column shows the players with no chain of games to you.",
      ),
      text(
        "Point at a player in a middle column and the widget draws the chain back to a player you have played. The arrows point to you, and the other players fade. If several chains have the same length, the widget uses the chain with the most games on its last step. The same count sorts each column.",
      ),
      text(
        "A cog at the top right of the widget opens 2 settings. Each one recalculates the chains. Games per link is the more useful setting, because it removes the single games that make almost every player look 2 steps away.",
      ),
      list(
        "Include retired players - off by default. If it is off, only a game between 2 active players is a link. A retired player is then not a link between other players.",
        "Games per link - from 1 to 10. At 1, one game connects 2 players. At a higher value, only a pair who play each other that often count. A high value can move a player to the no-connection column.",
      ),
    ],
  },
  {
    slug: "earliest-and-latest-game-achievements",
    title: "2 new achievements: Earliest and Latest Game",
    date: "2026-07-27",
    tags: ["feature-update"],
    summary: "Records for the earliest game and the latest game in the league. They move when a player beats them.",
    body: [
      text(
        "These are league records, not personal records. Play at 06:12 and you take the Earliest Game record from its holder. Play late enough and you take the Latest Game record.",
      ),
    ],
  },
  {
    slug: "double-elimination-tournaments",
    title: "Double elimination tournaments",
    date: "2026-07-24",
    tags: ["feature-update"],
    summary: "A player who loses one game moves to the second chance bracket and continues to play.",
    body: [
      text(
        "You can now run a tournament as double elimination. Each player who loses in the first chance bracket moves to the second chance bracket and continues to play. The winner of the second chance bracket plays the first chance champion in the final.",
      ),
      text(
        "Double elimination is an option on the tournament form, next to single elimination. The bracket view, the pending games list and the signup all support it.",
      ),
      text("The top of each bracket tab shows a card for the final. Click the card to open the final tab."),
    ],
  },
  {
    slug: "4-new-achievements",
    title: "4 new achievements",
    date: "2026-07-11",
    tags: ["feature-update"],
    summary: "Full House, Humbled, Perfect Day and Perfect Week.",
    body: [
      list(
        "Perfect Day and Perfect Week - play a minimum number of games in the period and win all of them.",
        "Full House - beat a large part of the league.",
        "Humbled - the opposite of Full House, for a day with no wins.",
      ),
      text("These achievements measure a run of games instead of a single result."),
    ],
  },
  {
    slug: "live-win-predictions",
    title: "Live win% predictions on tracked games",
    date: "2026-06-28",
    tags: ["new-feature"],
    summary: "A tracked game and a live game now show the win probability of each player while you play.",
    body: [
      text(
        "The live game pages and the TV overlay show a win percentage for each player. The percentage updates when the score changes. It comes from the same model as the 1v1 comparison.",
      ),
      text(
        "A live game is best of 3 by default. The admin can set it to best of 5 or 7, and the win percentage then uses that number of sets.",
      ),
      text(
        "The win percentage counts each point one time. Before, it also counted a won set as more evidence, so 1 won set moved the percentage close to 100%.",
      ),
    ],
  },
  {
    slug: "serve-tracker",
    title: "Serve tracker",
    date: "2026-06-25",
    tags: ["new-feature"],
    summary: "The app calculates the player who must serve and shows it next to the score.",
    body: [
      text(
        "The player who must serve appears in the game tracker, the live game pages, the TV overlay and the live game card on the leaderboard.",
      ),
      text(
        "The serve changes after every 2 points. The house rule keeps 2 serves each for the whole set, also at 10-10. The app calculates the server from the score.",
      ),
    ],
  },
  {
    slug: "major-performance-improvements-to-predictions",
    title: "Major performance improvements to predictions",
    date: "2026-06-24",
    tags: ["technical"],
    summary:
      "The prediction engine now uses pre-computed lookups and memoisation. Its slowest part runs on a background thread.",
    body: [
      text("Predictions are much faster, and a page with predictions no longer freezes. Four changes did this:"),
      list(
        "The app accumulates the statistics for every pair of players one time. A lookup of the record between 2 players is now a direct map lookup.",
        "The app builds a map of who has played whom on demand and reuses it. A prediction that must route through a shared opponent uses this map to find the overlap.",
        "The app memoises the one-layer and two-layer results. It stores each result under both player orders, so A against B and B against A share one entry.",
        "The conversion from point odds to set odds to game odds reads from pre-computed probability tables.",
      ),
      text(
        "The prediction history timeline was the slowest remaining part. It moved into a web worker with the tournament and Elo simulations, so a graph now fills in while you scroll.",
      ),
      text(
        "Before this change, the engine walked every game in the league to answer one question about 2 players. It did this again on every request. The engine has an explicit cache clear, because one new game changes every prediction for those 2 players.",
      ),
    ],
  },
  {
    slug: "stealth-theme",
    title: "New theme: Stealth",
    date: "2026-06-24",
    tags: ["feature-update"],
    summary: "Black backgrounds and greyscale text. Press the S key twice to switch it on and off.",
    body: [
      text("Stealth has no colour."),
      text(
        "A seasonal theme depends on the date, and an organisation theme depends on your workplace. Stealth depends on neither. Select it in settings as a theme override and it stays until you change it.",
      ),
      text(
        "Stealth also has a shortcut. Press the S key twice, quickly, to switch it on. Press the S key twice again to go back to your usual theme. The shortcut does nothing while you type in a field, and it ignores a press with Ctrl, Cmd or Alt.",
      ),
    ],
  },
  {
    slug: "deno-kv-to-sql",
    title: "Deno KV → SQL",
    date: "2026-06-20",
    tags: ["technical"],
    summary: "The event store now runs on SQL. This also changed the database host and the server deployment.",
    body: [
      text("The events are in SQL, behind a database interface with 2 implementations:"),
      list(
        "SQLite for local development, so the server runs with no external service.",
        "A hosted Postgres in production, on a new database provider.",
      ),
      text("The schema is one file. It replaced the inline migrations that ran at server startup."),
      text(
        "The store before this was Deno KV. To read the full event log you had to page through a key-value list. One value had a limit of 64 KiB. You could not make a specific query, and SQL can answer one.",
      ),
    ],
  },
  {
    slug: "hall-of-fame-scoring-update",
    title: "Update to hall of fame scoring",
    date: "2026-06-19",
    tags: ["feature-update"],
    summary:
      "The career score now uses peak Elo, podium time and a split between games won and lost. There is also a leaderboard of every player.",
    body: [
      text("The career score now uses 3 more values:"),
      list(
        "The highest Elo of your career, not your final rating. A bad final year no longer removes a good year.",
        "The time you spent at the top of the leaderboard, not the number of times you got there.",
        "Experience as games won and games lost, so a game counts even after a loss.",
      ),
      text(
        "Peak Elo is now also correct for a player who never became ranked. Such a player has no leaderboard entry to read a peak from, and scored zero before this change.",
      ),
      text("There is also a new page. It ranks every player who has played, active and retired, in one list."),
    ],
  },
  {
    slug: "optio-pong",
    title: "Optio Pong",
    date: "2026-06-10",
    tags: ["new-feature"],
    summary: "A pong game on the simulations page.",
    body: [
      text(
        "The game is self-contained. It has no connection to the event store or the leaderboard, and it does not change your Elo.",
      ),
    ],
  },
  {
    slug: "9-new-achievements",
    title: "9 new achievements",
    date: "2026-05-17",
    tags: ["feature-update"],
    summary:
      "David, Goliath, Marathon Set, Streak Ender, Group Play Star, and 5 achievements from Elo and leaderboard rank.",
    body: [
      text(
        "Some achievements are for a result against the odds. David is for a win that gains a large amount of Score, which happens when you beat a much higher-rated player. Goliath is for the loss in the same game. Streak Ender is for the end of a run of wins by another player.",
      ),
      text(
        "Marathon Set is a league record instead of a personal one. It belongs to the player with the longest deuce set, and it moves when a player plays a longer one.",
      ),
      text(
        "An achievement card now also shows context. A card can show the opponent you beat and the score, not only the date.",
      ),
    ],
  },
  {
    slug: "elo-scores-are-now-static-over-time",
    title: "Elo scores are now static over time",
    date: "2026-05-14",
    tags: ["feature-update"],
    summary: "Your rating and your history change only when you play.",
    body: [
      text(
        "A retired player stays in the Elo calculation. The standings do not show them, but their games stay part of history. Your score and your graph therefore change only when you play. Before this change, the app removed the games of a deactivated player from the replay. It then recalculated every player they had played, so a rating from March could change in May.",
      ),
      text("Two reasons make this important:"),
      list(
        "Ownership. Your score and your history are yours. They are worth less if they change when you do not play.",
        "Other features can depend on a score. An achievement from your Elo or your rank, and a career score from peak rating and podium time, need numbers that are stable.",
      ),
      text(
        "There is a real cost. Elo is zero-sum, so the points of a retired player stay out of play. The app does not distribute them to the other players. This is rare, and stable achievements and a career score players can trust are worth more.",
      ),
    ],
  },
  {
    slug: "live-game-pages-and-tv-overlay",
    title: "Live game pages and TV overlay",
    date: "2026-04-23",
    tags: ["new-feature"],
    summary:
      "A public page and an admin page for a game in progress, and an overlay without app chrome for a screen next to the table.",
    body: [
      text(
        "One page is for the person who records the score. The other page is for everyone who watches. The state is on the server, and the server pushes it to viewers over the WebSocket connection. Each viewer also polls every few seconds, so the score follows the game if the connection stops.",
      ),
      text(
        "The overlay is a separate route with no menu, header or padding, so you can capture it and show it on a TV. It has a zoom option for different screen sizes. The poll continues while the tab is in the background, which a capture on a TV is.",
      ),
    ],
  },
  {
    slug: "hall-of-fame",
    title: "Hall of Fame",
    date: "2026-03-07",
    tags: ["new-feature"],
    summary: "A page for the players who left, so the leaderboard shows the players who still play.",
    body: [
      text(
        "A retired player gets a page of their own, with a rank from a career score. The score uses their results from the time they were active.",
      ),
      text(
        "A player who left had 2 options before this change. They could stay on the leaderboard and move slowly down, or the admin could deactivate them and they disappeared. The Hall of Fame is a third option.",
      ),
    ],
  },
  {
    slug: "create-tournaments-in-the-app",
    title: "Admins can create tournaments without a deploy",
    date: "2026-02-22",
    tags: ["feature-update"],
    summary: "An admin creates and edits a tournament in the app.",
    body: [
      text(
        "There is a form. Create a tournament, edit it, set the start date and change the players. The Finals and Group Play tabs stay hidden until the tournament starts.",
      ),
      text(
        "Every tournament was a code change and a deploy before this. That works only while the person who wants a tournament is also the person who writes the app.",
      ),
    ],
  },
  {
    slug: "recent-games-page",
    title: "Recent games page",
    date: "2026-02-20",
    tags: ["new-feature"],
    summary: "A page for recent results, with the scores and a toggle between overall and season points.",
    body: [
      text("The recent results have a page of their own. It shows:"),
      list(
        "The scores, not only the winner and the loser.",
        "A toggle between overall points and season points. One game is worth a different value in each.",
        "Profile pictures and column headers.",
      ),
      text("The recent results were a small widget on the leaderboard before this change."),
    ],
  },
  {
    slug: "seasons",
    title: "Seasons",
    date: "2026-01-22",
    tags: ["new-feature"],
    summary: "A leaderboard that resets, so a new player can also win something.",
    body: [
      text(
        "A season runs on a schedule. Each season has its own leaderboard, podium, graph and player pages, and there is an achievement for a season win. If 2 players have equal points, the player with more games wins.",
      ),
      text("When a season ends, the dashboard shows the winner for 1 week."),
      text(
        "An all-time rating becomes stable at the top. A player who joined last month cannot pass a player with 600 games. A season is short enough to enter and to win.",
      ),
      text(
        "Seasons were visible only to logged-in players for 2 months. There is a FAQ page for the difficult cases. Examples are a game on a season boundary, and the effect of a season on an achievement.",
      ),
    ],
  },
  {
    slug: "events-cached-in-your-browser",
    title: "Events cached in your browser",
    date: "2025-11-25",
    tags: ["technical"],
    summary: "The app stores the event log in your browser and fetches only the events after your last visit.",
    body: [
      text(
        "Your browser keeps the event log. At startup the app reads its cache, finds the newest event it has, and asks the server only for the events after it. With a warm cache, a page load fetches almost nothing and starts almost immediately.",
      ),
      text(
        "A thick client must download the full event log to project it. That was acceptable at a few hundred events, and not at tens of thousands.",
      ),
      text("Settings has a button to clear the cache."),
    ],
  },
  {
    slug: "tournament-win-predictions",
    title: "Tournament win predictions",
    date: "2025-11-15",
    tags: ["feature-update"],
    summary: "A tournament shows the chance of each player to win it, from thousands of simulations of the bracket.",
    body: [
      text(
        "The app plays the bracket thousands of times and counts the winner of each simulation. It uses the games that are complete and the games that were skipped. It runs in a web worker, so the page stays responsive.",
      ),
      text(
        "A skip is now part of the event log, because a replay of a bracket must know when a game was skipped. This also made it possible to undo a skip.",
      ),
      text(
        "The tournament page became tabs at the same time. A bracket, a group table, a signup list and a prediction chart do not fit on one phone screen.",
      ),
    ],
  },
  {
    slug: "achievements",
    title: "Achievements",
    date: "2025-11-08",
    tags: ["new-feature"],
    summary: "More than 20 achievements with progress tracking, on the player pages and on a page of their own.",
    body: [
      text(
        "An achievement is a rule, and the app evaluates it against your history. For an achievement you have not earned, the app shows your progress.",
      ),
      text("The first group included:"),
      list(
        "Nice Game, Close Calls and Edge Lord",
        "Consistency Is Key and Variety Player",
        "Best Friends, Welcome Committee and Community Builder",
        "A set of tournament achievements",
      ),
      text(
        "The definition of an active player was the most difficult part. A rule such as 'win 5 games in sequence and lose no set' is easy to get wrong. There are now more than 30 test files for these rules.",
      ),
    ],
  },
  {
    slug: "track-a-game-point-by-point",
    title: "Track a game point by point",
    date: "2025-10-21",
    tags: ["new-feature"],
    summary: "Put a phone on the table, tap each point, then save the game.",
    body: [
      text(
        "The tracker records a game while you play it, then sends the result to the add-game flow. You do not have to remember the score.",
      ),
      text("To add a game you now select one of 2 options: a game that is complete, or a live game to track."),
    ],
  },
  {
    slug: "player-network-graph",
    title: "Player network graph",
    date: "2025-08-28",
    tags: ["new-feature"],
    summary: "A graph of who plays whom. A thicker connection shows more games between 2 players.",
    body: [
      text(
        "The players are the nodes and the games are the connections. The graph shows the shape of the league: who plays whom, who plays everyone, and which players have never played each other.",
      ),
      text(
        "The last one is the most important. If 2 groups of players never play each other, you cannot rank them against each other, and that weakens any rating system. The graph is on the simulations page and shows the active players.",
      ),
    ],
  },
  {
    slug: "opponent-score-distribution",
    title: "Opponent score distribution graph",
    date: "2025-08-14",
    tags: ["new-feature"],
    summary: "The number of points your opponents score against you, not only the result of the game.",
    body: [
      text(
        "The graph shows the spread of the scores your opponents make against you. You can see if you win by a large margin or a small margin. A bar spans only the real minimum and maximum, because a bar from zero would show scores you have never conceded.",
      ),
      text("A win/loss record cannot show this. Five wins at 11-9 are very different from five wins at 11-2."),
    ],
  },
  {
    slug: "expected-leaderboard",
    title: "Expected leaderboard",
    date: "2025-06-17",
    tags: ["new-feature"],
    summary: "The standings if every player played every other player the same number of times.",
    body: [
      text(
        "The app calculates the expected score of each player from the prediction model for each pair of players, then ranks the results. The schedule has no effect on this leaderboard.",
      ),
      text(
        "The real standings are part a rank of skill and part a rank of the players you played. If you beat the same 3 players 40 times, your rating says little. This page is not the real leaderboard and does not replace it.",
      ),
    ],
  },
  {
    slug: "simulations-moved-to-a-web-worker",
    title: "Simulations moved to a web worker",
    date: "2025-06-04",
    tags: ["technical"],
    summary: "The first web worker in the app. A heavy simulation runs on a background thread.",
    body: [
      text(
        "A simulation runs on a background thread. The page stays responsive, and the progress bar moves, because the worker sends its progress back.",
      ),
      text(
        "On the main thread, tens of thousands of simulated games stopped the page. There was no scroll and no response to a button, and the browser reported an unresponsive tab. A spinner could not help, because the thread that must animate it did the work.",
      ),
      text(
        "The main benefit came the next day. With a free main thread, the iteration count went up, and work that was small to protect the page could become as expensive as necessary.",
      ),
      text(
        "This is now the pattern for all heavy work. The Elo simulation, the expected leaderboard, the tournament win predictions and the prediction history all run in workers.",
      ),
    ],
  },
  {
    slug: "player-page-rebuilt",
    title: "Player page rebuilt with tabs",
    date: "2025-06-03",
    tags: ["feature-update"],
    summary: "Elo history, games, statistics and achievements are now tabs instead of one long page.",
    body: [
      text(
        "The player page has tabs, and the overview starts with the graphs. The Elo timeline has a range slider, so you can zoom to one month instead of the full history.",
      ),
      text("The page also uses less padding on a phone, because each pixel costs a row of data."),
      text("The new page was built next to the old one. The old page continued to work until the new one was ready."),
    ],
  },
  {
    slug: "game-scores",
    title: "Game scores",
    date: "2025-05-30",
    tags: ["new-feature"],
    summary: "A game records 11-9, 11-7, 9-11 instead of only the winner. You can correct a score later.",
    body: [
      text(
        "A game carries its scores. The set points are optional, so a game of one set records correctly. You can edit a score after you save the game.",
      ),
      text("Most of the work was the input: 4 or 6 numbers on a phone, next to the table."),
      text(
        "The scores made much later work possible. Examples are the opponent score graph, the close-call achievements, Marathon Set, the serve tracker, and predictions from points and sets. The first model was 2 players and a winner, which is all Elo needs.",
      ),
    ],
  },
  {
    slug: "k-factor-decay-reverted",
    title: "K-factor decay tried and reverted",
    date: "2025-04-10",
    tags: ["removed-feature", "technical"],
    summary: "A game moves your rating by the same amount, at any number of games played.",
    body: [
      text(
        "K controls how much one game moves your rating. K is a constant again. It is the same for a player with 20 games and a player with 500 games.",
      ),
      text(
        "K decayed for 2 months. After 200 games it fell from 32 towards a floor of 10. Chess federations use a low K for an established player, so that one bad result does not remove a year of work.",
      ),
      text(
        "An office league is not a chess federation. A decayed K makes the top of the table static, because the players with the most games are the most difficult to move. A new and better player must then play many games with almost no effect. The leaderboard became more stable and less correct.",
      ),
      text("The parameters stay in the function signature, and the function ignores them."),
    ],
  },
  {
    slug: "easter-theme",
    title: "New theme: Easter",
    date: "2025-03-30",
    tags: ["feature-update"],
    summary: "Spring colours and an Easter logo.",
    body: [
      text("This is the second seasonal theme. It has Easter colours and a themed logo."),
      text("The app switches it off when the season ends."),
    ],
  },
  {
    slug: "event-sourcing",
    title: "Event sourcing",
    date: "2025-03-29",
    tags: ["technical"],
    summary:
      "The database is an append-only log of events, and the browser projects them into state. This is the largest change in the project.",
    body: [
      text(
        "Everything is an event: player created, game created, tournament signup. The app appends an event and never updates it. The state is the result of a replay of the events, and the full history is always available.",
      ),
      text(
        "Almost all later work depends on this. A season replays a date window, an achievement evaluates the history, a prediction timeline walks it, and the event backup is the log.",
      ),
      text(
        "Before this there were tables of players and games. To delete a game removed a row. To rename a player rewrote a name and broke every game with the old name. You could not ask what the leaderboard was in November, because that state no longer existed.",
      ),
      text(
        "Player names were primary keys from the first commit, so every reference had to move to an id. The app translated the existing data in place. The server now stores opaque payloads, so validation moved to the client that creates them.",
      ),
    ],
  },
  {
    slug: "theme-system",
    title: "Theme support",
    date: "2025-03-19",
    tags: ["new-feature", "technical"],
    summary:
      "The app supports themes. Each organisation has its own, a seasonal theme follows the date, and you can select any theme as an override in settings.",
    body: [
      text(
        "A theme is a set of colours and a logo. Each organisation has its own theme. A seasonal theme becomes active on its dates. You can also select any theme as an override in settings. There are 4 organisation themes, and Halloween, Easter and Stealth.",
      ),
      text(
        "The colours come from CSS variables. Tailwind exposes them as primary, secondary and tertiary pairs of text and background. A component never knows the active theme, so a new theme is a list of colours.",
      ),
      text(
        "Opacity support makes this usable, so a modifier such as `/50` still works on a themed colour. Without it, every border and divider in the app needed a hardcoded value.",
      ),
      text(
        "The approach before this used a condition inside each component. That was possible for 3 themes, and not for a fourth.",
      ),
    ],
  },
  {
    slug: "one-app-several-organisations",
    title: "One app, several organisations",
    date: "2025-03-15",
    tags: ["technical"],
    summary: "A config layer gives each organisation its own theme, logo, tournaments and ranked threshold.",
    body: [
      text(
        "A client config gives each organisation a theme and logo, a page title and a favicon. It also gives each organisation its own tournaments and its own ranked threshold. There are 6 organisations, and one config for local development.",
      ),
      text("The ranked threshold changes the most, from 5 to 30 games. It depends on how much the office plays."),
      text("The app was built for one office before this change."),
    ],
  },
  {
    slug: "group-play",
    title: "Group play in tournaments",
    date: "2025-02-26",
    tags: ["feature-update"],
    summary: "A group stage before the bracket, so an early loss does not end your tournament.",
    body: [
      text(
        "Each player plays several games in a group, and the group results seed the bracket. A knockout alone gives half of the players exactly one game.",
      ),
      text(
        "The distribution is the difficult part. The groups must be almost equal in size for any number of signups. The strong players must be in different groups. The result must also stay correct when a player leaves an hour before the start.",
      ),
    ],
  },
  {
    slug: "future-elo-predictions",
    title: "Future Elo predictions",
    date: "2025-02-05",
    tags: ["new-feature"],
    summary: "Where your rating is likely to go, as a range with a confidence value that increases as you play.",
    body: [
      text(
        "The app simulates your recent results forward and shows where your rating is likely to end. It shows a band instead of one number, with the confidence next to it. The band becomes narrower as you play more games.",
      ),
      text(
        "Confidence is the interesting problem. A prediction from your last 3 games is weak, and a prediction from 200 games is strong. Recent games count more than old games, so the weight decays. The decay uses a half-life and an exponent instead of hardcoded weights.",
      ),
    ],
  },
  {
    slug: "simulations-page",
    title: "Simulations page",
    date: "2025-01-29",
    tags: ["new-feature"],
    summary: "A section of the app for the speculative tools, separate from the standings.",
    body: [
      text(
        "The Monte Carlo charts, the expected wins and the other what-if tools have their own section. The standings are a fact, and a simulation is an estimate, so the two read better in separate places.",
      ),
      text(
        "The page now also holds the expected leaderboard, individual points, win/loss, the player network and a pong game. A tool that is interesting but not authoritative goes there.",
      ),
    ],
  },
  {
    slug: "tournaments",
    title: "Tournaments",
    date: "2024-11-24",
    tags: ["new-feature"],
    summary: "Brackets with seeding and signup, skips for absent players, and a list view for a small screen.",
    body: [
      text(
        "A tournament has a signup flow and a bracket with seeding, so the top 2 players do not meet in round one. A skip handles a player who does not arrive, and you can reverse a skip. There is a list view and a tree view, because a bracket on a phone needs much horizontal scroll.",
      ),
      text(
        "A pending tournament game appears on the add-game page, so you do not have to remember the games you must play.",
      ),
    ],
  },
  {
    slug: "halloween-theme",
    title: "New theme: Halloween",
    date: "2024-10-29",
    tags: ["feature-update"],
    summary: "Pumpkin colours and a pumpkin logo for October. This is the first theme in the app.",
    body: [
      text(
        "The theme has orange and dark colours, and a pumpkin version of the logo in the nav menu. It returns every October.",
      ),
      text(
        "This was the first theme, and it came before theme support. It was built the direct way: a condition inside each component, and hardcoded colours. That works for exactly one theme, so the theming was rebuilt 5 months later.",
      ),
    ],
  },
  {
    slug: "farmer-score-removed",
    title: "Farmer score removed",
    date: "2024-10-28",
    tags: ["removed-feature"],
    summary: "The metric for how many easy opponents you play is gone, 4 days after it arrived.",
    body: [
      text("The farmer score column and its page are gone. The leaderboard does not grade the opponents you select."),
      text(
        "The metric measured a real effect. Elo has a known weakness in a small league: you find a lower-rated player, beat them many times, and collect the points. The problem was social. A public number that labels a colleague as a farmer changes a friendly leaderboard into an accusation.",
      ),
      text(
        "The same question survives in better forms: the player network, the player diversity chart, the Variety Player and Community Builder achievements, and the expected leaderboard. These encourage a player to play more opponents instead of a report on the opponents they played.",
      ),
    ],
  },
  {
    slug: "camera-profile-pictures",
    title: "Profile pictures from your camera",
    date: "2024-10-16",
    tags: ["new-feature"],
    summary: "Take a photo in the app and crop it, instead of an upload of a file.",
    body: [
      text("Point your camera at yourself and crop the photo."),
      text(
        "Profile pictures existed for months, and almost no player had one. Few players have a photo of themselves on a work laptop to upload.",
      ),
    ],
  },
  {
    slug: "leaderboard-calculation-in-the-browser",
    title: "Leaderboard calculation moved to the browser",
    date: "2024-10-14",
    tags: ["technical"],
    summary: "The server sends the raw data and the browser projects it. The whole app now depends on this decision.",
    body: [
      text(
        "One endpoint returns all of the data, and the client projects it into the leaderboards, the statistics and the other views. The backend no longer calculates the standings.",
      ),
      text(
        "This works because the data is small, the derived views are many, and the calculations are pure. The client can answer any question about the data with no request to the server. Seasons, achievements, the expected leaderboard and the player network needed no backend work.",
      ),
      text(
        "The cost is a wait at startup with a cold cache, and most of the later cache and web worker work pays for that cost. Before this change, the server replayed every game on every request and returned a ranked list. Each view that needed different data also needed a new endpoint.",
      ),
    ],
  },
  {
    slug: "live-updates-over-websockets",
    title: "Live updates over WebSockets",
    date: "2024-09-26",
    tags: ["new-feature", "technical"],
    summary: "A game you enter on one phone appears on every other screen immediately, with no refresh.",
    body: [
      text("The server broadcasts a new event to every connected client, so the leaderboard updates itself."),
      text(
        "The deployment runs the server in several instances, and each instance holds its own connections. A broadcast now travels between the instances first, so it reaches every client and not only the clients of the instance that took the write.",
      ),
      text(
        "The same channel now carries the cache invalidation when an admin edits an event. It also lets the live game page and the TV overlay work with no poll.",
      ),
      text(
        "A long-lived connection to a browser tab that can sleep needs heartbeats, retries and shutdown cleanup. This work took much longer than the connection itself.",
      ),
    ],
  },
  {
    slug: "accounts-and-profile-pictures",
    title: "Accounts and profile pictures",
    date: "2024-06-10",
    tags: ["new-feature"],
    summary: "Sign-up, sessions that expire, and permissions. The first profile pictures came with them.",
    body: [
      text(
        "You can sign up, and your role controls what you can do. A session logs you out when its token expires. The app checks a permission for each resource instead of one admin flag.",
      ),
      text("One check stops an admin who tries to remove their own access."),
    ],
  },
  {
    slug: "unranked-players",
    title: "Unranked players and the ranked threshold",
    date: "2024-05-23",
    tags: ["new-feature"],
    summary: "A new player is unranked, with a count of games played, until they have played enough games.",
    body: [
      text(
        "Play a few games and you appear on the leaderboard. Before that the app lists you separately as unranked, with a count of your games, so you can see the games you still need.",
      ),
      text(
        "A new rating is 1000, and your first game against a good player takes points from it. Before this change, a new player joined, lost, and appeared at the bottom of a public leaderboard with their name and face.",
      ),
      text("The threshold is per organisation. There is now also a Ranked achievement for the players who pass it."),
    ],
  },
  {
    slug: "the-first-version",
    title: "The first version",
    date: "2024-05-09",
    tags: ["technical"],
    summary: "Day one: a Deno server, a key-value store, players, games and 50 lines of Elo.",
    body: [
      text(
        "The server had routes for players and games. Elo arrived at the end of the same day: start every player at 1000, replay every game in order, then sort the result.",
      ),
      text(
        "Almost every decision in it has changed since. The calculation moved to the browser, the names became ids, the tables became an event log, and the key-value store became SQL.",
      ),
      text(
        "Three things did not change: `K = 32`, a start rating of 1000, and the shape of the Elo update. The update takes the expected score from the difference in rating, then applies a correction with the weight of K.",
      ),
    ],
  },
];

/** Newest first. */
export function getChangelogPosts(): ChangelogPost[] {
  return [...CHANGELOG_POSTS].sort((a, b) => b.date.localeCompare(a.date));
}

export function getChangelogPost(slug: string): ChangelogPost | undefined {
  return CHANGELOG_POSTS.find((post) => post.slug === slug);
}

/** How many posts carry each tag. Used for the counts in the filter row. */
export function changelogTagCounts(): Map<ChangelogTag, number> {
  const counts = new Map<ChangelogTag, number>();
  CHANGELOG_POSTS.forEach((post) => {
    post.tags.forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1));
  });
  return counts;
}

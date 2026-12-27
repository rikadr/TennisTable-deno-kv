import { ONE_MINUTE } from "../../common/time-in-ms";
import { EventType, EventTypeEnum, GameScore, TournamentCreated } from "../client-db/event-store/event-types";
import { TennisTable } from "../client-db/tennis-table";
import { seededRandom } from "../client-db/tournaments/seeded-random";

type DemoPlayer = {
  id: string;
  name: string;
  /** A difference of 1 gives the better player about 59% of the points. */
  skill: number;
  /** How much the skill changes from the first day to the last day. */
  progress: number;
  /** How often the player plays, compared to the others. */
  activity: number;
  joinsOnDay: number;
};

const DAYS = 180;

const PLAYERS: DemoPlayer[] = [
  { name: "Emma", skill: 1.1, progress: 0, activity: 9, joinsOnDay: 0 },
  { name: "Lucas", skill: 1.0, progress: 0.1, activity: 8, joinsOnDay: 0 },
  { name: "Olivia", skill: 0.7, progress: 0.2, activity: 7, joinsOnDay: 0 },
  { name: "Noah", skill: 0.6, progress: -0.4, activity: 9, joinsOnDay: 0 },
  { name: "Sofia", skill: 0.3, progress: 0.2, activity: 5, joinsOnDay: 0 },
  { name: "Henry", skill: 0.1, progress: 0, activity: 6, joinsOnDay: 0 },
  { name: "Alice", skill: -0.2, progress: 0.3, activity: 4, joinsOnDay: 0 },
  { name: "Oscar", skill: -0.5, progress: 0, activity: 5, joinsOnDay: 0 },
  { name: "Maya", skill: -0.6, progress: 1.7, activity: 9, joinsOnDay: 30 },
  { name: "Leo", skill: -0.7, progress: 0.4, activity: 4, joinsOnDay: 75 },
].map((player) => ({ ...player, id: `demo-${player.name.toLowerCase()}` }));

/** The days are from the first day of the demo. A tournament on a weekend moves to the Monday after it. */
const TOURNAMENTS: {
  id: string;
  startsOnDay: number;
  players: number;
  data: Omit<TournamentCreated["data"], "startDate">;
}[] = [
  { id: "demo-office-cup", startsOnDay: 100, players: 8, data: { name: "Office Cup", groupPlay: false } },
  {
    id: "demo-second-chance-cup",
    startsOnDay: 160,
    players: 8,
    data: { name: "Second Chance Cup", groupPlay: false, doubleElimination: true },
  },
  {
    id: "demo-champions-cup",
    startsOnDay: DAYS + 5,
    players: 6,
    data: { name: "Champions Cup", description: "The winner chooses the lunch.", groupPlay: false },
  },
];
const SIGNUP_DAYS = 8;

/**
 * Six months of games up to now. The same moment always gives the same events, and
 * the times follow the clock, so the demo always has recent games.
 */
export function createDemoEvents(now: number): EventType[] {
  const random = seededRandom(7);
  const events: EventType[] = [];

  const timeOnDay = (day: number, hour: number) => {
    const date = new Date(now);
    date.setDate(date.getDate() - DAYS + day);
    return date.setHours(hour, 0, 0, 0);
  };

  const isWeekend = (day: number) => [0, 6].includes(new Date(timeOnDay(day, 12)).getDay());

  const tournaments = TOURNAMENTS.map((tournament) => {
    let { startsOnDay } = tournament;
    while (isWeekend(startsOnDay)) startsOnDay++;
    return { ...tournament, startsOnDay };
  });

  const addGame = (player1: DemoPlayer, player2: DemoPlayer, day: number, playedAt: number) => {
    const skill = (player: DemoPlayer) => player.skill + (player.progress * day) / DAYS;
    const pointChance = 1 / (1 + Math.exp(-0.36 * (skill(player1) - skill(player2))));
    const { player1Won, score } = playGame(pointChance, playedAt, random);
    const stream = `demo-game-${playedAt}`;
    const [winner, loser] = player1Won ? [player1.id, player2.id] : [player2.id, player1.id];
    events.push(
      { time: playedAt, stream, type: EventTypeEnum.GAME_CREATED, data: { playedAt, winner, loser } },
      { time: playedAt + 1, stream, type: EventTypeEnum.GAME_SCORE, data: score },
    );
  };

  for (let day = 0; day <= DAYS; day++) {
    // The players join and the tournaments open before the first game of the day.
    let time = timeOnDay(day, 8);
    for (const { id, name, joinsOnDay } of PLAYERS) {
      if (joinsOnDay !== day) continue;
      events.push({ time: time++, stream: id, type: EventTypeEnum.PLAYER_CREATED, data: { name } });
    }
    for (const { id, startsOnDay, players, data } of tournaments) {
      if (startsOnDay - SIGNUP_DAYS !== day) continue;
      const startDate = timeOnDay(startsOnDay, 12);
      events.push({ time: time++, stream: id, type: EventTypeEnum.TOURNAMENT_CREATED, data: { ...data, startDate } });
      for (const player of PLAYERS.slice(-players)) {
        events.push({ time: time++, stream: id, type: EventTypeEnum.TOURNAMENT_SIGNUP, data: { player: player.id } });
      }
    }

    const tournament = tournaments.find(({ startsOnDay }) => startsOnDay === day);
    if (tournament) {
      const start = timeOnDay(day, 12);
      const playerOrder = new TennisTable({ events }).tournaments.buildPlayerOrder(tournament.id);
      events.push({
        time: start - 1,
        stream: tournament.id,
        type: EventTypeEnum.TOURNAMENT_SET_PLAYER_ORDER,
        data: { playerOrder },
      });
      let playedAt = start;
      let next = nextTournamentGame(events, tournament.id);
      while (next) {
        playedAt += 15 * ONE_MINUTE;
        addGame(next[0], next[1], day, playedAt);
        next = nextTournamentGame(events, tournament.id);
      }
      continue;
    }

    if (isWeekend(day)) continue;
    const present = PLAYERS.filter(({ joinsOnDay }) => joinsOnDay <= day);
    let playedAt = timeOnDay(day, 9);
    for (let games = 1 + Math.floor(random() * 5); games > 0; games--) {
      playedAt += Math.round((20 + random() * 70) * ONE_MINUTE);
      if (playedAt >= now) break;
      const player1 = pickPlayer(present, random);
      const player2 = pickPlayer(
        present.filter((player) => player !== player1),
        random,
      );
      addGame(player1, player2, day, playedAt);
    }
  }
  // The day of today can start after now.
  return events.filter(({ time }) => time < now);
}

function nextTournamentGame(events: EventType[], id: string): [DemoPlayer, DemoPlayer] | undefined {
  const pending = new TennisTable({ events }).tournaments.getTournament(id)?.findAllPendingGames()[0];
  const player1 = PLAYERS.find((player) => player.id === pending?.player1);
  const player2 = PLAYERS.find((player) => player.id === pending?.player2);
  return player1 && player2 && [player1, player2];
}

function pickPlayer(players: DemoPlayer[], random: () => number): DemoPlayer {
  let rest = random() * players.reduce((sum, { activity }) => sum + activity, 0);
  return players.find(({ activity }) => (rest -= activity) < 0) ?? players[0];
}

/** Best of 3 sets, with each point. About half of the games also have the times of a tracked game. */
function playGame(pointChance: number, endedAt: number, random: () => number) {
  /** The points of each set in order. "1" is a point to player 1. */
  const sets: string[] = [];
  const setsWonBy = (player: "1" | "2") => sets.filter((set) => set.endsWith(player)).length;
  while (setsWonBy("1") < 2 && setsWonBy("2") < 2) {
    let set = "";
    let [points1, points2] = [0, 0];
    while (Math.max(points1, points2) < 11 || Math.abs(points1 - points2) < 2) {
      if (random() < pointChance) {
        points1++;
        set += "1";
      } else {
        points2++;
        set += "2";
      }
    }
    sets.push(set);
  }

  const player1Won = setsWonBy("1") === 2;
  const [winner, loser] = player1Won ? (["1", "2"] as const) : (["2", "1"] as const);
  const count = (set: string, player: string) => set.split(player).length - 1;
  const score: GameScore["data"] = {
    setsWon: { gameWinner: 2, gameLoser: sets.length - 2 },
    setPoints: sets.map((set) => ({ gameWinner: count(set, winner), gameLoser: count(set, loser) })),
    // The players change sides after each set.
    gameWinnerSides: sets.map((_, index) => (index % 2 === 0 ? "G" : "B")),
  };
  if (random() < 0.5) {
    score.pointSequences = sets.map((set) => set.replaceAll(winner, "W").replaceAll(loser, "L"));
    const pointDeltas = sets.map((set) => Array.from(set, () => Math.round(60 + random() * 140)));
    const endedAfter = 30;
    const duration = 100 * (pointDeltas.flat().reduce((sum, delta) => sum + delta, 0) + endedAfter);
    score.tracking = {
      version: 1,
      source: "track-game",
      startedAt: endedAt - duration,
      pointDeltas,
      endedAfter,
      firstServers: "WLW".slice(0, sets.length),
      corrections: 0,
    };
  }
  return { player1Won, score };
}

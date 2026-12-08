import { Elo, RankingStarts } from "../elo";
import { EventType, EventTypeEnum, PlayerRanked } from "../event-store/event-types";

/**
 * Test helpers for the ranking. Without PLAYER_RANKED events no player is ranked and no game
 * moves Elo, so tests about Elo or ranks add the events with these helpers.
 */

/** A time before every game in a test, so a player ranked at it is ranked for all games */
export const BEFORE_ALL_GAMES = Number.MIN_SAFE_INTEGER;

function rankedEvent(playerId: string, time: number, rankedAt: number, startElo: number): PlayerRanked {
  return {
    type: EventTypeEnum.PLAYER_RANKED,
    time,
    stream: playerId,
    data: { rankedAt, startElo, source: "admin" },
  };
}

function lastTime(events: EventType[]): number {
  return events.reduce((max, event) => Math.max(max, event.time), 0);
}

/**
 * Ranks every created player before the first game with 1000 Elo. Then every game moves Elo,
 * like the Elo calculation did before the ranking events.
 */
export function rankFromStart(events: EventType[]): EventType[] {
  const time = lastTime(events);
  const created = events.filter((event) => event.type === EventTypeEnum.PLAYER_CREATED);
  return [
    ...events,
    ...created.map((event, index) => rankedEvent(event.stream, time + index + 1, BEFORE_ALL_GAMES, Elo.INITIAL_ELO)),
  ];
}

/** Ranks each player at the time of the player's game number `gameCount`, with 1000 Elo */
export function rankAtGameCount(events: EventType[], gameCount: number): EventType[] {
  const games = events
    .filter((event) => event.type === EventTypeEnum.GAME_CREATED)
    .map((event) => (event.type === EventTypeEnum.GAME_CREATED ? event.data : undefined)!)
    .sort((a, b) => a.playedAt - b.playedAt);
  const counts = new Map<string, number>();
  const rankedAt = new Map<string, number>();
  for (const game of games) {
    for (const playerId of [game.winner, game.loser]) {
      const count = (counts.get(playerId) ?? 0) + 1;
      counts.set(playerId, count);
      if (count === gameCount) rankedAt.set(playerId, game.playedAt);
    }
  }
  const time = lastTime(events);
  return [
    ...events,
    ...[...rankedAt].map(([playerId, at], index) => rankedEvent(playerId, time + index + 1, at, Elo.INITIAL_ELO)),
  ];
}

/** Every player ranked before the first game with 1000 Elo, for the functions that take RankingStarts */
export function everyoneRanked(players: { id: string }[]): RankingStarts {
  return new Map(players.map((player) => [player.id, { rankedAt: BEFORE_ALL_GAMES, startElo: Elo.INITIAL_ELO }]));
}

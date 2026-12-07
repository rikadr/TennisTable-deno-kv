import { TennisTable } from "../../client/client-db/tennis-table";
import { EventType, EventTypeEnum } from "../../client/client-db/event-store/event-types";
import { isWrappedSeason, wrappedBannerYear } from "./wrapped-banner";

let eventTime = 0;

function playerEvent(stream: string, name: string): EventType {
  eventTime += 1;
  return { time: eventTime, stream, type: EventTypeEnum.PLAYER_CREATED, data: { name } };
}

function gameEvent(winner: string, loser: string, playedAt: Date): EventType {
  eventTime += 1;
  return {
    time: eventTime,
    stream: `game-${eventTime}`,
    type: EventTypeEnum.GAME_CREATED,
    data: { playedAt: playedAt.getTime(), winner, loser },
  };
}

describe("isWrappedSeason", () => {
  it("is true in December and January only", () => {
    expect(isWrappedSeason(new Date(2026, 11, 1).getTime())).toBe(true);
    expect(isWrappedSeason(new Date(2027, 0, 31, 23).getTime())).toBe(true);
    expect(isWrappedSeason(new Date(2027, 1, 1).getTime())).toBe(false);
    expect(isWrappedSeason(new Date(2026, 10, 30).getTime())).toBe(false);
  });
});

describe("wrappedBannerYear", () => {
  const events: EventType[] = [
    playerEvent("a", "Alice"),
    playerEvent("b", "Bob"),
    playerEvent("c", "Cecilia"),
    playerEvent("d", "Dan"),
    gameEvent("a", "b", new Date(2026, 2, 1, 12)),
    gameEvent("a", "c", new Date(2026, 2, 2, 12)),
    gameEvent("b", "a", new Date(2026, 2, 3, 12)),
    gameEvent("d", "a", new Date(2025, 2, 3, 12)),
  ];
  const tt = new TennisTable({ events });

  it("uses the current year in December", () => {
    expect(wrappedBannerYear(tt, new Date(2026, 11, 7).getTime())).toBe(2026);
  });

  it("uses the previous year in January", () => {
    expect(wrappedBannerYear(tt, new Date(2026, 0, 10).getTime())).toBe(2025);
  });

  it("shows nothing outside December and January", () => {
    expect(wrappedBannerYear(tt, new Date(2026, 5, 1).getTime())).toBeUndefined();
  });

  it("shows nothing when no player has a game in the year", () => {
    expect(wrappedBannerYear(tt, new Date(2027, 11, 1).getTime())).toBeUndefined();
  });
});

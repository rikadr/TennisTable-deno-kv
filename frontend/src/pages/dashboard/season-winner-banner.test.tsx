import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { EventDbContext } from "../../wrappers/event-db-context";
import { TennisTable } from "../../client/client-db/tennis-table";
import { EventType, EventTypeEnum } from "../../client/client-db/event-store/event-types";
import { determineSeason } from "../../client/client-db/seasons/seasons";
import { SEASON_WINNER_WINDOW, SeasonWinnerBanner, recentSeasonWinner } from "./season-winner-banner";

const FIRST_SEASON = determineSeason(new Date(2026, 7, 1).getTime());
const SEASON = determineSeason(new Date(2026, 10, 1).getTime());

function game(winner: string, loser: string, playedAt: number): EventType {
  return {
    time: playedAt,
    stream: `game-${playedAt}`,
    type: EventTypeEnum.GAME_CREATED,
    data: { playedAt, winner, loser },
  };
}

const events: EventType[] = [
  { time: 1, stream: "a", type: EventTypeEnum.PLAYER_CREATED, data: { name: "Alice" } },
  { time: 2, stream: "b", type: EventTypeEnum.PLAYER_CREATED, data: { name: "Bob" } },
  game("a", "b", FIRST_SEASON.start + 1),
  game("b", "a", SEASON.start + 1),
  // A game in the break after the season does not change the winner
  game("a", "b", SEASON.end + 1),
];

function renderAt(now: number) {
  jest.useFakeTimers().setSystemTime(now);
  return render(
    <EventDbContext.Provider value={new TennisTable({ events })}>
      <MemoryRouter>
        <SeasonWinnerBanner />
      </MemoryRouter>
    </EventDbContext.Provider>,
  );
}

afterEach(() => jest.useRealTimers());

describe("recentSeasonWinner", () => {
  const context = new TennisTable({ events });
  const winner = { playerId: "b", seasonNumber: 2, seasonStart: SEASON.start };

  it("is undefined until the season ends", () => {
    expect(recentSeasonWinner(context, SEASON.end)).toBeUndefined();
  });

  it("is the winner of the season for 1 week after the end", () => {
    expect(recentSeasonWinner(context, SEASON.end + 1)).toEqual(winner);
    expect(recentSeasonWinner(context, SEASON.end + SEASON_WINNER_WINDOW)).toEqual(winner);
  });

  it("is undefined after 1 week", () => {
    expect(recentSeasonWinner(context, SEASON.end + SEASON_WINNER_WINDOW + 1)).toBeUndefined();
  });

  it("is undefined when there are no games", () => {
    expect(recentSeasonWinner(new TennisTable({ events: [] }), SEASON.end + 1)).toBeUndefined();
  });
});

describe("SeasonWinnerBanner", () => {
  it("shows the winner with links to the season and the player", () => {
    renderAt(SEASON.end + 1);
    expect(screen.getByRole("link", { name: "Season 2" })).toHaveAttribute(
      "href",
      `/season?seasonStart=${SEASON.start}`,
    );
    expect(screen.getByRole("link", { name: /Winner.*Bob/ })).toHaveAttribute("href", "/player/b");
  });

  it("renders nothing during a season", () => {
    const { container } = renderAt(SEASON.end - 1);
    expect(container).toBeEmptyDOMElement();
  });
});

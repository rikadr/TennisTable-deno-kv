import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { EventType, EventTypeEnum } from "../../client/client-db/event-store/event-types";
import { TennisTable } from "../../client/client-db/tennis-table";
import { EventDbContext } from "../../wrappers/event-db-context";
import { FirstStepsCard } from "./first-steps-card";

const player = (name: string, time: number): EventType => ({
  time,
  stream: name,
  type: EventTypeEnum.PLAYER_CREATED,
  data: { name },
});

function renderCard(events: EventType[]) {
  render(
    <MemoryRouter>
      <EventDbContext.Provider value={new TennisTable({ events })}>
        <FirstStepsCard />
      </EventDbContext.Provider>
    </MemoryRouter>,
  );
}

describe("FirstStepsCard", () => {
  it("links to the new player page in an office without players", () => {
    renderCard([]);
    expect(screen.getByText("Add your first player")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a player" })).toHaveAttribute("href", "/add-player");
  });

  it("asks for an opponent for the first player", () => {
    renderCard([player("Kari", 1)]);
    expect(screen.getByText("Add your second player")).toBeInTheDocument();
    expect(screen.getByText(/^Kari needs an opponent/)).toBeInTheDocument();
  });

  it("links to the new game page when there are 2 players", () => {
    renderCard([player("Kari", 1), player("Ola", 2)]);
    expect(screen.getByText("Add your first game")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a game" })).toHaveAttribute("href", "/add-game");
  });

  it("does not count a player who is not active", () => {
    renderCard([
      player("Kari", 1),
      player("Ola", 2),
      { time: 3, stream: "Ola", type: EventTypeEnum.PLAYER_DEACTIVATED, data: null },
    ]);
    expect(screen.getByText("Add your second player")).toBeInTheDocument();
  });

  it("does not show after the first game", () => {
    renderCard([
      player("Kari", 1),
      player("Ola", 2),
      {
        time: 3,
        stream: "game",
        type: EventTypeEnum.GAME_CREATED,
        data: { playedAt: 3, winner: "Kari", loser: "Ola" },
      },
    ]);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

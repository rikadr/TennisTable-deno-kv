import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { EventType, EventTypeEnum } from "../../client/client-db/event-store/event-types";
import { TennisTable } from "../../client/client-db/tennis-table";
import { EventDbContext } from "../../wrappers/event-db-context";
import { FirstPlayersCard } from "./first-players-card";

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
        <FirstPlayersCard />
      </EventDbContext.Provider>
    </MemoryRouter>,
  );
}

describe("FirstPlayersCard", () => {
  it("links to the new player page in an office without players", () => {
    renderCard([]);
    expect(screen.getByText("Add your first players")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a player" })).toHaveAttribute("href", "/add-player");
  });

  it("asks for an opponent for the first player", () => {
    renderCard([player("Kari", 1)]);
    expect(screen.getByText("Add one more player")).toBeInTheDocument();
    expect(screen.getByText(/^Kari needs an opponent/)).toBeInTheDocument();
  });

  it("does not show when there are players for a game", () => {
    renderCard([player("Kari", 1), player("Ola", 2)]);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

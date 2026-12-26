import { Link } from "react-router-dom";
import { useEventDbContext } from "../../wrappers/event-db-context";
import { DashboardCard } from "./dashboard-card";

/** The first step in a new office. It shows until there are enough players for a game */
export const FirstPlayersCard: React.FC = () => {
  const { players, games } = useEventDbContext();
  if (games.length > 0 || players.length >= 2) return null;

  const isEmpty = players.length === 0;
  return (
    <DashboardCard title={isEmpty ? "Add your first players" : "Add one more player"}>
      <div className="flex flex-col gap-4 px-3 pb-4">
        <p>
          {isEmpty
            ? "You need 2 players to add a game. Anyone with the address of this office can add players."
            : `${players[0].name} needs an opponent. Then you can add the first game.`}
        </p>
        <Link
          to="/add-player"
          className="rounded-lg px-6 py-3 text-center font-semibold bg-tertiary-background text-tertiary-text hover:opacity-80"
        >
          Add a player
        </Link>
      </div>
    </DashboardCard>
  );
};

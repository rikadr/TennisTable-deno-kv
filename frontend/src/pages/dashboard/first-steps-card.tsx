import { Link } from "react-router-dom";
import { useEventDbContext } from "../../wrappers/event-db-context";
import { DashboardCard } from "./dashboard-card";

/** The next step in a new office. It shows until the office has a game */
export const FirstStepsCard: React.FC = () => {
  const { players, games } = useEventDbContext();
  if (games.length > 0) return null;

  if (players.length === 0) {
    return (
      <StepCard
        title="Add your first player"
        text="You need 2 players to add a game. Anyone with the address of this office can add players."
        to="/add-player"
        button="Add a player"
      />
    );
  }
  if (players.length === 1) {
    return (
      <StepCard
        title="Add your second player"
        text={`${players[0].name} needs an opponent. You need 2 players to add a game.`}
        to="/add-player"
        button="Add a player"
      />
    );
  }
  return (
    <StepCard
      title="Add your first game"
      text="You have enough players. Play a game, and then add the result here."
      to="/add-game"
      button="Add a game"
    />
  );
};

const StepCard: React.FC<{ title: string; text: string; to: string; button: string }> = ({
  title,
  text,
  to,
  button,
}) => (
  <DashboardCard title={title}>
    <div className="flex flex-col gap-4 px-3 pb-4">
      <p>{text}</p>
      <Link
        to={to}
        className="rounded-lg px-6 py-3 text-center font-semibold bg-tertiary-background text-tertiary-text hover:opacity-80"
      >
        {button}
      </Link>
    </div>
  </DashboardCard>
);

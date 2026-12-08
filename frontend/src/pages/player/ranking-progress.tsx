import React from "react";
import { classNames } from "../../common/class-names";
import { fmtNum } from "../../common/number-utils";
import { MIN_RANKED_PLAYERS, RankingRequirements } from "../../client/client-db/ranking/ranking-engine";
import { TennisTable } from "../../client/client-db/tennis-table";
import { useEventDbContext } from "../../wrappers/event-db-context";

type Bar = { label: string; current: number; target: number };

function bars(context: TennisTable, playerId: string): Bar[] | undefined {
  const progress = context.ranking.getProgress(playerId);
  if (!progress) return undefined;
  const { requirements } = progress;
  return [
    { label: "Opponents", current: progress.progress.opponents, target: requirements.minOpponents },
    { label: "Games", current: progress.progress.games, target: requirements.minGames },
    {
      label: "Games with all points",
      current: progress.progress.gamesWithPoints,
      target: requirements.minGamesWithPoints,
    },
  ];
}

/** The rules as one sentence, e.g. "Play 10 games against 5 opponents, with all points in 5 games" */
export function rankingRulesText(rules: RankingRequirements | undefined): string {
  if (!rules) return "No ranking rules are set";
  const points = rules.minGamesWithPoints > 0 ? `, with all points in ${rules.minGamesWithPoints} games` : "";
  return `Play ${rules.minGames} games against ${rules.minOpponents} opponents${points}`;
}

function statusText(context: TennisTable, playerId: string, allMet: boolean): string | undefined {
  if (!allMet) return undefined;
  if (context.ranking.getPendingRankings().some((ranking) => ranking.playerId === playerId)) {
    return "You meet the rules. The app ranks you soon.";
  }
  return `You meet the rules. The first players are ranked when ${MIN_RANKED_PLAYERS} players meet the rules.`;
}

/** Three labelled bars with the progress of an unranked player toward the ranking rules */
export const RankingProgress: React.FC<{ playerId: string }> = ({ playerId }) => {
  const context = useEventDbContext();
  const items = bars(context, playerId);
  if (!items) return <p className="text-sm">No ranking rules are set. An admin must set them.</p>;
  const status = statusText(
    context,
    playerId,
    items.every((item) => item.current >= item.target),
  );

  return (
    <div className="space-y-1 w-full max-w-xs">
      {items.map((item) => (
        <div key={item.label}>
          <div className="flex justify-between text-sm">
            <span>{item.label}</span>
            <span className="font-bold whitespace-nowrap">
              {fmtNum(Math.min(item.current, item.target))} of {fmtNum(item.target)}
            </span>
          </div>
          <ProgressLine current={item.current} target={item.target} />
        </div>
      ))}
      {status && <p className="text-sm pt-1">{status}</p>}
    </div>
  );
};

/** Three thin bars without labels, for a table cell */
export const RankingProgressCompact: React.FC<{ playerId: string }> = ({ playerId }) => {
  const context = useEventDbContext();
  const items = bars(context, playerId);
  if (!items) return <span>-</span>;
  return (
    <div
      className="w-16 space-y-0.5 ml-auto"
      title={items.map((item) => `${item.label}: ${item.current} of ${item.target}`).join("\n")}
    >
      {items.map((item) => (
        <ProgressLine key={item.label} current={item.current} target={item.target} thin />
      ))}
    </div>
  );
};

const ProgressLine: React.FC<{ current: number; target: number; thin?: boolean }> = ({ current, target, thin }) => {
  const fraction = target <= 0 ? 1 : Math.min(1, current / target);
  return (
    <div className={classNames("w-full rounded-full bg-primary-text/20 overflow-hidden", thin ? "h-1" : "h-2")}>
      <div
        className={classNames("h-full rounded-full", fraction >= 1 ? "bg-green-500" : "bg-secondary-background")}
        style={{ width: `${fraction * 100}%` }}
      />
    </div>
  );
};

import React, { useMemo, useState } from "react";
import { useEventDbContext } from "../../wrappers/event-db-context";
import { useToast } from "../../wrappers/toast-provider";
import { useEventMutation } from "../../hooks/use-event-mutation";
import { queryClient } from "../../common/query-client";
import { classNames } from "../../common/class-names";
import {
  clockTimeString,
  fromDatetimeLocalValue,
  fullDateTimeString,
  toDatetimeLocalValue,
} from "../../common/date-utils";
import {
  EventTypeEnum,
  PlayerRanked,
  RANKING_RULES_STREAM,
  RankingRulesSet,
} from "../../client/client-db/event-store/event-types";
import {
  computeRankings,
  effectiveMinOpponents,
  MIN_RANKED_PLAYERS,
  RankingRequirements,
} from "../../client/client-db/ranking/ranking-engine";

type RulesDraft = { minOpponents: string; minGames: string; minGamesWithPoints: string };
type Edit = { playerId: string; rankedAt: string; startElo: string };

const buttonClass =
  "px-2 py-1 rounded-md text-sm font-medium bg-secondary-background text-secondary-text hover:bg-secondary-background/70 disabled:opacity-50 whitespace-nowrap";
const inputClass = "w-20 px-2 py-1 rounded-md bg-secondary-background text-secondary-text";

/** "16.06.2025 12:26", short enough for a phone */
function shortDateTime(time: number): string {
  return `${new Date(time).toLocaleDateString("nb-NO")} ${clockTimeString(time)}`;
}

function parseDraft(draft: RulesDraft): RankingRequirements | undefined {
  const values = [draft.minOpponents, draft.minGames, draft.minGamesWithPoints].map(Number);
  if (values.some((value) => !Number.isInteger(value) || value < 0)) return undefined;
  const [minOpponents, minGames, minGamesWithPoints] = values;
  return { minOpponents, minGames, minGamesWithPoints };
}

export const RankingTab: React.FC = () => {
  const context = useEventDbContext();
  const { showToast } = useToast();
  const addEventMutation = useEventMutation();
  const projector = context.eventStore.rankingProjector;
  const savedRules = projector.rules;

  const [draft, setDraft] = useState<RulesDraft>({
    minOpponents: String(savedRules?.minOpponents ?? 5),
    minGames: String(savedRules?.minGames ?? 10),
    minGamesWithPoints: String(savedRules?.minGamesWithPoints ?? 5),
  });
  const [edit, setEdit] = useState<Edit | undefined>();
  const [isPosting, setIsPosting] = useState(false);

  const draftRules = parseDraft(draft);
  const draftChanged =
    draftRules !== undefined &&
    (savedRules === undefined ||
      draftRules.minOpponents !== savedRules.minOpponents ||
      draftRules.minGames !== savedRules.minGames ||
      draftRules.minGamesWithPoints !== savedRules.minGamesWithPoints);

  // The suggestions use the rules in the form, so the admin can see the result before saving them
  const games = context.games;
  const rankingEvents = projector.rankings;
  const eventsKey = rankingEvents.map((ranking) => `${ranking.playerId}:${ranking.setAt}`).join();
  const rulesKey = draftRules && `${draftRules.minOpponents}:${draftRules.minGames}:${draftRules.minGamesWithPoints}`;
  const result = useMemo(
    () => computeRankings({ games, rankingEvents, rules: draftRules }),
    // The projector returns new objects on each render, so the keys tell when the values change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [games, eventsKey, rulesKey],
  );

  const rows = [...result.progress.entries()]
    .map(([playerId, progress]) => ({
      playerId,
      name: context.playerName(playerId),
      progress,
      ranking: projector.getRanking(playerId),
      suggestion: result.rankings.get(playerId),
    }))
    .sort((a, b) => {
      const aTime = a.ranking?.rankedAt ?? a.suggestion?.rankedAt ?? Infinity;
      const bTime = b.ranking?.rankedAt ?? b.suggestion?.rankedAt ?? Infinity;
      return aTime - bTime || b.progress.games - a.progress.games;
    });
  const pending = rows.filter((row) => row.ranking === undefined && row.suggestion !== undefined);
  const minOpponents = draftRules ? effectiveMinOpponents(draftRules, result.progress.size) : undefined;

  async function post(event: PlayerRanked | RankingRulesSet) {
    await addEventMutation.mutateAsync(event);
  }

  async function saveRules() {
    if (!draftRules) return;
    const event: RankingRulesSet = {
      type: EventTypeEnum.RANKING_RULES_SET,
      time: Date.now(),
      stream: RANKING_RULES_STREAM,
      data: draftRules,
    };
    const validation = projector.validateSetRules(event);
    if (!validation.valid) {
      showToast("error", validation.message);
      return;
    }
    setIsPosting(true);
    try {
      await post(event);
    } finally {
      setIsPosting(false);
      queryClient.invalidateQueries();
    }
  }

  function rankEvent(playerId: string, rankedAt: number, startElo: number): PlayerRanked | undefined {
    const event: PlayerRanked = {
      type: EventTypeEnum.PLAYER_RANKED,
      time: Date.now(),
      stream: playerId,
      data: { rankedAt, startElo, source: "admin" },
    };
    const validation = projector.validateRankPlayer(
      event,
      context.eventStore.playersProjector.getPlayer(playerId) !== undefined,
    );
    if (!validation.valid) {
      showToast("error", `${context.playerName(playerId)}: ${validation.message}`);
      return undefined;
    }
    return event;
  }

  /** Posts one event at a time, so each event gets a later time than the event before it */
  async function rankPlayers(values: { playerId: string; rankedAt: number; startElo: number }[]) {
    setIsPosting(true);
    try {
      for (const value of values) {
        const event = rankEvent(value.playerId, value.rankedAt, value.startElo);
        if (!event) return;
        await post(event);
      }
      setEdit(undefined);
    } finally {
      setIsPosting(false);
      queryClient.invalidateQueries();
    }
  }

  function saveEdit() {
    if (!edit) return;
    const rankedAt = fromDatetimeLocalValue(edit.rankedAt);
    const startElo = Number(edit.startElo);
    if (rankedAt === undefined || edit.startElo.trim() === "" || !Number.isInteger(startElo)) {
      showToast("error", "Enter a time and a whole number for the start Elo");
      return;
    }
    rankPlayers([{ playerId: edit.playerId, rankedAt, startElo }]);
  }

  return (
    <div className="p-4 space-y-6">
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Ranking rules</h2>
        <p className="text-sm text-primary-text/75">
          {savedRules
            ? `Saved ${fullDateTimeString(savedRules.setAt)}: ${savedRules.minOpponents} opponents, ${savedRules.minGames} games, ${savedRules.minGamesWithPoints} games with all points.`
            : "No rules are saved. No player becomes ranked automatically."}{" "}
          No player is ranked until {MIN_RANKED_PLAYERS} players meet the rules. The rules apply only to players who are
          not ranked.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          {(
            [
              ["minOpponents", "Opponents"],
              ["minGames", "Games"],
              ["minGamesWithPoints", "Games with all points"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex flex-col text-sm">
              {label}
              <input
                type="number"
                min={0}
                className={inputClass}
                value={draft[key]}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
              />
            </label>
          ))}
          <button className={buttonClass} disabled={!draftChanged || isPosting} onClick={saveRules}>
            Save rules
          </button>
        </div>
        {draftChanged && (
          <p className="text-sm text-primary-text/75">The suggestions below use the rules in the form.</p>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Players</h2>
          <button
            className={buttonClass}
            disabled={pending.length === 0 || isPosting}
            onClick={() => {
              if (!window.confirm(`Rank ${pending.length} players with the suggested values?`)) return;
              rankPlayers(
                pending.map((row) => ({
                  playerId: row.playerId,
                  rankedAt: row.suggestion!.rankedAt,
                  startElo: row.suggestion!.startElo,
                })),
              );
            }}
          >
            Accept all ({pending.length})
          </button>
        </div>
        <p className="text-sm text-primary-text/75">
          Progress shows opponents / games / games with all points. A suggestion comes from the events that exist and
          the rules in the form. When you accept or edit, the app posts an admin event. The latest admin event for a
          player replaces all other events.
        </p>
        <div className="bg-primary-background rounded-lg w-full overflow-hidden">
          <table className="w-full text-primary-text border-collapse text-sm">
            <thead>
              <tr className="text-left">
                <th className="py-1 px-2 w-[40%]">Player</th>
                <th className="py-1 px-2 w-[1%] whitespace-nowrap">Progress</th>
                <th className="py-1 px-2 w-[30%]">Ranked</th>
                <th className="py-1 px-2 w-[1%] whitespace-nowrap text-right">Start</th>
                <th className="py-1 px-2 w-[1%]" />
              </tr>
            </thead>
            <tbody className="divide-y divide-primary-text/50">
              {rows.map((row) => {
                const isEditing = edit?.playerId === row.playerId;
                const shown = row.ranking ?? row.suggestion;
                const meets = (value: number, min: number | undefined) =>
                  min !== undefined && value >= min ? "" : "text-primary-text/50";
                return (
                  <tr key={row.playerId} className="hover:bg-secondary-background/30">
                    <td className="py-1 px-2 max-w-0">
                      <div className="truncate">{row.name}</div>
                      <div className="text-xs text-primary-text/60 truncate">
                        {row.ranking ? `Event (${row.ranking.source})` : row.suggestion ? "Suggestion" : "Not ranked"}
                      </div>
                    </td>
                    <td className="py-1 px-2 w-[1%] whitespace-nowrap">
                      <span className={meets(row.progress.opponents, minOpponents)}>{row.progress.opponents}</span>
                      {" / "}
                      <span className={meets(row.progress.games, draftRules?.minGames)}>{row.progress.games}</span>
                      {" / "}
                      <span className={meets(row.progress.gamesWithPoints, draftRules?.minGamesWithPoints)}>
                        {row.progress.gamesWithPoints}
                      </span>
                    </td>
                    {isEditing ? (
                      <>
                        <td className="py-1 px-2 max-w-0">
                          <input
                            type="datetime-local"
                            step={1}
                            className={classNames(inputClass, "w-full")}
                            value={edit.rankedAt}
                            onChange={(e) => setEdit({ ...edit, rankedAt: e.target.value })}
                          />
                        </td>
                        <td className="py-1 px-2 w-[1%] text-right">
                          <input
                            type="number"
                            className={inputClass}
                            value={edit.startElo}
                            onChange={(e) => setEdit({ ...edit, startElo: e.target.value })}
                          />
                        </td>
                        <td className="py-1 px-2 w-[1%]">
                          <div className="flex flex-col sm:flex-row gap-1">
                            <button className={buttonClass} disabled={isPosting} onClick={saveEdit}>
                              Save
                            </button>
                            <button className={buttonClass} onClick={() => setEdit(undefined)}>
                              Cancel
                            </button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="py-1 px-2 max-w-0">
                          <div className={classNames("truncate", !row.ranking && "text-primary-text/60")}>
                            {shown ? shortDateTime(shown.rankedAt) : "-"}
                          </div>
                        </td>
                        <td
                          className={classNames(
                            "py-1 px-2 w-[1%] whitespace-nowrap text-right",
                            !row.ranking && "text-primary-text/60",
                          )}
                        >
                          {shown?.startElo ?? "-"}
                        </td>
                        <td className="py-1 px-2 w-[1%]">
                          <div className="flex flex-col sm:flex-row gap-1">
                            {!row.ranking && row.suggestion && (
                              <button
                                className={buttonClass}
                                disabled={isPosting}
                                onClick={() =>
                                  rankPlayers([
                                    {
                                      playerId: row.playerId,
                                      rankedAt: row.suggestion!.rankedAt,
                                      startElo: row.suggestion!.startElo,
                                    },
                                  ])
                                }
                              >
                                Accept
                              </button>
                            )}
                            <button
                              className={buttonClass}
                              disabled={isPosting}
                              onClick={() =>
                                setEdit({
                                  playerId: row.playerId,
                                  rankedAt: toDatetimeLocalValue(shown?.rankedAt ?? Date.now()),
                                  startElo: String(shown?.startElo ?? ""),
                                })
                              }
                            >
                              Edit
                            </button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

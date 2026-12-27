import { useEffect, useRef } from "react";
import { EventTypeEnum, PlayerRanked } from "../client/client-db/event-store/event-types";
import { TennisTable } from "../client/client-db/tennis-table";
import { session } from "../services/auth";
import { useEventMutation } from "./use-event-mutation";

/**
 * Posts an auto PLAYER_RANKED event for each player who meets the latest ranking rules.
 * Every open browser can post the same event. The first auto event for a player counts,
 * and the projector ignores the others, so a failed or extra post does no harm.
 */
export function useAutoRankPlayers(tennisTable: TennisTable) {
  const attemptedRef = useRef(new Set<string>());
  const addEventMutation = useEventMutation({ suppressErrorToast: true, throwOnError: false });

  useEffect(() => {
    if (!session.isAuthenticated) return;
    const pending = tennisTable.ranking
      .getPendingRankings()
      .filter((ranking) => !attemptedRef.current.has(ranking.playerId))
      .sort((a, b) => a.rankedAt - b.rankedAt);
    if (pending.length === 0) return;

    let cancelled = false;
    const postAll = async () => {
      let lastTime = 0;
      for (const ranking of pending) {
        if (cancelled) return;
        attemptedRef.current.add(ranking.playerId);
        // The server needs a new time for each event
        lastTime = Math.max(Date.now(), lastTime + 1);
        const event: PlayerRanked = {
          type: EventTypeEnum.PLAYER_RANKED,
          time: lastTime,
          stream: ranking.playerId,
          data: { rankedAt: ranking.rankedAt, startElo: ranking.startElo, source: "auto" },
        };
        const playerExists = tennisTable.eventStore.playersProjector.getPlayer(ranking.playerId) !== undefined;
        const validation = tennisTable.eventStore.rankingProjector.validateRankPlayer(event, playerExists);
        if (!validation.valid) {
          console.error(`Auto ranking of ${ranking.playerId} failed validation: ${validation.message}`);
          continue;
        }
        try {
          await addEventMutation.mutateAsync(event);
        } catch {
          // Another browser posted first, or the server is not available. The next state tries again
          attemptedRef.current.delete(ranking.playerId);
        }
      }
    };
    postAll();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tennisTable]);
}

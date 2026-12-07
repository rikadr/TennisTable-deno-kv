import { useEffect, useState } from "react";
import { WorkerMessage } from "../client/client-db/web-worker/web-worker";
import { WrappedWinChances } from "../client/client-db/wrapped";
import { useEventDbContext } from "../wrappers/event-db-context";
import { createModernWorker } from "./create-modern-worker";

/**
 * The predicted win chance of the player before each win of the year, calculated in a web worker.
 * Undefined until the worker is done.
 */
export function useWrappedWinChancesWorker(playerId: string, year: number): WrappedWinChances | undefined {
  const context = useEventDbContext();
  const [state, setState] = useState<{ key: string; winChances: WrappedWinChances }>();
  const key = `${playerId}-${year}`;

  useEffect(() => {
    const worker = createModernWorker();
    if (!worker) {
      // Fallback: run on the main thread if workers are unavailable
      setState({ key, winChances: context.wrapped.computeWinChances(playerId, year) });
      return;
    }
    worker.addEventListener("message", (e) => {
      const message = e.data as WorkerMessage;
      if (message.type !== "wrapped-win-chances-result") return;
      setState({ key, winChances: new Map(message.data.winChances) });
      worker.terminate();
    });
    const message: WorkerMessage = {
      type: "start-wrapped-win-chances",
      data: { events: context.events, playerId, year },
    };
    worker.postMessage(message);
    return () => worker.terminate();
    // The context changes also when only the achievements change. The win chances need only the events
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context.events, playerId, year, key]);

  // The win chances of another player or year stay hidden
  return state?.key === key ? state.winChances : undefined;
}

import { useEffect, useState } from "react";
import { WorkerMessage } from "../client/client-db/web-worker/web-worker";
import { WrappedWorkerData } from "../client/client-db/wrapped";
import { useEventDbContext } from "../wrappers/event-db-context";
import { createModernWorker } from "./create-modern-worker";

/**
 * The expensive parts of the Wrapped of the player (win chances and Hall of Fame score), calculated in a web
 * worker. Undefined until the worker is done.
 */
export function useWrappedWorker(playerId: string, year: number): WrappedWorkerData | undefined {
  const context = useEventDbContext();
  const [state, setState] = useState<{ key: string; data: WrappedWorkerData }>();
  const key = `${playerId}-${year}`;

  useEffect(() => {
    const now = Date.now();
    const worker = createModernWorker();
    if (!worker) {
      // Fallback: run on the main thread if workers are unavailable
      setState({ key, data: context.wrapped.computeWorkerData(playerId, year, now) });
      return;
    }
    worker.addEventListener("message", (e) => {
      const message = e.data as WorkerMessage;
      if (message.type !== "wrapped-result") return;
      setState({ key, data: { winChances: new Map(message.data.winChances), hallOfFame: message.data.hallOfFame } });
      worker.terminate();
    });
    const message: WorkerMessage = { type: "start-wrapped", data: { events: context.events, playerId, year, now } };
    worker.postMessage(message);
    return () => worker.terminate();
    // The context changes also when only the achievements change. The worker needs only the events
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context.events, playerId, year, key]);

  // The data of another player or year stays hidden
  return state?.key === key ? state.data : undefined;
}

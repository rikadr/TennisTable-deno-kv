import type { WorkerMessage } from "../client/client-db/web-worker/web-worker";
import { getTenant } from "../client/tenant/tenant";

export const createModernWorker = () => {
  try {
    const worker = new Worker(new URL("../client/client-db/web-worker/web-worker.ts", import.meta.url), {
      type: "module",
    });
    // A worker does not share the memory of the page. The messages arrive in
    // order, so the worker knows the tenant before it starts a calculation.
    const message: WorkerMessage = { type: "set-tenant", data: { tenant: getTenant() } };
    worker.postMessage(message);
    return worker;
  } catch (error) {
    console.log("Modern syntax not supported:", error);
    return null;
  }
};

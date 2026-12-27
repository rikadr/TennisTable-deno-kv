import { Router } from "oak";
import { hasAccess } from "../auth-service/middleware.ts";
import { clearLiveGame, getLiveGame, LiveGameState, setLiveGame } from "./live-game.ts";
import type { TenantState } from "../tenant/tenant.ts";
import { webSocketClientManager } from "../web-socket/web-socket-client-manager.ts";

export function registerLiveGameRoutes(api: Router<TenantState>) {
  api.get("/live-game", async (context) => {
    const state = await getLiveGame(context.state.db);
    context.response.body = state;
  });

  api.put("/live-game", async (context) => {
    if ((await hasAccess(context, "live-game", "update")) === false) {
      context.response.status = 403;
      return;
    }

    const payload = (await context.request.body.json()) as LiveGameState;
    const updated: LiveGameState = { ...payload, updatedAt: Date.now() };
    await setLiveGame(context.state.db, updated);
    webSocketClientManager.broadcastLiveGame(context.state.tenantId);
    context.response.status = 200;
    context.response.body = updated;
  });

  api.delete("/live-game", async (context) => {
    if ((await hasAccess(context, "live-game", "update")) === false) {
      context.response.status = 403;
      return;
    }

    await clearLiveGame(context.state.db);
    webSocketClientManager.broadcastLiveGame(context.state.tenantId);
    context.response.status = 204;
  });
}

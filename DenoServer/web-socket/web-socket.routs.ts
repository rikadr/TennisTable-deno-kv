import { Router } from "oak";
import type { TenantState } from "../tenant/tenant.ts";
import { webSocketClientManager } from "./web-socket-client-manager.ts";

export function registerWebSocketRoutes(api: Router<TenantState>) {
  /**
   * Establish a web socket connection
   */
  api.get("/ws-updates", (context) => {
    webSocketClientManager.startWebSocketConnection(context);
  });

  /**
   * List the connected clients' web sockets of the tenant managed in client manager
   */
  api.get("/ws-list", (context) => {
    const clientList = webSocketClientManager.listAllClients(context.state.tenantId);
    context.response.body = clientList;
  });
}

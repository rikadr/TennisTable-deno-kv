import { EventType, EventTypeEnum } from "./event-types.ts";
import { deleteEvent, getEventsAfter, storeEvent, updateEvent } from "./event-store.ts";
import { webSocketClientManager } from "../web-socket/web-socket-client-manager.ts";
import { hasAccess } from "../auth-service/middleware.ts";
import { usesSupabase } from "../db.ts";
import type { TenantState } from "../tenant/tenant.ts";
import { Router } from "oak";

export function registerEventStoreRoutes(api: Router<TenantState>) {
  /**
   * Get all events
   */
  api.get("/events", async (context) => {
    const after = context.request.url.searchParams.get("after");
    const events = await getEventsAfter(context.state.db, after ? Number(after) : 0);
    context.response.body = events;
  });

  /**
   * Stores a new event
   */
  api.post("/event", async (context) => {
    const eventPayload = (await context.request.body.json()) as EventType;

    // Assume frontend has validated business logic for the event // TODO: Do reducer business logic backend too
    // Run zod validation??

    if (eventPayload.type === EventTypeEnum.PLAYER_DEACTIVATED) {
      if ((await hasAccess(context, "player", "deactivate")) === false) {
        context.response.status = 403;
        return;
      }
    }
    if (eventPayload.type === EventTypeEnum.PLAYER_REACTIVATED) {
      if ((await hasAccess(context, "player", "reactivate")) === false) {
        context.response.status = 403;
        return;
      }
    }
    if (eventPayload.type === EventTypeEnum.PLAYER_NAME_UPDATED) {
      if ((await hasAccess(context, "player", "update")) === false) {
        context.response.status = 403;
        return;
      }
    }
    if (eventPayload.type === EventTypeEnum.GAME_DELETED) {
      if ((await hasAccess(context, "game", "delete")) === false) {
        context.response.status = 403;
        return;
      }
    }
    if (eventPayload.type === EventTypeEnum.TOURNAMENT_CREATED) {
      if ((await hasAccess(context, "tournament", "create")) === false) {
        context.response.status = 403;
        return;
      }
    }
    if (eventPayload.type === EventTypeEnum.TOURNAMENT_UPDATED) {
      if ((await hasAccess(context, "tournament", "update")) === false) {
        context.response.status = 403;
        return;
      }
    }
    if (eventPayload.type === EventTypeEnum.TOURNAMENT_DELETED) {
      if ((await hasAccess(context, "tournament", "delete")) === false) {
        context.response.status = 403;
        return;
      }
    }
    // An automatic PLAYER_RANKED has no access check. Any client posts it when
    // a player meets the ranking rules, and the frontend counts only the first
    // one of each player. An admin PLAYER_RANKED replaces it, so it needs access.
    if (eventPayload.type === EventTypeEnum.PLAYER_RANKED && eventPayload.data.source !== "auto") {
      if ((await hasAccess(context, "ranking", "rank-player")) === false) {
        context.response.status = 403;
        return;
      }
    }
    if (eventPayload.type === EventTypeEnum.RANKING_RULES_SET) {
      if ((await hasAccess(context, "ranking", "set-rules")) === false) {
        context.response.status = 403;
        return;
      }
    }
    // TOURNAMENT_SET_PLAYER_ORDER has no access check — any authenticated
    // client can submit it because it is auto-seeded on tournament start and
    // the backend's atomic uniqueness check on event time prevents duplicates.

    await storeEvent(context.state.db, eventPayload);
    webSocketClientManager.broadcastLatestEvent(context.state.tenantId);
    context.response.status = 201;
  });

  /**
   * Update an new event. USE WITH CAUTION
   */
  api.put("/event", async (context) => {
    if ((await hasAccess(context, "event", "manage")) === false) {
      context.response.status = 403;
      return;
    }
    const eventPayload = (await context.request.body.json()) as { oldEventTime: number; updatedEvent: EventType };
    // Assume frontend has validated business logic for the event // TODO: Do reducer business logic backend too
    // Run zod validation??

    const updated = await updateEvent(context.state.db, eventPayload);
    if (updated === false) {
      context.response.status = 409;
      return;
    }
    webSocketClientManager.broadcastClearCache(context.state.tenantId);
    context.response.status = 201;
  });

  /**
   * Delete an new event. USE WITH CAUTION
   */
  api.delete("/event", async (context) => {
    if ((await hasAccess(context, "event", "manage")) === false) {
      context.response.status = 403;
      return;
    }
    const { eventTime } = (await context.request.body.json()) as { eventTime: number };
    // Assume frontend has validated business logic for the event // TODO: Do reducer business logic backend too
    // Run zod validation??

    const deleted = await deleteEvent(context.state.db, eventTime);
    if (deleted === false) {
      context.response.status = 409;
      return;
    }
    webSocketClientManager.broadcastClearCache(context.state.tenantId);
    context.response.status = 201;
  });

  /**
   * DEBUG AND DEV ONLY: -----------------------------------------------------------
   * Do not register the following routes in production
   */

  const environment = Deno.env.get("ENVIRONMENT");
  // These routes have no access check, and Supabase holds the data of all tenants.
  if (environment !== "local" || usesSupabase) {
    return;
  }
  console.log("******** Registering debug routes for event store");

  /**
   * Stores multiple new events
   */
  api.post("/events", async (context) => {
    const eventsPayload = (await context.request.body.json()) as EventType[];

    for (const event of eventsPayload) {
      await storeEvent(context.state.db, event);
    }
    webSocketClientManager.broadcastLatestEvent(context.state.tenantId);

    context.response.body = { uploadedCount: eventsPayload.length.toLocaleString() };
    context.response.status = 201;
  });

  /**
   * Delete all events
   */
  api.delete("/events", async (context) => {
    const deletedCount = await context.state.db.deleteAllEvents();
    webSocketClientManager.broadcastLatestEvent(context.state.tenantId);

    console.log(`Deleted ${deletedCount.toLocaleString()} events`);
    context.response.status = 204;
  });
}

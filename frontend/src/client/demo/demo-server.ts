import { ONE_DAY } from "../../common/time-in-ms";
import { EventType } from "../client-db/event-store/event-types";
import { storageKey } from "../tenant/tenant";
import { createDemoEvents } from "./demo-events";

const EVENTS_KEY = "demo-events";

type Saved = { createdAt: number; events: EventType[] };

/** Also in memory, for a browser that has no storage. */
let saved: Saved | undefined;

/** The events of this tab. A reload keeps the changes of the visitor. A new tab starts again. */
function load(): Saved {
  if (!saved) {
    try {
      saved = JSON.parse(sessionStorage.getItem(storageKey(EVENTS_KEY)) ?? "null") ?? undefined;
    } catch (error) {
      console.error("Failed to read the demo", error);
    }
  }
  // An old demo has no recent games.
  if (!saved || Date.now() - saved.createdAt > ONE_DAY) {
    saved = { createdAt: Date.now(), events: createDemoEvents(Date.now()) };
  }
  return saved;
}

export function getDemoEvents(after: number): EventType[] {
  return load().events.filter(({ time }) => time > after);
}

/** False when the time is not after the latest event, the same rule as on the server. */
export function addDemoEvent(event: EventType): boolean {
  const { createdAt, events } = load();
  if (event.time <= (events[events.length - 1]?.time ?? 0)) return false;
  saved = { createdAt, events: [...events, event] };
  try {
    sessionStorage.setItem(storageKey(EVENTS_KEY), JSON.stringify(saved));
  } catch (error) {
    console.error("Failed to save the demo", error);
  }
  return true;
}

export function resetDemo() {
  saved = undefined;
  sessionStorage.removeItem(storageKey(EVENTS_KEY));
}

/** Answers the requests of the demo in the browser. Nothing goes to the server. */
export async function demoFetch(...[input, init]: Parameters<typeof fetch>): Promise<Response> {
  const { pathname, searchParams } = new URL(input instanceof Request ? input.url : input);
  const route = `${init?.method ?? "GET"} ${pathname.split("/").slice(3).join("/")}`;
  switch (route) {
    case "GET events":
      return new Response(JSON.stringify(getDemoEvents(Number(searchParams.get("after")))));
    case "POST event":
      return new Response(null, { status: addDemoEvent(JSON.parse(String(init?.body))) ? 201 : 500 });
    case "GET live-game":
      return new Response(null);
    default:
      return new Response(JSON.stringify({ error: "This is not possible in the demo" }), { status: 403 });
  }
}

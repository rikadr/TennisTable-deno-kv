import { ONE_DAY } from "../../common/time-in-ms";
import { EventType } from "../client-db/event-store/event-types";
import { storageKey } from "../tenant/tenant";
import { createDemoEvents } from "./demo-events";
import { clearTrackedGame } from "../../pages/add-game/tracked-game-storage";

const EVENTS_KEY = "demo-events";

type Saved = { createdAt: number; events: EventType[] };

/** Also in memory, for a browser that has no storage. */
let saved: Saved | undefined;

/** The events of this tab. A reload keeps the changes of the visitor. A new tab starts again. */
function load(): Saved {
  if (saved) return saved;
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey(EVENTS_KEY)) ?? "null") as Saved | null;
    // An old demo has no recent games.
    if (stored && Date.now() - stored.createdAt < ONE_DAY) return (saved = stored);
  } catch (error) {
    console.error("Failed to read the demo", error);
  }

  // A tracked game from an earlier tab can have a player that only that tab had.
  clearTrackedGame();
  return save({ createdAt: Date.now(), events: createDemoEvents(Date.now()) });
}

function save(demo: Saved): Saved {
  saved = demo;
  try {
    sessionStorage.setItem(storageKey(EVENTS_KEY), JSON.stringify(demo));
  } catch (error) {
    console.error("Failed to save the demo", error);
  }
  return demo;
}

export function getDemoEvents(after: number): EventType[] {
  return load().events.filter(({ time }) => time > after);
}

/** False when the time is not after the latest event, the same rule as on the server. */
export function addDemoEvent(event: EventType): boolean {
  const { createdAt, events } = load();
  if (event.time <= (events[events.length - 1]?.time ?? 0)) return false;
  save({ createdAt, events: [...events, event] });
  return true;
}

export function resetDemo() {
  saved = undefined;
  sessionStorage.removeItem(storageKey(EVENTS_KEY));
}

/** Answers the requests of the demo in the browser. Nothing goes to the server. */
export async function demoFetch(...[input, init]: Parameters<typeof fetch>): Promise<Response> {
  const { pathname, searchParams } = new URL(typeof input === "object" && "url" in input ? input.url : input);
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

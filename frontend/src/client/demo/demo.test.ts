import { ONE_DAY } from "../../common/time-in-ms";
import { EventType, EventTypeEnum } from "../client-db/event-store/event-types";
import { TennisTable } from "../client-db/tennis-table";
import { setTenant } from "../tenant/tenant";
import { createDemoEvents } from "./demo-events";
import { apiFetch } from "../../common/http-client";
import { apiUrl } from "../tenant/tenant";
import { addDemoEvent, getDemoEvents, resetDemo } from "./demo-server";
import { DEMO_TENANT } from "./demo-tenant";

beforeEach(() => setTenant(DEMO_TENANT));
afterEach(() => {
  setTenant(DEMO_TENANT);
  resetDemo();
  setTenant(undefined);
});

describe("createDemoEvents", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  // A Sunday, a Monday before the first game, and a Wednesday
  it.each(["2026-12-27T15:00", "2027-01-04T07:00", "2027-06-16T13:00"])("makes a full office at %s", (date) => {
    const now = new Date(date).getTime();
    // A tournament also looks at the clock.
    jest.setSystemTime(now);
    const events = createDemoEvents(now);
    const times = events.map(({ time }) => time);
    expect(times).toEqual([...new Set(times)].sort((a, b) => a - b));
    expect(times[times.length - 1]).toBeLessThan(now);
    expect(times[times.length - 1]).toBeGreaterThan(now - 4 * ONE_DAY);

    const tennisTable = new TennisTable({ events });
    expect(tennisTable.leaderboard.getLeaderboard().rankedPlayers).toHaveLength(10);
    const [officeCup, secondChanceCup, championsCup] = ["office", "second-chance", "champions"].map((name) =>
      tennisTable.tournaments.getTournament(`demo-${name}-cup`),
    );
    expect(officeCup?.winner).toBeDefined();
    expect(secondChanceCup?.winner).toBeDefined();
    expect(championsCup?.startDate).toBeGreaterThan(now);
    expect(championsCup?.winner).toBeUndefined();
  });
});

describe("the events of the demo", () => {
  const player = (time: number): EventType => ({
    time,
    stream: "visitor",
    type: EventTypeEnum.PLAYER_CREATED,
    data: { name: "Visitor" },
  });

  it("keeps the changes of the visitor in this tab", () => {
    const now = Date.now();
    expect(addDemoEvent(player(now + 1))).toBe(true);
    expect(getDemoEvents(now)).toEqual([player(now + 1)]);
    expect(sessionStorage.getItem("demo:demo-events")).toContain("Visitor");
  });

  it("removes the tracked game of an earlier tab, but keeps it after a reload", () => {
    const key = "demo:tennis-table-tracked-game";
    localStorage.setItem(key, "{}");
    getDemoEvents(0);
    expect(localStorage.getItem(key)).toBeNull();

    localStorage.setItem(key, "{}");
    jest.isolateModules(() => {
      // A reload: a new module with the same sessionStorage
      const tenant = require("../tenant/tenant") as typeof import("../tenant/tenant");
      tenant.setTenant(DEMO_TENANT);
      const server = require("./demo-server") as typeof import("./demo-server");
      server.getDemoEvents(0);
    });
    expect(localStorage.getItem(key)).toBe("{}");
  });

  it("answers in the browser, and sends other offices to the server", async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock;
    // jsdom has no Response.
    global.Response = class {
      status: number;
      constructor(
        readonly body: string | null,
        init?: { status: number },
      ) {
        this.status = init?.status ?? 200;
      }
    } as unknown as typeof Response;

    const now = Date.now();
    const post = { method: "POST", body: JSON.stringify(player(now + 1)) };
    expect((await apiFetch(apiUrl("/event"), post)).status).toBe(201);
    expect((await apiFetch(apiUrl(`/events?after=${now}`))).body).toContain("Visitor");
    expect((await apiFetch(apiUrl("/image-kit-auth"))).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();

    setTenant({ ...DEMO_TENANT, slug: "optio" });
    await apiFetch(apiUrl("/events"));
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8000/t/optio/events");
  });

  it("refuses an event that is not after the latest event", () => {
    expect(addDemoEvent(player(1))).toBe(false);
    expect(getDemoEvents(0).some(({ stream }) => stream === "visitor")).toBe(false);
  });
});

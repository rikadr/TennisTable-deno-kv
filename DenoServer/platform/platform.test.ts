import { assertEquals, assertNotEquals } from "@std/assert";
import { EventTypeEnum } from "../event-store/event-types.ts";
import { request, storage } from "../test-server.ts";

const office = {
  slug: "acme",
  name: "Acme",
  title: "Acme tennis",
  favicon: "🏓",
  theme: "default",
  gameLimitForRanked: 5,
  username: "boss",
  password: "password",
};

Deno.test({
  name: "platform admin",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    let token = "";
    let id = "";
    const login = async (username: string, password: string) =>
      await request("POST", "/t/acme/user/login", { body: { username, password } });

    await t.step("the login needs the right password", async () => {
      assertEquals(
        (await request("POST", "/platform/login", { body: { username: "admin", password: "x" } })).status,
        401,
      );
      assertEquals((await request("POST", "/platform/login", { body: { username: "x", password: "x" } })).status, 401);
      const { status, body } = await request("POST", "/platform/login", {
        body: { username: "admin", password: "admin" },
      });
      assertEquals(status, 200);
      token = body.token;
    });

    await t.step("creates an office with an admin", async () => {
      const { status, body } = await request("POST", "/platform/tenants", { token, body: office });
      assertEquals(status, 201);
      id = body.tenant.id;
      assertNotEquals(id, "acme");
      assertEquals((await request("GET", "/t/acme/config")).body.title, "Acme tennis");
      assertEquals((await request("GET", "/t/acme/events")).body, []);

      const admin = (await login("boss", "password")).body.token;
      assertEquals((await request("GET", "/t/acme/user", { token: admin })).body, {
        users: [{ username: "boss", role: "admin" }],
      });
      assertEquals(
        // deno-lint-ignore no-explicit-any
        (await request("GET", "/platform/tenants", { token })).body.tenants.map((tenant: any) => tenant.slug),
        ["acme", "guest", "local"],
      );
    });

    await t.step("gives the time when an office was created, and an edit keeps it", async () => {
      const getCreatedAt = async () => (await storage.getTenantById(id))!.createdAt;
      const createdAt = await getCreatedAt();
      assertEquals(Math.abs(Date.now() - Date.parse(createdAt)) < 60_000, true);
      const body = { title: "New", createdAt: "2020-01-01" };
      assertEquals((await request("PATCH", `/platform/tenants/${id}`, { token, body })).status, 200);
      assertEquals(await getCreatedAt(), createdAt);
    });

    await t.step("gives the latest event time, players and games of each office", async () => {
      const getActivity = async () => {
        const { tenants } = (await request("GET", "/platform/tenants", { token })).body;
        return Object.fromEntries(
          // deno-lint-ignore no-explicit-any
          tenants.map((tenant: any) => [tenant.slug, [tenant.latestEventTime, tenant.playerCount, tenant.gameCount]]),
        );
      };
      const none = [null, 0, 0];
      assertEquals(await getActivity(), { acme: none, guest: none, local: none });

      const db = storage.forTenant(id);
      const player = { stream: "s", type: EventTypeEnum.PLAYER_CREATED, data: { name: "A" } } as const;
      const game = {
        stream: "g",
        type: EventTypeEnum.GAME_CREATED,
        data: { playedAt: 1, winner: "a", loser: "b" },
      } as const;
      await db.storeEvent({ ...game, time: 3000 });
      await db.storeEvent({ ...player, time: 2000 });
      await db.storeEvent({ ...player, time: 1000 });
      await db.storeEvent({ stream: "s", type: EventTypeEnum.PLAYER_DEACTIVATED, data: null, time: 2500 });
      assertEquals(await getActivity(), { acme: [3000, 2, 1], guest: none, local: none });
      await db.deleteAllEvents();
    });

    await t.step("the token of an office admin has no access", async () => {
      const admin = (await login("boss", "password")).body.token;
      for (const wrong of [admin, undefined, "x"]) {
        assertEquals((await request("GET", "/platform/tenants", { token: wrong })).status, 401);
        assertEquals((await request("POST", "/platform/tenants", { token: wrong, body: office })).status, 401);
        assertEquals((await request("PATCH", `/platform/tenants/${id}`, { token: wrong, body: office })).status, 401);
        assertEquals(
          (await request("PUT", `/platform/tenants/${id}/admin`, { token: wrong, body: office })).status,
          401,
        );
        assertEquals((await request("POST", `/platform/tenants/${id}/token`, { token: wrong })).status, 401);
      }
      assertEquals((await request("GET", "/t/acme/user", { token })).status, 401);
    });

    await t.step("refuses invalid offices", async () => {
      const create = async (changes: object) =>
        (await request("POST", "/platform/tenants", { token, body: { ...office, ...changes } })).status;
      assertEquals(await create({}), 409);
      assertEquals(await create({ slug: "platform" }), 400);
      assertEquals(await create({ slug: "No spaces" }), 400);
      assertEquals(await create({ slug: "b", name: " " }), 400);
      assertEquals(await create({ slug: "b", gameLimitForRanked: -1 }), 400);
      assertEquals(await create({ slug: "b", gameLimitForRanked: 1001 }), 400);
      assertEquals(await create({ slug: "b", password: "short" }), 400);
      assertEquals((await request("GET", "/t/b/config")).status, 404);
    });

    await t.step("changes and suspends an office at once", async () => {
      const update = (changes: object) => request("PATCH", `/platform/tenants/${id}`, { token, body: changes });

      assertEquals((await update({ name: "New name", slug: "other" })).status, 200);
      assertEquals((await request("GET", "/t/acme/config")).body.name, "New name");
      assertEquals((await update({ status: "suspended" })).status, 200);
      assertEquals((await request("GET", "/t/acme/config")).status, 403);
      assertEquals((await update({ status: "closed" })).status, 400);
      assertEquals((await update({ status: "active" })).status, 200);
      assertEquals((await request("GET", "/t/acme/config")).status, 200);
      assertEquals((await request("PATCH", "/platform/tenants/none", { token, body: office })).status, 404);
    });

    await t.step("sets a new password for an admin", async () => {
      const body = { username: "boss", password: "new-password" };
      assertEquals((await request("PUT", `/platform/tenants/${id}/admin`, { token, body })).status, 204);
      assertEquals((await login("boss", "password")).status, 401);
      assertEquals((await login("boss", "new-password")).status, 200);
    });

    await t.step("makes an existing user an admin", async () => {
      await request("POST", "/t/acme/user/sign-up", { body: { username: "player", password: "password" } });
      const body = { username: "player", password: "new-password" };
      assertEquals((await request("PUT", `/platform/tenants/${id}/admin`, { token, body })).status, 204);
      const admin = (await login("player", "new-password")).body.token;
      assertEquals((await request("GET", "/t/acme/user", { token: admin })).status, 200);
    });

    await t.step("no user of an office can have the name of the platform admin", async () => {
      const body = { username: "platform-admin", password: "password" };
      assertEquals((await request("POST", "/t/acme/user/sign-up", { body })).status, 409);
    });

    await t.step("gives a token that works as admin of only that office", async () => {
      const { body } = await request("POST", `/platform/tenants/${id}/token`, { token });
      assertEquals((await request("GET", "/t/acme/user", { token: body.token })).status, 200);
      assertEquals((await request("GET", "/t/guest/user", { token: body.token })).status, 401);
      assertEquals((await request("GET", "/platform/tenants", { token: body.token })).status, 401);
    });

    await t.step("a removed platform admin loses access at once", async () => {
      const getPlatformAdmin = storage.getPlatformAdmin;
      storage.getPlatformAdmin = () => Promise.resolve(null);
      try {
        assertEquals((await request("GET", "/platform/tenants", { token })).status, 401);
      } finally {
        storage.getPlatformAdmin = getPlatformAdmin;
      }
    });
  },
});

import { assertEquals } from "@std/assert";
import { request, storage } from "../test-server.ts";

const office = { slug: "new-office", name: "New office", username: "boss", password: "password" };
const signUp = (changes: object = {}) => request("POST", "/offices", { body: { ...office, ...changes } });

Deno.test({
  name: "sign-up of an office",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step("creates an office that works at once, with a login for its admin", async () => {
      const { status, body } = await signUp();
      assertEquals(status, 201);
      assertEquals((await request("GET", "/t/new-office/config")).body.name, "New office");
      assertEquals((await request("GET", "/t/new-office/user", { token: body.token })).status, 200);
      assertEquals((await request("GET", "/t/guest/user", { token: body.token })).status, 401);
      assertEquals((await request("GET", "/platform/tenants", { token: body.token })).status, 401);
    });

    await t.step("refuses a used or reserved name, and does not change the office", async () => {
      assertEquals((await signUp({ password: "other-password" })).status, 409);
      const login = { username: "boss", password: "password" };
      assertEquals((await request("POST", "/t/new-office/user/login", { body: login })).status, 200);

      assertEquals((await signUp({ slug: "platform" })).status, 400);
      assertEquals((await signUp({ slug: "demo" })).status, 400);
      assertEquals((await signUp({ slug: "b", password: "short" })).status, 400);
      assertEquals((await signUp({ slug: "b", username: "platform-admin" })).status, 400);
      assertEquals((await request("GET", "/t/b/config")).status, 404);
    });

    await t.step("gives the address to only one of two callers at the same time", async () => {
      const answers = await Promise.all([signUp({ slug: "same" }), signUp({ slug: "same" })]);
      assertEquals(answers.map(({ status }) => status).sort(), [201, 409]);
    });

    await t.step("lets only an admin of the office change its settings", async () => {
      const settings = { name: "Renamed", title: "T", favicon: "🎾", theme: "stealth", gameLimitForRanked: 12 };
      const path = "/t/settings-office/settings";
      const { token } = (await signUp({ slug: "settings-office" })).body;
      const other = (await signUp({ slug: "other-office" })).body.token;
      const player = { username: "player", password: "password" };
      const user = (await request("POST", "/t/settings-office/user/sign-up", { body: player })).body.token;

      assertEquals((await request("PATCH", path, { body: settings })).status, 401);
      assertEquals((await request("PATCH", path, { body: settings, token: other })).status, 401);
      assertEquals((await request("PATCH", path, { body: settings, token: user })).status, 403);
      assertEquals((await request("GET", path, { token: user })).status, 403);

      const body = { ...settings, id: "x", slug: "x", status: "suspended" };
      assertEquals((await request("PATCH", path, { body, token })).status, 200);
      assertEquals((await request("GET", path, { token })).body, settings);
      const config = await request("GET", "/t/settings-office/config");
      assertEquals(config.body, { slug: "settings-office", ...settings });
      assertEquals((await request("GET", "/t/other-office/config")).body.name, "New office");
    });

    await t.step("refuses the theme of another office, but allows the own theme and the current theme", async () => {
      const path = "/t/settings-office/settings";
      const { token } = (
        await request("POST", "/t/settings-office/user/login", {
          body: { username: "boss", password: "password" },
        })
      ).body;
      const { theme: _theme, ...others } = (await request("GET", path, { token })).body;
      const save = (theme: string) => request("PATCH", path, { body: { theme }, token });

      assertEquals((await save("optio")).status, 400);
      const tenant = await storage.getTenantBySlug("settings-office");
      await storage.updateTenant(tenant!.id, { theme: "optio" });
      // The database has a newer value than the cache.
      assertEquals((await request("GET", path, { token })).body.theme, "optio");
      assertEquals((await save("optio")).status, 200);
      assertEquals((await save("easter")).status, 200);
      assertEquals((await save("optio")).status, 400);
      assertEquals((await save("stealth")).body, { ...others, theme: "stealth" });
    });

    await t.step("leaves the address free when a step fails", async () => {
      const createTenant = storage.createTenant;
      storage.createTenant = () => Promise.reject(new Error("no connection"));
      try {
        assertEquals((await signUp({ slug: "later" })).status, 500);
      } finally {
        storage.createTenant = createTenant;
      }
      assertEquals((await signUp({ slug: "later" })).status, 201);
    });
  },
});

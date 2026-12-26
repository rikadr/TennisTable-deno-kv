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
      assertEquals((await signUp({ slug: "b", password: "short" })).status, 400);
      assertEquals((await signUp({ slug: "b", username: "platform-admin" })).status, 400);
      assertEquals((await request("GET", "/t/b/config")).status, 404);
    });

    await t.step("gives the address to only one of two callers at the same time", async () => {
      const answers = await Promise.all([signUp({ slug: "same" }), signUp({ slug: "same" })]);
      assertEquals(answers.map(({ status }) => status).sort(), [201, 409]);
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

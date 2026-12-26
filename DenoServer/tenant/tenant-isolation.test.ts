import { assertEquals } from "@std/assert";
import { SignJWT } from "jose";
import { base, dbFor, request, storage } from "../test-server.ts";

const playerEvent = (stream: string, time: number) => ({
  type: "PLAYER_CREATED",
  stream,
  time,
  data: { name: stream },
});

async function adminToken(prefix: string, tenantId: string, username: string): Promise<string> {
  const credentials = { username, password: "password" };
  await request("POST", `${prefix}/user/sign-up`, { body: credentials });
  await dbFor(tenantId).updateUser(username, { role: "admin" });
  const { body } = await request("POST", `${prefix}/user/login`, { body: credentials });
  return body.token;
}

// deno-lint-ignore no-explicit-any
const streams = (events: any[]) => events.map((event) => event.stream);

Deno.test({
  name: "tenant isolation",
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step("events stay inside their tenant", async () => {
      assertEquals((await request("POST", "/t/local/event", { body: playerEvent("a", 1000) })).status, 201);
      assertEquals((await request("POST", "/t/guest/event", { body: playerEvent("b", 1000) })).status, 201);

      assertEquals(streams((await request("GET", "/t/local/events")).body), ["a"]);
      assertEquals(streams((await request("GET", "/t/guest/events")).body), ["b"]);
    });

    await t.step("a route without a tenant gives 404", async () => {
      assertEquals((await request("GET", "/events")).status, 404);
      assertEquals((await request("POST", "/event", { body: playerEvent("c", 2000) })).status, 404);
    });

    await t.step("an unknown tenant gives 404", async () => {
      assertEquals((await request("GET", "/t/unknown/events")).status, 404);
      assertEquals((await request("POST", "/t/unknown/event", { body: playerEvent("c", 2000) })).status, 404);
    });

    await t.step("a suspended tenant gives 403", async () => {
      const getTenantBySlug = storage.getTenantBySlug;
      storage.getTenantBySlug = async (slug) => {
        const tenant = await getTenantBySlug.call(storage, "guest");
        return tenant && { ...tenant, slug, status: "suspended" };
      };
      try {
        assertEquals((await request("GET", "/t/suspended/events")).status, 403);
      } finally {
        storage.getTenantBySlug = getTenantBySlug;
      }
    });

    await t.step("the config has only public fields", async () => {
      const { body } = await request("GET", "/t/guest/config");
      assertEquals(body, {
        slug: "guest",
        name: "Guest",
        title: "Tennis🏆💔Table",
        favicon: "🏓",
        theme: "default",
        gameLimitForRanked: 5,
      });
    });

    await t.step("each tenant is its own app on a phone", async () => {
      const manifest = async (slug: string) =>
        (await request("GET", `/t/${slug}/manifest.json?site=https%3A%2F%2Fexample.com`)).body;
      const guest = await manifest("guest");
      assertEquals(guest.name, "Guest");
      assertEquals(guest.id, "https://example.com/guest/");
      assertEquals(guest.start_url, "https://example.com/guest/dashboard");
      assertEquals((await manifest("local")).id, "https://example.com/local/");

      assertEquals((await request("GET", "/t/guest/manifest.json")).status, 400);
      assertEquals((await request("GET", "/t/guest/manifest.json?site=javascript%3Aalert(1)")).status, 400);
    });

    await t.step("an admin has no access to another tenant", async () => {
      const token = await adminToken("/t/local", "local", "boss");

      assertEquals((await request("GET", "/t/local/user", { token })).status, 200);
      assertEquals((await request("GET", "/t/guest/user", { token })).status, 401);
      assertEquals((await request("DELETE", "/t/guest/event", { token, body: { eventTime: 1000 } })).status, 403);
      assertEquals((await request("PUT", "/t/guest/live-game", { token, body: {} })).status, 403);
      assertEquals(streams((await request("GET", "/t/guest/events")).body), ["b"]);
    });

    await t.step("the same username can exist in two tenants", async () => {
      const body = { username: "same", password: "password" };
      assertEquals((await request("POST", "/t/local/user/sign-up", { body })).status, 200);
      assertEquals((await request("POST", "/t/local/user/sign-up", { body })).status, 409);
      assertEquals((await request("POST", "/t/guest/user/sign-up", { body })).status, 200);
    });

    await t.step("a token without a tenant is not valid", async () => {
      const token = await new SignJWT({ username: "boss", role: "admin" })
        .setProtectedHeader({ alg: "HS256" })
        .setExpirationTime("1h")
        .sign(new TextEncoder().encode("test-secret"));

      assertEquals((await request("GET", "/t/local/user", { token })).status, 401);
    });

    await t.step("web socket messages stay inside their tenant", async () => {
      const connect = async (path: string) => {
        const messages: string[] = [];
        const socket = new WebSocket(base.replace("http", "ws") + path);
        socket.onmessage = ({ data }) => messages.push(data);
        await waitFor(() => messages.length === 2); // connection id and latest event
        return { socket, messages };
      };
      const local = await connect("/t/local/ws-updates");
      const local2 = await connect("/t/local/ws-updates");
      const guest = await connect("/t/guest/ws-updates");

      await request("POST", "/t/local/event", { body: playerEvent("d", 3000) });
      await waitFor(() => local.messages.length === 3 && local2.messages.length === 3);
      assertEquals(local.messages[2], "latest-event:3000");
      assertEquals(local2.messages[2], "latest-event:3000");

      await request("POST", "/t/guest/event", { body: playerEvent("e", 4000) });
      await waitFor(() => guest.messages.length === 3);
      assertEquals(guest.messages[2], "latest-event:4000");
      assertEquals(local.messages.length, 3);

      assertEquals((await request("GET", "/t/guest/ws-list")).body.clients.length, 1);
      assertEquals((await request("GET", "/t/local/ws-list")).body.clients.length, 2);

      for (const { socket } of [local, local2, guest]) {
        socket.close();
      }
    });
  },
});

async function waitFor(condition: () => boolean) {
  const deadline = Date.now() + 5000;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error("Timed out");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

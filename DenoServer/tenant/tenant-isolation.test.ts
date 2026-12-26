import { assertEquals } from "@std/assert";
import { SignJWT } from "jose";

const directory = await Deno.makeTempDir();
Deno.env.set("SQLITE_DIRECTORY", directory);
Deno.env.set("JWT_SECRET", "test-secret");
Deno.env.set("CLIENT", "local");
Deno.env.set("ENVIRONMENT", "test");
Deno.env.set("SUPABASE_URL", "");
Deno.env.set("SUPABASE_SECRET_KEY", "");

// The modules read the environment when they load.
const { app } = await import("../app.ts");
const { dbFor, storage } = await import("../db.ts");

const controller = new AbortController();
const port = await new Promise<number>((resolve) => {
  app.addEventListener("listen", (event) => resolve(event.port));
  app.listen({ hostname: "127.0.0.1", port: 0, signal: controller.signal });
});
const base = `http://127.0.0.1:${port}`;

addEventListener("unload", () => controller.abort());

async function request(method: string, path: string, options: { body?: unknown; token?: string } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: response.status, body };
}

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

    await t.step("the routes without a prefix serve the tenant of CLIENT", async () => {
      assertEquals(streams((await request("GET", "/events")).body), ["a"]);
      assertEquals((await request("GET", "/live-game")).status, 204);
      assertEquals((await request("GET", "/config")).status, 404);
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

    await t.step("an admin has no access to another tenant", async () => {
      const token = await adminToken("/t/local", "local", "boss");

      assertEquals((await request("GET", "/t/local/user", { token })).status, 200);
      assertEquals((await request("GET", "/user", { token })).status, 200);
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

    await t.step("a token without a tenant works only for the tenant of CLIENT", async () => {
      const token = await new SignJWT({ username: "boss", role: "admin" })
        .setProtectedHeader({ alg: "HS256" })
        .setExpirationTime("1h")
        .sign(new TextEncoder().encode("test-secret"));

      assertEquals((await request("GET", "/user", { token })).status, 200);
      assertEquals((await request("GET", "/t/guest/user", { token })).status, 401);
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
      const legacy = await connect("/ws-updates");
      const guest = await connect("/t/guest/ws-updates");

      await request("POST", "/t/local/event", { body: playerEvent("d", 3000) });
      await waitFor(() => local.messages.length === 3 && legacy.messages.length === 3);
      assertEquals(local.messages[2], "latest-event:3000");
      assertEquals(legacy.messages[2], "latest-event:3000");

      await request("POST", "/t/guest/event", { body: playerEvent("e", 4000) });
      await waitFor(() => guest.messages.length === 3);
      assertEquals(guest.messages[2], "latest-event:4000");
      assertEquals(local.messages.length, 3);

      assertEquals((await request("GET", "/t/guest/ws-list")).body.clients.length, 1);
      assertEquals((await request("GET", "/t/local/ws-list")).body.clients.length, 2);

      for (const { socket } of [local, legacy, guest]) {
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

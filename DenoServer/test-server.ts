/** Starts the app with an empty SQLite directory. Only tests import this file. */
const directory = await Deno.makeTempDir();
Deno.env.set("SQLITE_DIRECTORY", directory);
Deno.env.set("JWT_SECRET", "test-secret");
Deno.env.set("ENVIRONMENT", "test");
Deno.env.set("SUPABASE_URL", "");
Deno.env.set("SUPABASE_SECRET_KEY", "");

// The modules read the environment when they load.
const { app } = await import("./app.ts");
export const { dbFor, storage } = await import("./db.ts");

const controller = new AbortController();
const port = await new Promise<number>((resolve) => {
  app.addEventListener("listen", (event) => resolve(event.port));
  app.listen({ hostname: "127.0.0.1", port: 0, signal: controller.signal });
});
export const base = `http://127.0.0.1:${port}`;

addEventListener("unload", () => controller.abort());

export async function request(method: string, path: string, options: { body?: unknown; token?: string } = {}) {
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

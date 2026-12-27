# Backend Agent Guidelines (DenoServer)

## Core Philosophy
The backend is the "Vault". It is a **Thin Server** designed to be simple, fast, and stateless regarding business rules. It does **not** calculate match winners, Elo ratings, or statistics.

## Responsibilities
1.  **Event Storage:** Appends events to the database (SQL).
2.  **Authentication:** Handles user login and session security.
3.  **Broadcasting:** Pushes new events to connected clients via WebSockets.
4.  **Image Handling:** Proxies/manages image uploads (ImageKit).

## Architecture
- **Runtime:** Deno.
- **Framework:** Oak (Middleware framework).
- **Database:** SQL behind the `Database` interface in `db/database.ts`. Supabase
  Postgres in deployed environments, SQLite (`./data/<tenant id>.db`) locally.
- **Routes:** Organized in folders (e.g., `user/`, `event-store/`, `web-socket/`).

## Database
- **Interface:** `db/database.ts` defines every operation the server can perform.
  `Storage` finds tenants and gives a `Database` that is limited to one tenant.
  `db.ts` picks the implementation: Supabase when `SUPABASE_URL` and
  `SUPABASE_SECRET_KEY` are set, otherwise local SQLite. On Deno Deploy the
  Supabase variables are required and the server refuses to start without them.
- **Implementations:** `db/supabase.ts` and `db/sqlite.ts`. Add a method to both
  when you extend the interface.
- **Schema:** `db/schema.sql`. Scripts for the existing database are in
  `db/migrations/`. Tables: `tenants`, `platform_admins`, `events`, `users`,
  `live_game`, `key_value`.
- **Multi-tenancy:** One database serves every tenant. Every table except
  `tenants` and `platform_admins` has a `client_id` column that holds `tenants.id`, and every query
  filters on it. A query without that filter reads another office's data.

## Tenants
- Every API route of a tenant starts with `/t/:slug`. The slug finds the tenant in the
  `tenants` table.
- `tenant/tenant.ts` sets `context.state.db` and `context.state.tenantId` before
  the handler runs. Use only `context.state.db` in a handler. Use `dbFor()` only
  outside a request, for example in a cron job.
- A login token holds the tenant id. A token from another tenant is not valid.
- A broadcast needs a tenant id and goes only to the clients of that tenant.
- `POST /offices` in `tenant/offices.routes.ts` is the public sign-up of a new
  tenant. It has no limit on the number of tenants. A platform admin can suspend
  a tenant.
- `/t/:slug/settings` lets an admin of the tenant change its name, title, icon,
  theme and game limit. Only a platform admin can change the status.
- The slug of a tenant never changes. New frontend paths next to `/:slug` must be
  in `RESERVED_SLUGS` in `tenant/tenant-input.ts`.

## Platform admins
- The routes in `platform/` manage the tenants. They start with `/platform` and
  need a token of a platform admin.
- Platform admins are in the `platform_admins` table. A platform token has its
  own audience: it does not work on tenant routes, and a tenant token does not
  work on platform routes.

## Workflows

### 1. Running the Server
- **Command:** `deno task dev`
- **Flags:** Note the usage of `--unstable-cron` and
  `--unstable-broadcast-channel`.
- **Database:** Uses local SQLite unless the Supabase env vars are set.

### 2. Type Checking
- **Command:** `deno task check`
- Ensure no type errors are introduced.
- **Tests:** `deno task test`. Add a case to `tenant/tenant-isolation.test.ts`
  when you add a route that reads or writes data of a tenant.

### 3. Modifying the API
- **Routes:** Add new routes in the relevant subfolder (e.g., `user/user.routes.ts`) and register them in `app.ts`.
- **Events:** If adding new event types that the server needs to validate (rare), check `event-store/`. Generally, the server treats events as opaque payloads to store and broadcast.

## Tech Stack
- **Deno** (TypeScript).
- **Oak** (HTTP Server).
- **Supabase Postgres** (Persistence), **SQLite** locally.

## Key Files
- `server.ts`: Entry point.
- `app.ts`: Middleware and route setup.
- `tenant/tenant.ts`: Finds the tenant of each request.
- `deno.json`: Task and import definitions.
- `event-store/event-store.ts`: Logic for persisting events.
- `db.ts`: Chooses the database implementation.
- `db/database.ts`: The database interface both implementations satisfy.
- `db/schema.sql`: The Postgres schema.
- `web-socket/web-socket-client-manager.ts`: Connected clients and broadcasts.

## Broadcasting
The connected WebSocket clients live in the memory of one server instance, and
the deployment runs several. A broadcast therefore goes out over a
`BroadcastChannel` first, so every instance sends it to its own clients. A write
can land on an instance that holds no clients at all. Never assume the instance
that handles a request is the instance a client is connected to.

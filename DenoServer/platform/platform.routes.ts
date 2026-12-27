import { Context, Router } from "oak";
import { authService, PLATFORM_ADMIN_USERNAME } from "../auth-service/auth-service.ts";
import { storage } from "../db.ts";
import type { Tenant } from "../db/database.ts";
import { EventTypeEnum } from "../event-store/event-types.ts";
import { createTenant, setTenantAdmin } from "../tenant/create-tenant.ts";
import {
  answerInputErrors,
  readBody,
  readCredentials,
  readSlug,
  readStatus,
  readTenantFields,
} from "../tenant/tenant-input.ts";
import { forgetTenant } from "../tenant/tenant.ts";
import { isPlatformAdmin, loginPlatformAdmin } from "./platform-auth.ts";

/** Routes to manage the tenants. All routes except the login need a platform admin. */
export const platformApi = new Router({ prefix: "/platform" });

platformApi.use(answerInputErrors);

platformApi.post("/login", async (context) => {
  const { username, password } = await readBody(context);
  const token = await loginPlatformAdmin(String(username), String(password));
  if (!token) {
    context.response.status = 401;
    context.response.body = { error: "Username or password is incorrect" };
    return;
  }
  context.response.body = { token };
});

platformApi.get("/tenants", isPlatformAdmin, async (context) => {
  const tenants = await storage.findAllTenants();
  context.response.body = { tenants: await Promise.all(tenants.map(withActivity)) };
});

/** The counts include deactivated players and deleted games, because their events stay. */
async function withActivity(tenant: Tenant) {
  const db = storage.forTenant(tenant.id);
  const [latestEventTime, playerCount, gameCount] = await Promise.all([
    db.getLatestEventTimestamp(),
    db.countEvents(EventTypeEnum.PLAYER_CREATED),
    db.countEvents(EventTypeEnum.GAME_CREATED),
  ]);
  return { ...tenant, latestEventTime, playerCount, gameCount };
}

platformApi.post("/tenants", isPlatformAdmin, async (context) => {
  const body = await readBody(context);
  const tenant = await createTenant(readSlug(body), readTenantFields(body), readCredentials(body));
  context.response.status = 201;
  context.response.body = { tenant };
});

/** Needs only the fields that change, so that it does not undo a change of another admin. */
platformApi.patch("/tenants/:id", isPlatformAdmin, async (context) => {
  const tenant = await findTenant(context, context.params.id);
  if (!tenant) return;

  const body = { ...tenant, ...(await readBody(context)) };
  const changes = { ...readTenantFields(body), status: readStatus(body) };
  await storage.updateTenant(tenant.id, changes);
  forgetTenant(tenant.slug);
  context.response.body = { tenant: { ...tenant, ...changes } };
});

/** Creates an admin of the tenant, or gives an existing user a new password and the admin role. */
platformApi.put("/tenants/:id/admin", isPlatformAdmin, async (context) => {
  const tenant = await findTenant(context, context.params.id);
  if (!tenant) return;

  await setTenantAdmin(tenant, readCredentials(await readBody(context)));
  context.response.status = 204;
});

/** A login token for the tenant, so a platform admin can do the work of a tenant admin. */
platformApi.post("/tenants/:id/token", isPlatformAdmin, async (context) => {
  const tenant = await findTenant(context, context.params.id);
  if (!tenant) return;

  const token = await authService.createJwt(tenant.id, { username: PLATFORM_ADMIN_USERNAME, role: "admin" });
  context.response.body = { token };
});

async function findTenant(context: Context, id: string): Promise<Tenant | null> {
  const tenant = await storage.getTenantById(id);
  if (!tenant) {
    context.response.status = 404;
    context.response.body = { error: "Office not found" };
  }
  return tenant;
}

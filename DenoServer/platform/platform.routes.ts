import * as bcrypt from "bcrypt";
import { Context, Router } from "oak";
import { authService, PLATFORM_ADMIN_USERNAME } from "../auth-service/auth-service.ts";
import { dbFor, storage } from "../db.ts";
import type { Tenant } from "../db/database.ts";
import { forgetTenant } from "../tenant/tenant.ts";
import { isPlatformAdmin, loginPlatformAdmin } from "./platform-auth.ts";
import { InputError, readCredentials, readSlug, readStatus, readTenantFields } from "./tenant-input.ts";

/** Routes to manage the tenants. All routes except the login need a platform admin. */
export const platformApi = new Router({ prefix: "/platform" });

platformApi.use(async (context, next) => {
  try {
    await next();
  } catch (error) {
    if (!(error instanceof InputError)) throw error;
    context.response.status = 400;
    context.response.body = { error: error.message };
  }
});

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
  context.response.body = { tenants: await storage.findAllTenants() };
});

platformApi.post("/tenants", isPlatformAdmin, async (context) => {
  const body = await readBody(context);
  const slug = readSlug(body);
  // The id is random, so a new tenant never gets data that an old tenant left behind.
  const tenant: Tenant = { id: crypto.randomUUID(), slug, ...readTenantFields(body), status: "active" };
  const admin = readCredentials(body);

  if (await storage.getTenantBySlug(slug)) {
    context.response.status = 409;
    context.response.body = { error: "Another office has this address" };
    return;
  }

  await storage.createTenant(tenant);
  try {
    await setTenantAdmin(tenant, admin);
  } catch (error) {
    console.error("Failed to create the first admin", error);
    context.response.status = 500;
    context.response.body = { error: "The office is created, but it has no admin. Add the admin on the office." };
    return;
  }
  context.response.status = 201;
  context.response.body = { tenant };
});

platformApi.put("/tenants/:id", isPlatformAdmin, async (context) => {
  const tenant = await findTenant(context, context.params.id);
  if (!tenant) return;

  const body = await readBody(context);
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

async function readBody(context: Context): Promise<Record<string, unknown>> {
  const body = await context.request.body.json().catch(() => null);
  if (typeof body !== "object" || body === null) {
    throw new InputError("The request needs a JSON body");
  }
  return body;
}

async function findTenant(context: Context, id: string): Promise<Tenant | null> {
  const tenant = await storage.getTenantById(id);
  if (!tenant) {
    context.response.status = 404;
    context.response.body = { error: "Office not found" };
  }
  return tenant;
}

async function setTenantAdmin(tenant: Tenant, { username, password }: { username: string; password: string }) {
  const db = dbFor(tenant.id);
  const passwordHash = bcrypt.hashSync(password);
  if (await db.getUser(username)) {
    await db.updateUser(username, { password: passwordHash, role: "admin" });
  } else {
    await db.createUser(username, passwordHash, "admin");
  }
}

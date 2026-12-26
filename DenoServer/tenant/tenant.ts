import type { RouterMiddleware } from "oak";
import { dbFor, legacyTenantId, storage } from "../db.ts";
import type { Database, Tenant } from "../db/database.ts";

/** Set on every API request before the route handler runs. */
export type TenantState = {
  tenantId: string;
  /** Limited to the rows of the tenant. */
  db: Database;
  /** Undefined on the routes without the /t/:slug prefix. */
  tenant?: Tenant;
};

const CACHE_MS = 60_000;
const cache = new Map<string, { tenant: Tenant; expiresAt: number }>();

/** A change to a tenant takes up to CACHE_MS to reach all server instances. */
async function findTenant(slug: string): Promise<Tenant | null> {
  const cached = cache.get(slug);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.tenant;
  }

  const tenant = await storage.getTenantBySlug(slug);
  // Unknown slugs stay out of the cache, or any caller could fill the memory.
  if (tenant) {
    cache.set(slug, { tenant, expiresAt: Date.now() + CACHE_MS });
  } else {
    cache.delete(slug);
  }
  return tenant;
}

/** Tenant of the routes with the /t/:slug prefix. */
export const tenantFromSlug: RouterMiddleware<string, { slug?: string }, TenantState> = async (context, next) => {
  const tenant = await findTenant(context.params.slug ?? "");

  if (!tenant) {
    context.response.status = 404;
    context.response.body = { message: "Tenant not found" };
    return;
  }
  if (tenant.status !== "active") {
    context.response.status = 403;
    context.response.body = { message: "Tenant is suspended" };
    return;
  }

  context.state.tenant = tenant;
  context.state.tenantId = tenant.id;
  context.state.db = dbFor(tenant.id);
  await next();
};

/**
 * Tenant of the routes without a prefix. It does not read the tenants table, so
 * a deployment for one client works before the table exists.
 */
export const tenantFromEnv: RouterMiddleware<string, { slug?: string }, TenantState> = async (context, next) => {
  if (!legacyTenantId) {
    context.response.status = 404;
    context.response.body = { message: "Use the /t/:slug routes" };
    return;
  }

  context.state.tenantId = legacyTenantId;
  context.state.db = dbFor(legacyTenantId);
  await next();
};

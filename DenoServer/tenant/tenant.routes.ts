import type { Router } from "oak";
import { isAuthenticated, requireAuth } from "../auth-service/middleware.ts";
import { storage } from "../db.ts";
import { answerInputErrors, readBody, readTenantSettings } from "./tenant-input.ts";
import { forgetTenant, type TenantState } from "./tenant.ts";

export function registerTenantRoutes(api: Router<TenantState>) {
  /**
   * Public configuration that the frontend needs before it renders
   */
  api.get("/config", (context) => {
    const { slug, name, title, favicon, theme, gameLimitForRanked } = context.state.tenant;
    context.response.body = { slug, name, title, favicon, theme, gameLimitForRanked };
  });

  /**
   * The web app manifest, so that each tenant is its own app on a phone. All tenants
   * share one site, and the id is what makes 2 apps different.
   */
  api.get("/manifest.json", (context) => {
    const { slug, name } = context.state.tenant;
    // The site is on another origin than this server, so the URLs must be absolute.
    // A browser ignores a URL that is not on the origin of the page.
    const site = URL.parse(context.request.url.searchParams.get("site") ?? "")?.origin;
    if (!site?.startsWith("http")) {
      context.response.status = 400;
      context.response.body = { message: "The site parameter must be the origin of the frontend" };
      return;
    }
    context.response.type = "application/manifest+json";
    context.response.body = JSON.stringify({
      name,
      short_name: name,
      id: `${site}/${slug}/`,
      start_url: `${site}/${slug}/dashboard`,
      scope: `${site}/${slug}/`,
      display: "standalone",
      theme_color: "#000000",
      background_color: "#ffffff",
    });
  });

  /** Not from the cache: after a save, the form must not show old values. */
  api.get("/settings", isAuthenticated, requireAuth("settings", "read"), async (context) => {
    const { name, title, favicon, theme, gameLimitForRanked } = await loadTenant(context.state);
    context.response.body = { name, title, favicon, theme, gameLimitForRanked };
  });

  /** Needs only the fields that change, so that it does not undo a change of another admin. */
  api.patch("/settings", isAuthenticated, requireAuth("settings", "update"), answerInputErrors, async (context) => {
    const tenant = await loadTenant(context.state);
    const settings = readTenantSettings({ ...tenant, ...(await readBody(context)) }, tenant);
    await storage.updateTenant(tenant.id, settings);
    forgetTenant(tenant.slug);
    context.response.body = settings;
  });
}

async function loadTenant({ tenantId }: TenantState) {
  const tenant = await storage.getTenantById(tenantId);
  if (!tenant) throw new Error("Tenant not found");
  return tenant;
}

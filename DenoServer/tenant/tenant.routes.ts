import type { Router } from "oak";
import type { TenantState } from "./tenant.ts";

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
}

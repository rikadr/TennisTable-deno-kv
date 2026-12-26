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
}

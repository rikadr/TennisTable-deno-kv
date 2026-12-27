import { getTenant, TenantConfig } from "../tenant/tenant";

export const DEMO_SLUG = "demo";

/** An office that is only in the browser. The server does not know it, and reserves the address. */
export const DEMO_TENANT: TenantConfig = {
  slug: DEMO_SLUG,
  name: "Demo office",
  title: "Demo - Tennis🏆💔Table",
  favicon: "🏓",
  theme: "default",
  gameLimitForRanked: 5,
};

export function isDemo(): boolean {
  return getTenant()?.slug === DEMO_SLUG;
}

/** Not a storageKey: the start page belongs to no tenant. A slug has no underscore, so no tenant key can be equal. */
const RECENT_TENANTS_KEY = "recent_tenants";
const MAX_RECENT_TENANTS = 5;

export type RecentTenant = { slug: string; name: string };

function isRecentTenant(value: unknown): value is RecentTenant {
  return (
    typeof value === "object" &&
    value !== null &&
    "slug" in value &&
    typeof value.slug === "string" &&
    "name" in value &&
    typeof value.name === "string"
  );
}

/** The tenants that this browser opened, with the latest first. */
export function loadRecentTenants(): RecentTenant[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(RECENT_TENANTS_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isRecentTenant) : [];
  } catch {
    return [];
  }
}

export function saveRecentTenant({ slug, name }: RecentTenant) {
  try {
    const others = loadRecentTenants().filter((tenant) => tenant.slug !== slug);
    localStorage.setItem(RECENT_TENANTS_KEY, JSON.stringify([{ slug, name }, ...others].slice(0, MAX_RECENT_TENANTS)));
  } catch {
    // The list is only a shortcut.
  }
}

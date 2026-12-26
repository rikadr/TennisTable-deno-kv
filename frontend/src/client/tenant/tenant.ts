/** Answer of GET /t/:slug/config. */
export type TenantConfig = {
  slug: string;
  name: string;
  title: string;
  favicon: string;
  theme: string;
  gameLimitForRanked: number;
};

/**
 * The tenant that this page shows. Undefined in a build for one client
 * (REACT_APP_CLIENT is set), where the server knows the tenant.
 * A web worker has its own copy of this module, see createModernWorker.
 */
let currentTenant: TenantConfig | undefined;

export function setTenant(tenant: TenantConfig | undefined) {
  currentTenant = tenant;
}

export function getTenant(): TenantConfig | undefined {
  return currentTenant;
}

/** The first part of the path, in lower case. Undefined on the start page. */
export function slugFromPath(pathname: string): string | undefined {
  return pathname.split("/")[1]?.toLowerCase() || undefined;
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);
}

/** The part of the path that all pages of the tenant have before their route. */
export function tenantBasePath(): string {
  return currentTenant ? `/${currentTenant.slug}` : "";
}

/** The URL of an API route for the tenant. The path starts with a slash. */
export function apiUrl(path: string): string {
  const prefix = currentTenant ? `/t/${currentTenant.slug}` : "";
  return `${process.env.REACT_APP_API_BASE_URL}${prefix}${path}`;
}

/**
 * The key for localStorage and sessionStorage. All tenants share one origin, so
 * a key without the tenant gives the data of one tenant to another.
 */
export function storageKey(key: string): string {
  return currentTenant ? `${currentTenant.slug}:${key}` : key;
}

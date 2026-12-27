import { storageKey, TenantConfig } from "../../client/tenant/tenant";
import { JWT_TOKEN_NAME, parseJwt } from "../../services/auth";

export type Office = TenantConfig & {
  id: string;
  status: "active" | "suspended";
  /** ISO 8601. */
  createdAt: string;
  /** Null for an office without events. */
  latestEventTime: number | null;
  /** All players and games that were created, also the deactivated and deleted ones. */
  playerCount: number;
  gameCount: number;
};
export type OfficeFields = Omit<TenantConfig, "slug">;
export type Credentials = { username: string; password: string };

const TOKEN_KEY = "platform_token";

export class LoginNeededError extends Error {}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${process.env.REACT_APP_API_BASE_URL}/platform${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY)}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const answer = (await response.json().catch(() => null)) as { error?: string } | null;
    const message = answer?.error ?? `The request failed (${response.status})`;
    throw response.status === 401 ? new LoginNeededError(message) : new Error(message);
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

function usernameOf(token: string | null): string | undefined {
  try {
    return parseJwt(token ?? "").username;
  } catch {
    return undefined;
  }
}

function removePlatformAdminToken(key: string) {
  if (usernameOf(localStorage.getItem(key)) === "platform-admin") localStorage.removeItem(key);
}

export const platformApi = {
  hasToken: () => localStorage.getItem(TOKEN_KEY) !== null,
  /** Also logs out of the offices that the platform admin opened, but not of other logins to an office. */
  logOut() {
    localStorage.removeItem(TOKEN_KEY);
    const officeTokens = Object.keys(localStorage).filter((key) => key.endsWith(`:${JWT_TOKEN_NAME}`));
    officeTokens.forEach(removePlatformAdminToken);
  },
  /** Ends the login of the platform admin to the office, but not another login to it. */
  logOutOfOffice(slug: string) {
    removePlatformAdminToken(storageKey(JWT_TOKEN_NAME, slug));
  },

  async logIn(credentials: Credentials) {
    const { token } = await request<{ token: string }>("POST", "/login", credentials);
    localStorage.setItem(TOKEN_KEY, token);
  },
  async getOffices() {
    return (await request<{ tenants: Office[] }>("GET", "/tenants")).tenants;
  },
  createOffice(office: OfficeFields & Credentials & { slug: string }) {
    return request("POST", "/tenants", office);
  },
  updateOffice({ id, ...changes }: Pick<Office, "id"> & Partial<OfficeFields & Pick<Office, "status">>) {
    return request("PATCH", `/tenants/${id}`, changes);
  },
  setAdmin(id: string, credentials: Credentials) {
    return request<void>("PUT", `/tenants/${id}/admin`, credentials);
  },
  /** Logs in to the office as its admin. This replaces another login to that office in this browser. */
  async logInToOffice({ id, slug }: Pick<Office, "id" | "slug">) {
    const { token } = await request<{ token: string }>("POST", `/tenants/${id}/token`);
    localStorage.setItem(storageKey(JWT_TOKEN_NAME, slug), token);
  },
};

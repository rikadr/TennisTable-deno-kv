import { getClientConfig, Theme } from "../client-config/get-client-config";
import { TennisTable } from "../client-db/tennis-table";
import { session } from "../../services/auth";
import {
  apiUrl,
  isValidSlug,
  setTenant,
  slugFromPath,
  storageKey,
  tenantBasePath,
  TenantConfig,
  slugFromName,
} from "./tenant";

const optio: TenantConfig = {
  slug: "optio",
  name: "Optio from server",
  title: "Title",
  favicon: "🏓",
  theme: "optio",
  gameLimitForRanked: 12,
};

afterEach(() => {
  setTenant(undefined);
  localStorage.clear();
});

describe("tenant", () => {
  it("reads the slug from the path", () => {
    expect(slugFromPath("/")).toBeUndefined();
    expect(slugFromPath("/optio")).toBe("optio");
    expect(slugFromPath("/Optio/player/x")).toBe("optio");
  });

  it("accepts only the slugs that the database accepts", () => {
    expect(["optio", "a-b-2"].every(isValidSlug)).toBe(true);
    expect(["", "-a", "a--b", "a_b", "A", "a/b", "%"].some(isValidSlug)).toBe(false);
  });

  it("adds nothing before the tenant is known", () => {
    expect(apiUrl("/events")).toBe("http://localhost:8000/events");
    expect(tenantBasePath()).toBe("");
    expect(storageKey("key")).toBe("key");
  });

  it("puts the tenant in the API URL, the base path and the storage key", () => {
    setTenant(optio);
    expect(apiUrl("/events")).toBe("http://localhost:8000/t/optio/events");
    expect(tenantBasePath()).toBe("/optio");
    expect(storageKey("key")).toBe("optio:key");
  });

  it("does not share a login between tenants", () => {
    setTenant(optio);
    session.token = "optio-token";
    setTenant({ ...optio, slug: "skimore" });
    expect(session.token).toBeUndefined();
    setTenant(optio);
    expect(session.token).toBe("optio-token");
  });

  it("uses the server configuration and the game limit in the calculations", () => {
    setTenant(optio);
    expect(getClientConfig()).toMatchObject({
      id: "optio",
      name: "Optio from server",
      theme: Theme.CLIENT_OPTIO,
      gameLimitForRanked: 12,
    });
    expect(new TennisTable({ events: [] }).client.gameLimitForRanked).toBe(12);
  });

  it("does not keep a game limit override", () => {
    setTenant(optio);
    new TennisTable({ events: [], gameLimitForRankedOverride: 1 });
    expect(getClientConfig().gameLimitForRanked).toBe(12);
  });

  it("gives a new tenant the guest look and the default theme when its theme is not known", () => {
    setTenant({ ...optio, slug: "new-office", theme: "unknown" });
    const config = getClientConfig();
    expect(config.theme).toBe(Theme.DEFAULT);
    expect(config.logo).toBeDefined();
    expect(config.snow).toBe(false);
  });
});

it.each([
  ["Blåbær Øl AS", "blabaer-ol-as"],
  ["  Café & Co. ", "cafe-co"],
  ["🏓", ""],
])("makes the address of the office %s", (name, slug) => {
  expect(slugFromName(name)).toBe(slug);
});

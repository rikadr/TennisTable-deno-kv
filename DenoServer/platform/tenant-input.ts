import type { Tenant } from "../db/database.ts";

export class InputError extends Error {}

/** Paths of the frontend and names that can become paths later. */
const RESERVED_SLUGS = new Set([
  "about",
  "admin",
  "api",
  "app",
  "assets",
  "help",
  "local",
  "log-in",
  "login",
  "platform",
  "sign-up",
  "signup",
  "static",
  "support",
  "t",
  "www",
]);

type Input = Record<string, unknown>;

export function readSlug({ slug }: Input): string {
  if (typeof slug !== "string" || slug.length > 40 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    throw new InputError("The address can only have lower case letters, numbers and single hyphens");
  }
  if (RESERVED_SLUGS.has(slug)) {
    throw new InputError("This address is reserved");
  }
  return slug;
}

export function readTenantFields(input: Input): Omit<Tenant, "id" | "slug" | "status"> {
  const { gameLimitForRanked } = input;
  if (typeof gameLimitForRanked !== "number" || !Number.isInteger(gameLimitForRanked) || gameLimitForRanked < 0 || gameLimitForRanked > 1000) {
    throw new InputError("The game limit must be a whole number from 0 to 1000");
  }
  return {
    name: readText(input, "name"),
    title: readText(input, "title"),
    favicon: readText(input, "favicon"),
    theme: readText(input, "theme"),
    gameLimitForRanked,
  };
}

export function readStatus({ status }: Input): Tenant["status"] {
  if (status !== "active" && status !== "suspended") {
    throw new InputError("The status must be active or suspended");
  }
  return status;
}

export function readCredentials(input: Input): { username: string; password: string } {
  const { password } = input;
  if (typeof password !== "string" || password.length < 8) {
    throw new InputError("The password must have 8 characters or more");
  }
  return { username: readText(input, "username"), password };
}

function readText(input: Input, key: string): string {
  const value = input[key];
  if (typeof value !== "string" || !value.trim() || value.length > 100) {
    throw new InputError(`The ${key} must have 1 to 100 characters`);
  }
  return value.trim();
}

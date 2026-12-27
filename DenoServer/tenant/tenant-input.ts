import type { Context, Middleware } from "oak";
import { PLATFORM_ADMIN_USERNAME } from "../auth-service/auth-service.ts";
import type { Tenant } from "../db/database.ts";

/** An error that the caller can correct. The answer has the message. */
export class InputError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 409 = 400,
  ) {
    super(message);
  }
}

export const answerInputErrors: Middleware = async (context, next) => {
  try {
    await next();
  } catch (error) {
    if (!(error instanceof InputError)) throw error;
    context.response.status = error.status;
    context.response.body = { error: error.message };
  }
};

/** Paths of the frontend and names that can become paths later. */
const RESERVED_SLUGS = new Set([
  "about",
  "admin",
  "api",
  "app",
  "assets",
  // The demo runs in the browser, and needs no office on the server.
  "demo",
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

/** Each of the other themes belongs to the office that has the theme name as its slug. */
const GENERAL_THEMES = ["default", "halloween", "easter", "stealth"];

type Input = Record<string, unknown>;

export async function readBody(context: Context): Promise<Input> {
  const body = await context.request.body.json().catch(() => null);
  if (typeof body !== "object" || body === null) {
    throw new InputError("The request needs a JSON body");
  }
  return body;
}

export function readSlug({ slug }: Input): string {
  if (typeof slug !== "string" || slug.length > 40 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    throw new InputError("The address can only have lower case letters, numbers and single hyphens");
  }
  if (RESERVED_SLUGS.has(slug)) {
    throw new InputError("This address is reserved");
  }
  return slug;
}

export function readTenantFields(input: Input): Omit<Tenant, "id" | "slug" | "status" | "createdAt"> {
  const { gameLimitForRanked } = input;
  if (
    typeof gameLimitForRanked !== "number" ||
    !Number.isInteger(gameLimitForRanked) ||
    gameLimitForRanked < 0 ||
    gameLimitForRanked > 1000
  ) {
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

/** The fields that an admin of the tenant can change. */
export function readTenantSettings(input: Input, current: Tenant): ReturnType<typeof readTenantFields> {
  const fields = readTenantFields(input);
  if (![...GENERAL_THEMES, current.slug, current.theme].includes(fields.theme)) {
    throw new InputError("This theme is not available");
  }
  return fields;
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
  const username = readText(input, "username");
  if (username === PLATFORM_ADMIN_USERNAME) {
    throw new InputError("This username is reserved");
  }
  return { username, password };
}

export function readText(input: Input, key: string): string {
  const value = input[key];
  if (typeof value !== "string" || !value.trim() || value.length > 100) {
    throw new InputError(`The ${key} must have 1 to 100 characters`);
  }
  return value.trim();
}

import * as bcrypt from "bcrypt";
import { jwtVerify, SignJWT } from "jose";
import type { Middleware } from "oak";
import { JWT_SECRET } from "../auth-service/auth-service.ts";
import { storage } from "../db.ts";

/** Different from the audience of the tenant tokens, so one kind never works as the other. */
const AUDIENCE = "tennis-table-platform";

export async function loginPlatformAdmin(username: string, password: string): Promise<string | null> {
  const admin = await storage.getPlatformAdmin(username);
  // async compare is not available in Deno Deploy
  if (!admin || !bcrypt.compareSync(password, admin.password)) {
    return null;
  }

  return await new SignJWT({ username })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setAudience(AUDIENCE)
    .setExpirationTime("24h")
    .sign(JWT_SECRET);
}

export const isPlatformAdmin: Middleware = async (context, next) => {
  if (!(await hasValidToken(context.request.headers.get("Authorization")))) {
    context.response.status = 401;
    context.response.body = { error: "Log in as a platform admin" };
    return;
  }
  await next();
};

async function hasValidToken(authorization: string | null): Promise<boolean> {
  let username: string;
  try {
    const token = authorization?.split(" ")[1] ?? "";
    const { payload } = await jwtVerify<{ username: string }>(token, JWT_SECRET, { audience: AUDIENCE });
    username = payload.username;
  } catch {
    return false;
  }
  // A removed platform admin loses access to these routes at once.
  return (await storage.getPlatformAdmin(username)) !== null;
}

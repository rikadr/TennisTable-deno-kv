import * as bcrypt from "bcrypt";
import { User } from "../user/user.store.ts";
import { SignJWT } from "jose";
import * as userStore from "../user/user.store.ts";
import { Auth } from "./auth-handler.ts";
import { Context } from "oak";
import type { Database } from "../db/database.ts";
import type { TenantState } from "../tenant/tenant.ts";

export type SessionUser = {
  username: string;
  role: string;
};

export type ContextState = TenantState & {
  user?: SessionUser;
  auth?: Auth;
};

export type OptioPongContext = Context<ContextState>;

/** The name of a platform admin in a tenant. No user of a tenant can have it. */
export const PLATFORM_ADMIN_USERNAME = "platform-admin";

export const JWT_SECRET = new TextEncoder().encode(Deno.env.get("JWT_SECRET"));

async function createJwt(tenantId: string, user: SessionUser): Promise<string> {
  return await new SignJWT({ tenantId, username: user.username, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer("tennis-table")
    .setAudience("tennis-table")
    .setExpirationTime("24h")
    .sign(JWT_SECRET);
}

function getUserFromRequest(context: OptioPongContext): SessionUser {
  const user = context.state.user;
  if (!user) {
    throw new Error("User not found");
  }

  return user;
}

async function signUp({ db, tenantId }: TenantState, username: string, password: string): Promise<{ token: string }> {
  const foundUser = await userStore.getUser(db, username);
  if (foundUser || username === PLATFORM_ADMIN_USERNAME) {
    throw new Error("User already exists");
  }

  // async hash not avaiable in deno deploy
  const encryptedPassword = bcrypt.hashSync(password);

  const user = await userStore.createUser(db, username, encryptedPassword, "user");

  return { token: await createJwt(tenantId, user) };
}

async function login({ db, tenantId }: TenantState, username: string, password: string): Promise<{ token: string }> {
  const user = await userStore.getUser(db, username);

  if (!user) {
    throw new Error("Username or password is incorrect");
  }

  const passwordMatch = await bcrypt.compareSync(password, user.password);

  if (!passwordMatch) {
    throw new Error("Username or password is incorrect");
  }

  const token = await createJwt(tenantId, user);

  return { token };
}

async function getAllUsers(db: Database): Promise<Omit<User, "password">[]> {
  return await userStore.findAll(db);
}

async function setRole(
  db: Database,
  options: { role: string; username: string },
): Promise<Omit<User, "password">> {
  await userStore.update(db, options.username, { role: options.role });
  const user = await userStore.getUser(db, options.username);
  if (!user) {
    throw new Error("User not found");
  }
  const { password: _password, ...safeUser } = user;
  return safeUser;
}

async function deleteUser(db: Database, username: string): Promise<void> {
  await userStore.remove(db, username);
}

export const authService = {
  getUserFromRequest,
  getAllUsers,
  deleteUser,
  createJwt,
  signUp,
  setRole,
  login,
};

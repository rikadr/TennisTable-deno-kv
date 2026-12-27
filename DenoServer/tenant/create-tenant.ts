import * as bcrypt from "bcrypt";
import { dbFor, storage } from "../db.ts";
import type { Tenant } from "../db/database.ts";
import { InputError } from "./tenant-input.ts";

type Credentials = { username: string; password: string };

export async function createTenant(
  slug: string,
  fields: Omit<Tenant, "id" | "slug" | "status" | "createdAt">,
  admin: Credentials,
): Promise<Tenant> {
  await refuseUsedSlug(slug);

  // The id is random, so a new tenant never gets data that an old tenant left behind.
  const tenant: Tenant = {
    id: crypto.randomUUID(),
    slug,
    ...fields,
    status: "active",
    createdAt: new Date().toISOString(),
  };
  // The admin first: if a step fails, the address is still free and the caller can try again.
  await setTenantAdmin(tenant, admin);
  try {
    await storage.createTenant(tenant);
  } catch (error) {
    // Another caller can take the address after the first check.
    await refuseUsedSlug(slug);
    throw error;
  }
  return tenant;
}

async function refuseUsedSlug(slug: string) {
  if (await storage.getTenantBySlug(slug)) {
    throw new InputError("Another office has this address", 409);
  }
}

/** Creates an admin of the tenant, or gives an existing user a new password and the admin role. */
export async function setTenantAdmin(tenant: Tenant, { username, password }: Credentials) {
  const db = dbFor(tenant.id);
  const passwordHash = bcrypt.hashSync(password);
  if (await db.getUser(username)) {
    await db.updateUser(username, { password: passwordHash, role: "admin" });
  } else {
    await db.createUser(username, passwordHash, "admin");
  }
}

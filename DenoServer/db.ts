import { SupabaseStorage } from "./db/supabase.ts";
import type { Database, Storage } from "./db/database.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const supabaseKey = Deno.env.get("SUPABASE_SECRET_KEY");
export const usesSupabase = Boolean(supabaseUrl && supabaseKey);

/**
 * Tenant of the routes without the /t/:slug prefix. The frontends that are
 * built for one client use those routes. Undefined on a server that only serves
 * the tenant routes.
 */
export const legacyTenantId: string | undefined = Deno.env.get("CLIENT") || (usesSupabase ? undefined : "local");

async function createStorage(): Promise<Storage> {
  if (supabaseUrl && supabaseKey) {
    console.log(`Using Supabase Postgres database (routes without a tenant use: ${legacyTenantId ?? "none"})`);
    return new SupabaseStorage(supabaseUrl, supabaseKey);
  }

  if (Deno.env.get("DENO_DEPLOYMENT_ID")) {
    throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY must be set on Deno Deploy");
  }

  console.log("Using local SQLite databases");
  const { SqliteStorage } = await import("./db/sqlite.ts");
  return new SqliteStorage(Deno.env.get("SQLITE_DIRECTORY") || "./data");
}

export const storage: Storage = await createStorage();

export function dbFor(tenantId: string): Database {
  return storage.forTenant(tenantId);
}

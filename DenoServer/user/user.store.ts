import type { Database } from "../db/database.ts";

export type User = { username: string; password: string; role: string };

export async function createUser(db: Database, username: string, password: string, role: string) {
  return db.createUser(username, password, role);
}

export async function getUser(db: Database, username: string): Promise<User | null> {
  return db.getUser(username);
}

export async function remove(db: Database, username: string) {
  await db.deleteUser(username);
}

export async function update(db: Database, username: string, data: Partial<Omit<User, "username">>) {
  await db.updateUser(username, data);
}

export async function findAll(db: Database): Promise<Omit<User, "password">[]> {
  return db.findAllUsers();
}

import type { Database, LiveGameState } from "../db/database.ts";

export type { SetPoint, LiveGameState } from "../db/database.ts";

export async function getLiveGame(db: Database): Promise<LiveGameState | null> {
  return db.getLiveGame();
}

export async function setLiveGame(db: Database, state: LiveGameState): Promise<void> {
  await db.setLiveGame(state);
}

export async function clearLiveGame(db: Database): Promise<void> {
  await db.clearLiveGame();
}

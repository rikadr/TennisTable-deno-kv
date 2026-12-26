import type { Database } from "../db/database.ts";
import { EventType } from "./event-types.ts";

export async function storeEvent(db: Database, event: EventType) {
  const latest = await db.getLatestEventTimestamp();
  if (latest && event.time <= latest) {
    console.error(`Event time ${event.time} is not after the latest event time ${latest}`);
    throw new Error();
  }

  await db.storeEvent(event);
}

export async function deleteEvent(db: Database, time: number): Promise<boolean> {
  return db.deleteEvent(time);
}

export async function updateEvent(
  db: Database,
  { oldEventTime, updatedEvent }: { oldEventTime: number; updatedEvent: EventType },
): Promise<boolean> {
  return db.updateEvent(oldEventTime, updatedEvent);
}

export async function getEventsAfter(db: Database, time: number): Promise<EventType[]> {
  return db.getEventsAfter(time);
}

export async function getLatestEventTimestamp(db: Database): Promise<number | null> {
  return db.getLatestEventTimestamp();
}

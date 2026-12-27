import { Office } from "./platform-api";

/** The key is also the text in the dropdown. The default is the first one. */
const COMPARE: Record<string, (a: Office, b: Office) => number> = {
  "Last activity": (a, b) => (b.latestEventTime ?? 0) - (a.latestEventTime ?? 0),
  Oldest: (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
  Newest: (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  Players: (a, b) => b.playerCount - a.playerCount,
  Games: (a, b) => b.gameCount - a.gameCount,
  Name: () => 0,
};

export const OFFICE_SORTS = Object.keys(COMPARE);

/** Equal offices are in the order of their names. */
export function sortOffices(offices: Office[], sort: string): Office[] {
  return [...offices].sort((a, b) => COMPARE[sort](a, b) || a.name.localeCompare(b.name));
}

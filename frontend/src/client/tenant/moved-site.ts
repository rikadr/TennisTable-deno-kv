import { ONE_DAY } from "../../common/time-in-ms";
import { loadTrackedGame } from "../../pages/add-game/tracked-game-storage";

/**
 * The address of this page on the shared site. The old site of an office sets
 * REACT_APP_REDIRECT_TO to its new address, for example https://example.com/optio.
 * Undefined when the page must not redirect.
 */
export function newAddress(target: string | undefined, location: Location): string | undefined {
  if (!target) return undefined;
  try {
    const base = new URL(target);
    // A site that redirects to itself never stops.
    if (base.origin === location.origin) return undefined;
    return base.href.replace(/\/$/, "") + location.pathname + location.search + location.hash;
  } catch {
    console.error(`REACT_APP_REDIRECT_TO is not a full URL: ${target}`);
    return undefined;
  }
}

/**
 * A tracked game is only in the storage of the old site, so a redirect loses its
 * points. A game older than one day is abandoned, and must not stop the move.
 */
export function hasGameInProgress(now = Date.now()): boolean {
  const game = loadTrackedGame();
  return game !== null && now - game.startedAt < ONE_DAY;
}

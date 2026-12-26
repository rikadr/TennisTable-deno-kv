import { ONE_DAY } from "../../common/time-in-ms";
import { clearTrackedGame, saveTrackedGame } from "../../pages/add-game/tracked-game-storage";
import { hasGameInProgress, newAddress } from "./moved-site";

const at = (url: string) => new URL(url) as unknown as Location;
const OLD = "https://old.example/player/abc?tab=games#top";

describe("newAddress", () => {
  it("keeps the page, the query and the hash", () => {
    const expected = "https://new.example/optio/player/abc?tab=games#top";
    expect(newAddress("https://new.example/optio", at(OLD))).toBe(expected);
    expect(newAddress("https://new.example/optio/", at(OLD))).toBe(expected);
  });

  it("does not redirect without a target, to its own site, or to a wrong value", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    expect(newAddress(undefined, at(OLD))).toBeUndefined();
    expect(newAddress("", at(OLD))).toBeUndefined();
    expect(newAddress("https://old.example/optio", at(OLD))).toBeUndefined();
    expect(newAddress("new.example/optio", at(OLD))).toBeUndefined();
  });
});

it("finds a game in progress, but not an abandoned game", () => {
  expect(hasGameInProgress()).toBe(false);
  saveTrackedGame({
    player1: "a",
    player2: "b",
    matchData: { setsWon: { player1: 0, player2: 0 }, setPoints: [], trackedSets: [], firstServers: [], badSides: [] },
    currentSetScore: { player1: 0, player2: 0 },
    currentTrackedSet: { sequence: "", pointTimes: [] },
    firstServer: 1,
    badSide: null,
    startedAt: 1000,
    corrections: 0,
    pendingSave: null,
  });
  expect(hasGameInProgress(1000 + ONE_DAY - 1)).toBe(true);
  expect(hasGameInProgress(1000 + ONE_DAY)).toBe(false);
  clearTrackedGame();
});

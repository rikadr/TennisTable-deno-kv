import { newAddress } from "./moved-site";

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

import { slugFromInput } from "./open-office";

it.each([
  ["optio", "optio"],
  [" /Optio ", "optio"],
  ["officepong.vercel.app/optio", "optio"],
  ["https://officepong.vercel.app/optio/dashboard?tab=1", "optio"],
  ["http://localhost:3000/optio?a", "optio"],
  ["https://officepong.vercel.app", ""],
  ["", ""],
])("reads the office from %p", (input, slug) => {
  expect(slugFromInput(input)).toBe(slug);
});

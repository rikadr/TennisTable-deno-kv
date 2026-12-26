import { render, waitFor } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { setTenant } from "../client/tenant/tenant";
import { HelmetSetter } from "./helmet";

afterEach(() => setTenant(undefined));

it("adds the manifest and the app name of the office", async () => {
  setTenant({ slug: "acme", name: "Acme", title: "T", favicon: "🏓", theme: "default", gameLimitForRanked: 5 });
  render(
    <HelmetProvider>
      <HelmetSetter />
    </HelmetProvider>,
  );
  const attribute = (selector: string, name: string) =>
    // The tags are in the head, which Testing Library does not search.
    // eslint-disable-next-line testing-library/no-node-access
    document.head.querySelector(selector)?.getAttribute(name);

  await waitFor(() =>
    expect(attribute('link[rel="manifest"]', "href")).toBe(
      "http://localhost:8000/t/acme/manifest.json?site=http%3A%2F%2Flocalhost",
    ),
  );
  expect(attribute('meta[name="apple-mobile-web-app-title"]', "content")).toBe("Acme");
});

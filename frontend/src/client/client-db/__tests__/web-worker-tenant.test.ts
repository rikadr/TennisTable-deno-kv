import "../web-worker/web-worker";
import { getTenant, setTenant } from "../../tenant/tenant";
import { TennisTable } from "../tennis-table";

it("calculates with the tenant that the page sends", () => {
  const tenant = { slug: "optio", name: "Optio", title: "", favicon: "", theme: "optio", gameLimitForRanked: 12 };

  window.dispatchEvent(new MessageEvent("message", { data: { type: "set-tenant", data: { tenant } } }));

  expect(getTenant()).toEqual(tenant);
  expect(new TennisTable({ events: [] }).client.id).toBe("optio");
  setTenant(undefined);
});

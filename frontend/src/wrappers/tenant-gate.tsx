import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { DEMO_SLUG, DEMO_TENANT } from "../client/demo/demo-tenant";
import { loadRecentTenants, saveRecentTenant } from "../client/tenant/recent-tenants";
import { isValidSlug, setTenant, slugFromPath, TenantConfig } from "../client/tenant/tenant";
import { PingPongLoader } from "../common/ping-loader";
import { queryClient } from "../common/query-client";
import { ONE_MINUTE, ONE_SECOND } from "../common/time-in-ms";
import { LandingPage } from "../pages/landing/landing-page";
import { NoOfficePage } from "../pages/landing/no-office-page";

type TenantResult = { status: "ok"; tenant: TenantConfig } | { status: "not-found" } | { status: "suspended" };

async function loadTenant(slug: string): Promise<TenantResult> {
  if (!isValidSlug(slug)) return { status: "not-found" };
  if (slug === DEMO_SLUG) {
    setTenant(DEMO_TENANT);
    return { status: "ok", tenant: DEMO_TENANT };
  }

  const response = await fetch(`${process.env.REACT_APP_API_BASE_URL}/t/${slug}/config`);
  if (response.status === 404) return { status: "not-found" };
  if (response.status === 403) return { status: "suspended" };
  if (!response.ok) throw new Error(`HTTP error ${response.status}`);

  const tenant = (await response.json()) as TenantConfig;
  // Before the children render: they read the tenant synchronously.
  setTenant(tenant);
  return { status: "ok", tenant };
}

/** Finds the tenant from the URL before the app renders. */
export const TenantGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const slug = slugFromPath(window.location.pathname);
  if (!slug) {
    // A phone app from before each office had its own app always starts here.
    const isInstalledApp = new URLSearchParams(window.location.search).has("installed");
    const latest = isInstalledApp ? loadRecentTenants()[0] : undefined;
    if (!latest) return <LandingPage />;
    window.history.replaceState(null, "", `/${latest.slug}`);
    return <TenantLoader slug={latest.slug}>{children}</TenantLoader>;
  }

  return <TenantLoader slug={slug}>{children}</TenantLoader>;
};

const TenantLoader: React.FC<{ slug: string; children: React.ReactNode }> = ({ slug, children }) => {
  const { data, errorUpdateCount } = useQuery(
    {
      queryKey: ["tenant", slug],
      queryFn: () => loadTenant(slug),
      staleTime: Infinity,
      gcTime: Infinity,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      // Nobody operates the TV overlay, so it must recover from a failed load without
      // a click. The built-in retry stops in a background tab, but the interval does not.
      retry: false,
      networkMode: "always",
      refetchInterval: ({ state }) => {
        if (state.status === "error") return 3 * ONE_SECOND;
        // An office can be active again, and a proxy can answer 404 during a deployment.
        return state.data && state.data.status !== "ok" ? ONE_MINUTE : false;
      },
      refetchIntervalInBackground: true,
    },
    queryClient,
  );

  useEffect(() => {
    if (data?.status === "ok" && slug !== DEMO_SLUG) saveRecentTenant(data.tenant);
  }, [data, slug]);

  if (data?.status === "ok") return children;
  if (data?.status === "not-found") {
    return <NoOfficePage message={`There is no office with the address /${slug}.`} />;
  }
  if (data?.status === "suspended") {
    return <NoOfficePage message="This office is not active at the moment." />;
  }
  // Not isError: that is false again while a new try is in progress.
  if (errorUpdateCount > 0) {
    return <NoOfficePage message="Could not connect to the server. The page tries again every few seconds." />;
  }
  return (
    <div className="w-full h-screen flex items-center justify-center bg-primary-background">
      <PingPongLoader />
    </div>
  );
};

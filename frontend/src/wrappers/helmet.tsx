import React from "react";
import { Helmet } from "react-helmet-async";
import { getClientConfig } from "../client/client-config/get-client-config";
import { isDemo } from "../client/demo/demo-tenant";
import { apiUrl, getTenant } from "../client/tenant/tenant";

export const HelmetSetter: React.FC = () => {
  const { title, favicon } = getClientConfig();
  const tenant = getTenant();
  return (
    <Helmet>
      <title>{title}</title>
      <link
        rel="icon"
        href={`data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox='0 0 100 100'><text y='.9em' font-size='90'>${favicon}</text></svg>`}
      />
      {/* The app on the home screen of a phone. Each office is its own app. */}
      {tenant && <meta name="apple-mobile-web-app-title" content={tenant.name} />}
      {tenant && !isDemo() && (
        <link rel="manifest" href={apiUrl(`/manifest.json?site=${encodeURIComponent(window.location.origin)}`)} />
      )}
    </Helmet>
  );
};

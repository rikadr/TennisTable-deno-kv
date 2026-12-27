import { useState } from "react";
import { loadRecentTenants } from "../../client/tenant/recent-tenants";
import { isValidSlug } from "../../client/tenant/tenant";
import { CreateOffice } from "./create-office";

/** The start page of the shared app. It is outside the router, because the router needs a tenant. */
export const LandingPage: React.FC<{ message?: string }> = ({ message }) => {
  const [recentTenants] = useState(loadRecentTenants);
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string>();

  const openOffice = (event: React.FormEvent) => {
    event.preventDefault();
    const slug = address.trim().toLowerCase().replace(/^\//, "");
    if (!isValidSlug(slug)) {
      setError("Use only letters, numbers and hyphens.");
      return;
    }
    window.location.assign(`/${slug}`);
  };

  return (
    <main className="min-h-svh flex flex-col items-center justify-center gap-8 px-4 py-12 bg-primary-background text-primary-text">
      <div className="text-center">
        <h1 className="text-3xl xs:text-4xl font-bold">Tennis🏆💔Table</h1>
        <p className="mt-2 opacity-70">The table tennis leaderboard for your office</p>
      </div>

      {message && (
        <p
          role="alert"
          className="max-w-sm rounded-lg bg-secondary-background text-secondary-text px-4 py-3 text-center"
        >
          {message}
        </p>
      )}

      {recentTenants.length > 0 && (
        <nav aria-label="Your offices" className="w-full max-w-sm flex flex-col gap-2">
          <h2 className="font-semibold">Your offices</h2>
          {recentTenants.map(({ slug, name }) => (
            <a
              key={slug}
              href={`/${slug}`}
              className="flex justify-between rounded-lg px-4 py-3 bg-secondary-background text-secondary-text hover:opacity-80"
            >
              <span className="font-semibold">{name}</span>
              <span className="opacity-70">/{slug}</span>
            </a>
          ))}
        </nav>
      )}

      <form onSubmit={openOffice} className="w-full max-w-sm flex flex-col gap-2">
        <label htmlFor="office-address" className="font-semibold">
          Address of your office
        </label>
        <div className="flex gap-2">
          <input
            id="office-address"
            value={address}
            onChange={(event) => {
              setAddress(event.target.value);
              setError(undefined);
            }}
            placeholder="your-office"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="min-w-0 grow rounded-lg px-4 py-3 text-black bg-white ring-1 ring-gray-300"
          />
          <button
            type="submit"
            className="rounded-lg px-6 py-3 font-semibold bg-tertiary-background text-tertiary-text hover:opacity-80"
          >
            Open
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>

      <CreateOffice />
    </main>
  );
};

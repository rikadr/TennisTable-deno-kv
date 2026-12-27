import { useState } from "react";
import { loadRecentTenants } from "../../client/tenant/recent-tenants";
import { isValidSlug } from "../../client/tenant/tenant";
import { inputClass } from "../../common/form-field";

/** Opens an office from its address. */
export const OpenOfficeForm: React.FC = () => {
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string>();

  const openOffice = (event: React.FormEvent) => {
    event.preventDefault();
    // Also a full link, for example "officepong.vercel.app/optio/dashboard".
    const path = address
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(window.location.host, "");
    const slug = path.replace(/^\//, "").split("/")[0];
    if (!isValidSlug(slug)) {
      setError("Use only letters, numbers and hyphens.");
      return;
    }
    window.location.assign(`/${slug}`);
  };

  return (
    <form onSubmit={openOffice} className="flex flex-col gap-2">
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
          className={inputClass}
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
  );
};

/** The offices that this browser opened. Shows nothing for a new visitor. */
export const YourOffices: React.FC<{ className?: string }> = ({ className }) => {
  const [recentTenants] = useState(loadRecentTenants);
  if (recentTenants.length === 0) return null;
  return (
    <nav aria-label="Your offices" className={className}>
      <h2 className="font-semibold">Your offices</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {recentTenants.map(({ slug, name }) => (
          <a
            key={slug}
            href={`/${slug}`}
            className="rounded-lg px-4 py-3 font-semibold bg-secondary-background text-secondary-text hover:opacity-80"
          >
            {name}
          </a>
        ))}
      </div>
    </nav>
  );
};

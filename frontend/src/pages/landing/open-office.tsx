import { useState } from "react";
import { loadRecentTenants } from "../../client/tenant/recent-tenants";
import { isValidSlug } from "../../client/tenant/tenant";
import { inputClass } from "../../common/form-field";

/** The slug from an address or from a full link, for example "officepong.vercel.app/optio/dashboard". */
export function slugFromInput(input: string): string {
  const text = input.trim().toLowerCase();
  const path = text.replace(/^https?:\/\//, "").split(/[?#]/)[0];
  const [first = "", second = ""] = path.split("/");
  // A slug has no dot, so a first part with a dot or a port is the host.
  return /[.:]/.test(first) || !first ? second : first;
}

/** Opens an office from its address. */
export const OpenOfficeForm: React.FC = () => {
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string>();

  const openOffice = (event: React.FormEvent) => {
    event.preventDefault();
    const slug = slugFromInput(address);
    if (!isValidSlug(slug)) {
      setError("Write the address of the office, for example your-office.");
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

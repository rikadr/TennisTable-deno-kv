import { useQuery } from "@tanstack/react-query";
import { Theme } from "../../client/client-config/get-client-config";
import { apiUrl, getTenant } from "../../client/tenant/tenant";
import { ErrorText } from "../../common/form-field";
import { apiFetch } from "../../common/http-client";
import { session } from "../../services/auth";
import { OfficeSettingsForm } from "../platform/office-settings-form";
import { OfficeFields } from "../platform/platform-api";

const buttonClass = "rounded-lg px-4 py-2 font-semibold bg-tertiary-background text-tertiary-text hover:opacity-80";
/** The server also allows the current theme, and the theme that has the slug of the office as its name. */
const GENERAL_THEMES: string[] = [Theme.DEFAULT, Theme.HALLOWEEN, Theme.EASTER, Theme.STEALTH];

async function request(method: "GET" | "PATCH", changes?: Partial<OfficeFields>): Promise<OfficeFields> {
  const response = await apiFetch(apiUrl("/settings"), {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
    body: changes && JSON.stringify(changes),
  });
  if (response.status === 401) throw new Error("Your login does not work anymore. Log in again.");
  if (!response.ok) {
    const answer = (await response.json().catch(() => null)) as { error?: string; message?: string } | null;
    throw new Error(answer?.error ?? answer?.message ?? `The request failed (${response.status})`);
  }
  return response.json();
}

function availableThemes(currentTheme: string): string[] {
  const ownThemes = Object.values(Theme).filter((theme) => theme === getTenant()?.slug);
  return Array.from(new Set([...GENERAL_THEMES, ...ownThemes, currentTheme]));
}

/** The settings that an admin can change for their own office. */
export const OfficeSettings: React.FC = () => {
  const settings = useQuery({
    queryKey: ["office-settings"],
    queryFn: () => request("GET"),
    throwOnError: false,
    gcTime: 0,
  });

  // The data first: each new game loads all queries again, and an error must not remove a form that is in use.
  if (settings.data) {
    return (
      <div className="mx-auto my-4 max-w-md flex flex-col gap-4 rounded-lg p-4 bg-secondary-background text-secondary-text">
        <h2 className="text-xl font-bold">Office settings</h2>
        <OfficeSettingsForm
          initial={settings.data}
          availableThemes={availableThemes}
          save={(changes) => request("PATCH", changes)}
          buttonClass={buttonClass}
          savedMessage={
            <>
              Saved. It can take 1 minute before everyone gets the changes.{" "}
              <button type="button" className="underline font-semibold" onClick={() => window.location.reload()}>
                Reload the page
              </button>
            </>
          }
        />
      </div>
    );
  }
  if (settings.error) return <ErrorText error={settings.error} />;
  return <p className="p-4">Loading...</p>;
};

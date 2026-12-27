import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Theme } from "../../client/client-config/get-client-config";
import { apiUrl, getTenant } from "../../client/tenant/tenant";
import { ErrorText } from "../../common/form-field";
import { LoadingButton } from "../../common/loading-button";
import { session } from "../../services/auth";
import { changedFields, OfficeFieldInputs, readOfficeFields } from "../platform/office-fields";
import { OfficeFields } from "../platform/platform-api";

const buttonClass = "rounded-lg px-4 py-2 font-semibold bg-tertiary-background text-tertiary-text hover:opacity-80";
/** The server also allows the current theme, and the theme that has the slug of the office as its name. */
const GENERAL_THEMES: string[] = [Theme.DEFAULT, Theme.HALLOWEEN, Theme.EASTER, Theme.STEALTH];

async function request(method: "GET" | "PATCH", changes?: Partial<OfficeFields>): Promise<OfficeFields> {
  const response = await fetch(apiUrl("/settings"), {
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
  if (settings.data) return <SettingsForm initial={settings.data} />;
  if (settings.error) return <ErrorText error={settings.error} />;
  return <p className="p-4">Loading...</p>;
};

const SettingsForm: React.FC<{ initial: OfficeFields }> = ({ initial }) => {
  // The values that the form showed when it opened or was last saved. A later load does not change them.
  const [saved, setSaved] = useState(initial);
  const save = useMutation({
    mutationFn: (changes: Partial<OfficeFields>) => request("PATCH", changes),
    throwOnError: false,
    onSuccess: (_, changes) => setSaved({ ...saved, ...changes }),
  });

  return (
    <form
      className="mx-auto my-4 max-w-md rounded-lg p-4 bg-secondary-background text-secondary-text"
      onChange={() => save.reset()}
      onSubmit={(event) => {
        event.preventDefault();
        const changes = changedFields(saved, readOfficeFields(event.currentTarget));
        if (
          changes.gameLimitForRanked !== undefined &&
          !window.confirm(
            `Change the game limit from ${saved.gameLimitForRanked} to ${changes.gameLimitForRanked}? ` +
              "The app calculates everything again. This changes the leaderboard, and also ranks, Hall of Fame scores and achievements from the past.",
          )
        ) {
          return;
        }
        save.mutate(changes);
      }}
    >
      <fieldset disabled={save.isPending} className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">Office settings</h2>
        <OfficeFieldInputs office={saved} themes={availableThemes(saved.theme)} />
        <ErrorText error={save.error} />
        {save.isSuccess && (
          <p role="status">
            Saved. It can take 1 minute before everyone gets the changes.{" "}
            <button type="button" className="underline font-semibold" onClick={() => window.location.reload()}>
              Reload the page
            </button>
          </p>
        )}
        <LoadingButton type="submit" className={buttonClass} loading={save.isPending}>
          Save
        </LoadingButton>
      </fieldset>
    </form>
  );
};

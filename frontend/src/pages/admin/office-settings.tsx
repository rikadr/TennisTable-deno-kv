import { useMutation, useQuery } from "@tanstack/react-query";
import { Theme } from "../../client/client-config/get-client-config";
import { apiUrl, getTenant } from "../../client/tenant/tenant";
import { ErrorText } from "../../common/form-field";
import { LoadingButton } from "../../common/loading-button";
import { queryClient } from "../../common/query-client";
import { session } from "../../services/auth";
import { OfficeFieldInputs, readOfficeFields } from "../platform/office-fields";
import { OfficeFields } from "../platform/platform-api";

const SETTINGS_KEY = ["office-settings"];
const buttonClass = "rounded-lg px-4 py-2 font-semibold bg-tertiary-background text-tertiary-text hover:opacity-80";
/** The server also allows the current theme, and the theme that has the slug of the office as its name. */
const GENERAL_THEMES: string[] = [Theme.DEFAULT, Theme.HALLOWEEN, Theme.EASTER, Theme.STEALTH];

async function request(method: "GET" | "PUT", settings?: OfficeFields): Promise<OfficeFields> {
  const response = await fetch(apiUrl("/settings"), {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
    body: settings && JSON.stringify(settings),
  });
  if (!response.ok) {
    const answer = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(answer?.error ?? `The request failed (${response.status})`);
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
    queryKey: SETTINGS_KEY,
    queryFn: () => request("GET"),
    throwOnError: false,
    // A new load must not change the values under a form that is in use.
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
  const save = useMutation({
    mutationFn: (fields: OfficeFields) => request("PUT", fields),
    throwOnError: false,
    onSuccess: (saved) => queryClient.setQueryData(SETTINGS_KEY, saved),
  });

  if (settings.error) return <ErrorText error={settings.error} />;
  if (!settings.data) return <p className="p-4">Loading...</p>;

  const current = settings.data;
  return (
    <form
      className="mx-auto my-4 max-w-md flex flex-col gap-4 rounded-lg p-4 bg-secondary-background text-secondary-text"
      onChange={() => save.reset()}
      onSubmit={(event) => {
        event.preventDefault();
        const fields = readOfficeFields(event.currentTarget);
        if (
          fields.gameLimitForRanked !== current.gameLimitForRanked &&
          !window.confirm(
            `Change the game limit from ${current.gameLimitForRanked} to ${fields.gameLimitForRanked}? ` +
              "The app calculates everything again. This changes the leaderboard, and also ranks, Hall of Fame scores and achievements from the past.",
          )
        ) {
          return;
        }
        save.mutate(fields);
      }}
    >
      <h2 className="text-xl font-bold">Office settings</h2>
      <OfficeFieldInputs office={current} themes={availableThemes(current.theme)} />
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
    </form>
  );
};

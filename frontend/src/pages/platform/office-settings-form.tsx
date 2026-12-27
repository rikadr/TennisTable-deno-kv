import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { ErrorText } from "../../common/form-field";
import { LoadingButton } from "../../common/loading-button";
import { changedFields, OfficeFieldInputs, readOfficeFields } from "./office-fields";
import { OfficeFields } from "./platform-api";
import { FormButtons } from "./platform-ui";

type Props = {
  initial: OfficeFields;
  /** All themes if this is empty. */
  availableThemes?: (current: string) => string[];
  save: (changes: Partial<OfficeFields>) => Promise<unknown>;
  savedMessage?: React.ReactNode;
  buttonClass: string;
  onSaved?: () => void;
  /** Shows a cancel button. */
  onCancel?: () => void;
};

/** The form for the settings of an existing office, for a platform admin and for an admin of the office. */
export const OfficeSettingsForm: React.FC<Props> = ({
  initial,
  availableThemes,
  save: saveChanges,
  savedMessage,
  buttonClass,
  onSaved,
  onCancel,
}) => {
  // The values that the form showed when it opened or was last saved. A later load does not change them.
  const [saved, setSaved] = useState<OfficeFields>(initial);
  const save = useMutation({
    mutationFn: saveChanges,
    throwOnError: false,
    onSuccess: (_, changes) => {
      setSaved({ ...saved, ...changes });
      onSaved?.();
    },
  });

  return (
    <form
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
        <OfficeFieldInputs office={saved} themes={availableThemes?.(saved.theme)} />
        <ErrorText error={save.error} />
        {save.isSuccess && savedMessage && <p role="status">{savedMessage}</p>}
        <FormButtons onCancel={onCancel}>
          <LoadingButton type="submit" className={buttonClass} loading={save.isPending}>
            Save
          </LoadingButton>
        </FormButtons>
      </fieldset>
    </form>
  );
};

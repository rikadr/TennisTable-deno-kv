import { useNavigate } from "react-router-dom";
import { classNames } from "../../common/class-names";
import { ErrorText, Field } from "../../common/form-field";
import { LoadingButton } from "../../common/loading-button";
import { AdminInputs, readCredentials } from "./admin-inputs";
import { BackLink } from "./back-link";
import { OfficeFieldInputs, readOfficeFields, readText } from "./office-fields";
import { platformApi } from "./platform-api";
import { primaryButton, Section } from "./platform-ui";
import { usePlatformMutation } from "./use-offices";

export const NewOfficePage: React.FC = () => {
  const navigate = useNavigate();
  const create = usePlatformMutation(platformApi.createOffice);
  return (
    <>
      <BackLink />
      <h1 className="text-2xl font-bold">New office</h1>
      <form
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const slug = readText(form, "slug");
          create.mutate(
            { slug, ...readOfficeFields(form), ...readCredentials(form) },
            // Here and not in the hook: React Query skips it if the admin left the page.
            { onSuccess: () => navigate(`/offices/${slug}`, { replace: true }) },
          );
        }}
      >
        <Section title="Office">
          <Field
            label="Address"
            name="slug"
            hint={`${window.location.host}/address. You cannot change it later.`}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            title="Lower case letters, numbers and single hyphens"
            maxLength={40}
            autoCapitalize="none"
          />
          <OfficeFieldInputs />
        </Section>
        <Section title="First admin" description="This user can log in to the office and manage it.">
          <AdminInputs />
        </Section>
        <ErrorText error={create.error} />
        <LoadingButton
          type="submit"
          className={classNames(primaryButton, "sm:self-start")}
          loading={create.isPending}
          loadingText="Creating..."
        >
          Create office
        </LoadingButton>
      </form>
    </>
  );
};

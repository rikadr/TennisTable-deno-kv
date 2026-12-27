import { useParams } from "react-router-dom";
import { classNames } from "../../common/class-names";
import { ErrorText } from "../../common/form-field";
import { LoadingButton } from "../../common/loading-button";
import { AdminInputs, readCredentials } from "./admin-inputs";
import { BackLink } from "./back-link";
import { OfficeSettingsForm } from "./office-settings-form";
import { LatestActivity, VisitLink } from "./offices-page";
import { Credentials, Office, platformApi } from "./platform-api";
import { dangerButton, OfficeIcon, primaryButton, Section, SuspendedBadge } from "./platform-ui";
import { reloadOffices, useOffices, usePlatformMutation } from "./use-offices";

export const OfficePage: React.FC = () => {
  const { slug } = useParams();
  const offices = useOffices();
  const office = offices.data?.find((candidate) => candidate.slug === slug);
  return (
    <>
      <BackLink />
      {offices.isPending && <p>Loading...</p>}
      {offices.error && <ErrorText error={offices.error} />}
      {offices.data && !office && !offices.error && <p>There is no office with the address /{slug}.</p>}
      {office && <OfficeDetails key={office.id} office={office} isLatest={offices.isFetchedAfterMount} />}
    </>
  );
};

const OfficeDetails: React.FC<{ office: Office; isLatest: boolean }> = ({ office, isLatest }) => {
  const isActive = office.status === "active";
  const logIn = usePlatformMutation(platformApi.logInToOffice);

  return (
    <>
      <header className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <OfficeIcon office={office} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-2xl font-bold">{office.name}</h1>
              {!isActive && <SuspendedBadge />}
            </div>
            <p className="text-sm opacity-70">
              /{office.slug} · <LatestActivity office={office} />
            </p>
          </div>
        </div>
        {isActive && (
          <div className="flex gap-3">
            <LoadingButton
              className={primaryButton}
              loading={logIn.isPending}
              loadingText="Opening..."
              onClick={() => logIn.mutate(office, { onSuccess: () => window.location.assign(`/${office.slug}/admin`) })}
            >
              Open as admin
            </LoadingButton>
            <VisitLink office={office} />
          </div>
        )}
        <ErrorText error={logIn.error} />
      </header>

      <Section title="Settings">
        {/* The form keeps its first values, so it waits for the latest ones. */}
        {isLatest ? (
          <OfficeSettingsForm
            initial={office}
            buttonClass={classNames(primaryButton, "sm:self-start")}
            save={(changes) => platformApi.updateOffice({ id: office.id, ...changes }).finally(reloadOffices)}
            savedMessage="Saved. It can take 1 minute before everyone gets the changes."
          />
        ) : (
          <p>Loading...</p>
        )}
      </Section>
      <AdminLogin office={office} />
      <Status office={office} />
    </>
  );
};

const AdminLogin: React.FC<{ office: Office }> = ({ office }) => {
  const setAdmin = usePlatformMutation((credentials: Credentials) => platformApi.setAdmin(office.id, credentials));
  return (
    <Section
      title="Add an admin or reset a password"
      description="A new username creates an admin. If the username exists, that user gets this password and becomes an admin."
    >
      <form
        onChange={() => setAdmin.reset()}
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          setAdmin.mutate(readCredentials(form), { onSuccess: () => form.reset() });
        }}
      >
        <fieldset disabled={setAdmin.isPending} className="flex flex-col gap-4">
          <AdminInputs />
          <ErrorText error={setAdmin.error} />
          {setAdmin.isSuccess && (
            <p role="status">Saved. {setAdmin.variables.username} can now log in with the new password.</p>
          )}
          <LoadingButton
            type="submit"
            className={classNames(primaryButton, "sm:self-start")}
            loading={setAdmin.isPending}
          >
            Save admin
          </LoadingButton>
        </fieldset>
      </form>
    </Section>
  );
};

const Status: React.FC<{ office: Office }> = ({ office }) => {
  const isActive = office.status === "active";
  const update = usePlatformMutation(platformApi.updateOffice);
  return (
    <Section
      title={isActive ? "Suspend the office" : "The office is suspended"}
      description={
        isActive
          ? "Nobody can open the office until you activate it. The players, games and users stay."
          : "Nobody can open the office. Activate it to open it again with all its data."
      }
    >
      <ErrorText error={update.error} />
      <LoadingButton
        className={classNames(isActive ? dangerButton : primaryButton, "sm:self-start")}
        loading={update.isPending}
        onClick={() => {
          if (
            isActive &&
            !window.confirm(`Suspend ${office.name}? Nobody can open the office until you activate it.`)
          ) {
            return;
          }
          update.mutate({ id: office.id, status: isActive ? "suspended" : "active" });
        }}
      >
        {isActive ? "Suspend" : "Activate"}
      </LoadingButton>
    </Section>
  );
};

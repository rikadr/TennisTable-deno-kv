import { useState } from "react";
import { useParams } from "react-router-dom";
import { ErrorText } from "../../common/form-field";
import { LoadingButton } from "../../common/loading-button";
import { AdminInputs, readCredentials } from "./admin-inputs";
import { BackLink } from "./back-link";
import { OfficeSettingsForm } from "./office-settings-form";
import { LatestActivity, OfficeCounts, VisitLink } from "./offices-page";
import { Credentials, Office, platformApi } from "./platform-api";
import {
  dangerButton,
  FormButtons,
  OfficeIcon,
  primaryButton,
  secondaryButton,
  Section,
  SuspendedBadge,
} from "./platform-ui";
import { saveOfficeSettings, useOffices, usePlatformMutation } from "./use-offices";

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
      {office && (
        <OfficeDetails key={office.id} office={office} isLatest={offices.isFetchedAfterMount && !offices.error} />
      )}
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
            <div className="text-sm opacity-70">
              <p>
                /{office.slug} · <LatestActivity office={office} />
              </p>
              <OfficeCounts office={office} />
            </div>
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

      <Settings office={office} isLatest={isLatest} />
      <AdminLogin office={office} />
      <Status office={office} />
    </>
  );
};

const Settings: React.FC<{ office: Office; isLatest: boolean }> = ({ office, isLatest }) => {
  const [state, setState] = useState<"read" | "edit" | "saved">("read");
  if (state === "edit") {
    return (
      <Section title="Settings" isOpen>
        <OfficeSettingsForm
          initial={office}
          buttonClass={primaryButton}
          save={(changes) => saveOfficeSettings(office.id, changes)}
          onSaved={() => setState("saved")}
          onCancel={() => setState("read")}
        />
      </Section>
    );
  }
  return (
    <Section
      title="Settings"
      action={
        // The form keeps its first values, so it can only open with the latest ones.
        <button className={secondaryButton} disabled={!isLatest} onClick={() => setState("edit")}>
          Edit
        </button>
      }
    >
      <dl className="divide-y divide-primary-text/10">
        <Setting label="Name" value={office.name} />
        <Setting label="Title" value={office.title} />
        <Setting label="Icon" value={office.favicon} />
        <Setting label="Theme" value={office.theme} />
        <Setting label="Games before a rank" value={office.gameLimitForRanked} />
      </dl>
      {state === "saved" && <p role="status">Saved. It can take 1 minute before everyone gets the changes.</p>}
    </Section>
  );
};

const Setting: React.FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <div className="flex justify-between gap-4 py-3 first:pt-0 last:pb-0">
    <dt className="shrink-0 opacity-70">{label}</dt>
    <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
  </div>
);

const AdminLogin: React.FC<{ office: Office }> = ({ office }) => {
  const [isOpen, setIsOpen] = useState(false);
  const setAdmin = usePlatformMutation((credentials: Credentials) => platformApi.setAdmin(office.id, credentials));
  if (!isOpen) {
    return (
      <Section
        title="Admin login"
        description="Add an admin, or reset the password of one."
        action={
          <button
            className={secondaryButton}
            onClick={() => {
              setAdmin.reset();
              setIsOpen(true);
            }}
          >
            Change
          </button>
        }
      >
        {setAdmin.isSuccess && (
          <p role="status">Saved. {setAdmin.variables.username} can now log in with the new password.</p>
        )}
      </Section>
    );
  }
  return (
    <Section
      title="Admin login"
      isOpen
      description="A new username creates an admin. If the username exists, that user gets this password and becomes an admin."
    >
      <form
        onChange={() => setAdmin.reset()}
        onSubmit={(event) => {
          event.preventDefault();
          setAdmin.mutate(readCredentials(event.currentTarget), { onSuccess: () => setIsOpen(false) });
        }}
      >
        <fieldset disabled={setAdmin.isPending} className="flex flex-col gap-4">
          <AdminInputs />
          <ErrorText error={setAdmin.error} />
          <FormButtons onCancel={() => setIsOpen(false)}>
            <LoadingButton type="submit" className={primaryButton} loading={setAdmin.isPending}>
              Save admin
            </LoadingButton>
          </FormButtons>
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
      action={
        <LoadingButton
          className={isActive ? dangerButton : primaryButton}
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
      }
    >
      <ErrorText error={update.error} />
    </Section>
  );
};

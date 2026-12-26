import { QueryClientProvider, useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Theme } from "../../client/client-config/get-client-config";
import { classNames } from "../../common/class-names";
import { LoadingButton } from "../../common/loading-button";
import { queryClient } from "../../common/query-client";
import { Credentials, LoginNeededError, Office, OfficeFields, platformApi } from "./platform-api";

const OFFICES_KEY = ["platform-offices"];
const buttonClass = "rounded-lg px-4 py-2 font-semibold bg-tertiary-background text-tertiary-text hover:opacity-80";
const cardClass = "rounded-lg p-4 bg-secondary-background text-secondary-text";

/** The page where a platform admin manages all offices. It is outside the router, because the router needs a tenant. */
export const PlatformPage: React.FC = () => (
  <QueryClientProvider client={queryClient}>
    <main className="min-h-svh px-4 py-8 bg-primary-background text-primary-text">
      <div className="mx-auto max-w-2xl flex flex-col gap-6">
        <PlatformContent />
      </div>
    </main>
  </QueryClientProvider>
);

const PlatformContent: React.FC = () => {
  const [hasToken, setHasToken] = useState(platformApi.hasToken);
  const [isCreating, setIsCreating] = useState(false);
  const offices = useQuery({
    queryKey: OFFICES_KEY,
    queryFn: platformApi.getOffices,
    enabled: hasToken,
    retry: false,
  });

  if (!hasToken || offices.error instanceof LoginNeededError) {
    return (
      <LoginForm
        onLogin={() => {
          setHasToken(true);
          queryClient.resetQueries({ queryKey: OFFICES_KEY });
        }}
      />
    );
  }

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Offices</h1>
        <button
          className="underline"
          onClick={() => {
            platformApi.logOut();
            setHasToken(false);
            queryClient.removeQueries({ queryKey: OFFICES_KEY });
          }}
        >
          Log out
        </button>
      </header>

      {isCreating ? (
        <CreateOffice onClose={() => setIsCreating(false)} />
      ) : (
        <button className={buttonClass} onClick={() => setIsCreating(true)}>
          New office
        </button>
      )}

      {offices.isPending && <p>Loading...</p>}
      {offices.error && <ErrorText error={offices.error} />}
      <ul className="flex flex-col gap-3">
        {offices.data?.map((office) => (
          <OfficeCard key={office.id} office={office} />
        ))}
      </ul>
    </>
  );
};

/** Shows its error on the page, and loads the offices again after each try. */
function usePlatformMutation<T>(mutationFn: (value: T) => Promise<unknown>, onSuccess?: () => void) {
  return useMutation({
    mutationFn,
    throwOnError: false,
    onSuccess,
    // After an error too: this shows the login form if the login is too old.
    onSettled: () => queryClient.invalidateQueries({ queryKey: OFFICES_KEY }),
  });
}

const LoginForm: React.FC<{ onLogin: () => void }> = ({ onLogin }) => {
  const login = useMutation({ mutationFn: platformApi.logIn, throwOnError: false, onSuccess: onLogin });
  return (
    <form
      className={classNames(cardClass, "mx-auto w-full max-w-sm flex flex-col gap-4")}
      onSubmit={(event) => {
        event.preventDefault();
        login.mutate(readCredentials(event.currentTarget));
      }}
    >
      <h1 className="text-2xl font-bold">Platform admin</h1>
      <Field label="Username" name="username" autoComplete="username" autoCapitalize="none" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" />
      <ErrorText error={login.error} />
      <LoadingButton type="submit" className={buttonClass} loading={login.isPending} loadingText="Logging in...">
        Log in
      </LoadingButton>
    </form>
  );
};

const CreateOffice: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const create = usePlatformMutation(platformApi.createOffice, onClose);
  return (
    <form
      className={classNames(cardClass, "flex flex-col gap-4")}
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        create.mutate({ slug: readText(form, "slug"), ...readOfficeFields(form), ...readCredentials(form) });
      }}
    >
      <h2 className="text-xl font-bold">New office</h2>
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
      <h3 className="font-bold">First admin</h3>
      <AdminInputs />
      <ErrorText error={create.error} />
      <div className="flex gap-3">
        <LoadingButton type="submit" className={buttonClass} loading={create.isPending}>
          Create
        </LoadingButton>
        <button type="button" className="underline" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
};

const OfficeCard: React.FC<{ office: Office }> = ({ office }) => {
  const [open, setOpen] = useState<"edit" | "admin">();
  const isActive = office.status === "active";
  const close = () => setOpen(undefined);

  const update = usePlatformMutation(platformApi.updateOffice, close);
  const setAdmin = usePlatformMutation(
    (credentials: Credentials) => platformApi.setAdmin(office.id, credentials),
    close,
  );
  const logIn = usePlatformMutation(platformApi.logInToOffice, () => window.location.assign(`/${office.slug}/admin`));

  // One action at a time: the answer of an older action must not change a newer one.
  const isBusy = update.isPending || setAdmin.isPending || logIn.isPending;
  const clearErrors = () => [update, setAdmin, logIn].forEach((mutation) => mutation.reset());

  const toggle = (part: "edit" | "admin") => {
    clearErrors();
    setOpen(open === part ? undefined : part);
  };

  return (
    <li className={classNames(cardClass, "flex flex-col gap-4")}>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-bold truncate">
            {office.favicon} {office.name}
          </h2>
          <a href={`/${office.slug}`} className="underline opacity-70">
            /{office.slug}
          </a>
        </div>
        {!isActive && <span className="font-semibold">Suspended</span>}
      </div>

      <div className="flex flex-wrap gap-2">
        <LoadingButton
          className={classNames(buttonClass, !isActive && "opacity-50")}
          disabled={!isActive || isBusy}
          loading={logIn.isPending}
          loadingText="Opening..."
          onClick={() => {
            clearErrors();
            logIn.mutate(office);
          }}
        >
          Open as admin
        </LoadingButton>
        <button
          className={buttonClass}
          disabled={isBusy}
          aria-expanded={open === "edit"}
          onClick={() => toggle("edit")}
        >
          Edit
        </button>
        <button
          className={buttonClass}
          disabled={isBusy}
          aria-expanded={open === "admin"}
          onClick={() => toggle("admin")}
        >
          Add admin or reset password
        </button>
        <LoadingButton
          className={buttonClass}
          disabled={isBusy}
          loading={update.isPending}
          onClick={() => {
            if (
              isActive &&
              !window.confirm(`Suspend ${office.name}? Nobody can open the office until you activate it.`)
            ) {
              return;
            }
            clearErrors();
            update.mutate({ ...office, status: isActive ? "suspended" : "active" });
          }}
        >
          {isActive ? "Suspend" : "Activate"}
        </LoadingButton>
      </div>
      <ErrorText error={logIn.error ?? update.error} />

      {open === "edit" && (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            clearErrors();
            update.mutate({ ...office, ...readOfficeFields(event.currentTarget) });
          }}
        >
          <OfficeFieldInputs office={office} />
          <LoadingButton type="submit" className={buttonClass} loading={update.isPending}>
            Save
          </LoadingButton>
        </form>
      )}

      {open === "admin" && (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            setAdmin.mutate(readCredentials(event.currentTarget));
          }}
        >
          <p>Creates an admin. If the username exists, that user gets this password and becomes an admin.</p>
          <AdminInputs />
          <ErrorText error={setAdmin.error} />
          <LoadingButton type="submit" className={buttonClass} loading={setAdmin.isPending}>
            Save
          </LoadingButton>
        </form>
      )}
    </li>
  );
};

const OfficeFieldInputs: React.FC<{ office?: Office }> = ({ office }) => (
  <>
    <Field label="Name" name="name" defaultValue={office?.name} maxLength={100} />
    <Field
      label="Title"
      name="title"
      hint="The text in the browser tab"
      defaultValue={office?.title ?? "Tennis🏆💔Table"}
      maxLength={100}
    />
    <Field label="Icon" name="favicon" hint="One emoji" defaultValue={office?.favicon ?? "🏓"} maxLength={100} />
    <label className="flex flex-col gap-1">
      <span className="font-semibold">Theme</span>
      <select name="theme" defaultValue={office?.theme ?? Theme.DEFAULT} className={inputClass}>
        {Object.values(Theme).map((theme) => (
          <option key={theme}>{theme}</option>
        ))}
      </select>
    </label>
    <Field
      label="Games before a player gets a rank"
      name="gameLimitForRanked"
      type="number"
      min={0}
      max={1000}
      defaultValue={office?.gameLimitForRanked ?? 5}
    />
  </>
);

const AdminInputs: React.FC = () => (
  <>
    <Field label="Username" name="username" autoComplete="off" autoCapitalize="none" maxLength={100} />
    <Field
      label="Password"
      name="password"
      type="password"
      hint="8 characters or more"
      autoComplete="new-password"
      minLength={8}
    />
  </>
);

const inputClass = "w-full rounded-lg px-3 py-2 text-black bg-white ring-1 ring-gray-300";

const Field: React.FC<{ label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>> = ({
  label,
  hint,
  ...input
}) => (
  <label className="flex flex-col gap-1">
    <span className="font-semibold">{label}</span>
    <input required className={inputClass} {...input} />
    {hint && <span className="text-sm opacity-70">{hint}</span>}
  </label>
);

const ErrorText: React.FC<{ error: Error | null }> = ({ error }) =>
  error && (
    <p role="alert" className="font-semibold">
      {error.message}
    </p>
  );

function readText(form: HTMLFormElement, name: string): string {
  return String(new FormData(form).get(name) ?? "");
}

function readCredentials(form: HTMLFormElement): Credentials {
  return { username: readText(form, "username"), password: readText(form, "password") };
}

function readOfficeFields(form: HTMLFormElement): OfficeFields {
  return {
    name: readText(form, "name"),
    title: readText(form, "title"),
    favicon: readText(form, "favicon"),
    theme: readText(form, "theme"),
    gameLimitForRanked: Number(readText(form, "gameLimitForRanked")),
  };
}

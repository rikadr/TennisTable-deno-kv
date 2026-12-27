import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { slugFromName, storageKey } from "../../client/tenant/tenant";
import { ErrorText, Field } from "../../common/form-field";
import { LoadingButton } from "../../common/loading-button";
import { queryClient } from "../../common/query-client";
import { JWT_TOKEN_NAME } from "../../services/auth";

type NewOffice = { name: string; slug: string; username: string; password: string };

const buttonClass = "rounded-lg px-6 py-3 font-semibold bg-tertiary-background text-tertiary-text hover:opacity-80";

/** Creates the office, and logs in its first admin in this browser. */
async function createOffice(office: NewOffice) {
  const response = await fetch(`${process.env.REACT_APP_API_BASE_URL}/offices`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(office),
  }).catch(() => {
    // The server can have the office, for example when only the answer is lost.
    throw new Error(`No connection. Try again. If the address is then in use, open /${office.slug} and log in.`);
  });
  if (!response.ok) {
    const answer = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(answer?.error ?? "Could not create the office. Try again.");
  }
  const { token } = (await response.json()) as { token: string };
  try {
    localStorage.setItem(storageKey(JWT_TOKEN_NAME, office.slug), token);
  } catch (error) {
    // The office exists, so open it. The admin can log in there.
    console.error("Failed to save the login", error);
  }
}

export const CreateOffice: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState("");
  // Undefined until the user writes an address. Until then it follows the name.
  const [ownSlug, setOwnSlug] = useState<string>();
  const slug = ownSlug ?? slugFromName(name);

  const create = useMutation(
    {
      mutationFn: createOffice,
      // Fail at once without a connection, and do not wait for one.
      networkMode: "always",
      throwOnError: false,
      // Not assign: the back button would open this form in its loading state.
      onSuccess: (_, office) => window.location.replace(`/${office.slug}`),
    },
    queryClient,
  );

  if (!isOpen) {
    return (
      <button className="underline" onClick={() => setIsOpen(true)}>
        Create a new office
      </button>
    );
  }

  return (
    <form
      className="w-full max-w-sm flex flex-col gap-4 rounded-lg p-4 bg-secondary-background text-secondary-text"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        create.mutate({
          name,
          slug,
          username: String(form.get("username")),
          password: String(form.get("password")),
        });
      }}
    >
      <h2 className="text-xl font-bold">Create a new office</h2>
      <Field
        label="Name of the office"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={100}
        autoFocus
      />
      <Field
        label="Address"
        hint={`${window.location.host}/${slug || "your-office"}. You cannot change it later.`}
        value={slug}
        onChange={(event) => setOwnSlug(event.target.value.toLowerCase())}
        pattern="[a-z0-9]+(-[a-z0-9]+)*"
        title="Letters a to z, numbers and single hyphens"
        maxLength={40}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      <h3 className="font-bold">Your admin user</h3>
      <Field label="Username" name="username" autoComplete="username" autoCapitalize="none" maxLength={100} />
      <Field
        label="Password"
        name="password"
        type="password"
        hint="8 characters or more. We cannot send you a new password, so keep it safe."
        autoComplete="new-password"
        minLength={8}
      />
      <p className="text-sm">Anyone who knows the address can see the office and add games.</p>
      <ErrorText error={create.error} />
      <LoadingButton
        type="submit"
        className={buttonClass}
        // Also after success: the browser needs a moment to open the office.
        loading={create.isPending || create.isSuccess}
        loadingText="Creating..."
      >
        Create office
      </LoadingButton>
    </form>
  );
};

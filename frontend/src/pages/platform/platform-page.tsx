import { QueryClientProvider, useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import { classNames } from "../../common/class-names";
import { ErrorText, Field } from "../../common/form-field";
import { LoadingButton } from "../../common/loading-button";
import { queryClient } from "../../common/query-client";
import { readCredentials } from "./admin-inputs";
import { NewOfficePage } from "./new-office-page";
import { OfficePage } from "./office-page";
import { OfficesPage } from "./offices-page";
import { LoginNeededError, platformApi } from "./platform-api";
import { panelClass, primaryButton } from "./platform-ui";
import { forgetOffices, resetOffices, useOffices } from "./use-offices";

/** The pages where a platform admin manages all offices. They have their own router, because the app router needs a tenant. */
export const PlatformPage: React.FC = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter basename="/platform">
      <main className="min-h-svh px-4 py-8 bg-primary-background text-primary-text">
        <Column>
          <PlatformContent />
        </Column>
      </main>
    </BrowserRouter>
  </QueryClientProvider>
);

/** The list is a table on a wide screen, so it gets more space than the forms. */
const Column: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isList = useLocation().pathname === "/";
  return (
    <div className={classNames("mx-auto flex flex-col gap-6", isList ? "max-w-4xl" : "max-w-2xl")}>{children}</div>
  );
};

const PlatformContent: React.FC = () => {
  const [hasToken, setHasToken] = useState(platformApi.hasToken);
  const offices = useOffices({ enabled: hasToken });
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  useEffect(() => {
    // The browser restores the position itself after the back button (POP).
    // Braces are necessary: scrollTo gives a promise in new browsers, and React would call it as a cleanup.
    if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  if (!hasToken || offices.error instanceof LoginNeededError) {
    return (
      <LoginForm
        onLogin={() => {
          setHasToken(true);
          resetOffices();
        }}
      />
    );
  }

  const logOut = () => {
    platformApi.logOut();
    setHasToken(false);
    forgetOffices();
  };

  return (
    <Routes>
      <Route path="/" element={<OfficesPage onLogOut={logOut} />} />
      <Route path="/new-office" element={<NewOfficePage />} />
      <Route path="/offices/:slug" element={<OfficePage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

const LoginForm: React.FC<{ onLogin: () => void }> = ({ onLogin }) => {
  const login = useMutation({ mutationFn: platformApi.logIn, throwOnError: false, onSuccess: onLogin });
  return (
    <form
      className={classNames(panelClass, "mx-auto w-full max-w-sm p-6 flex flex-col gap-4")}
      onSubmit={(event) => {
        event.preventDefault();
        login.mutate(readCredentials(event.currentTarget));
      }}
    >
      <h1 className="text-2xl font-bold">Platform admin</h1>
      <Field label="Username" name="username" autoComplete="username" autoCapitalize="none" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" />
      <ErrorText error={login.error} />
      <LoadingButton type="submit" className={primaryButton} loading={login.isPending} loadingText="Logging in...">
        Log in
      </LoadingButton>
    </form>
  );
};

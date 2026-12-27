import { OpenOfficeForm, YourOffices } from "./open-office";

/** Shown when the address in the URL gives no office that can open. */
export const NoOfficePage: React.FC<{ message: string }> = ({ message }) => (
  <main className="theme-start min-h-svh flex flex-col items-center justify-center px-4 py-12 bg-primary-background text-primary-text">
    <div className="w-full max-w-sm flex flex-col gap-8">
      <a href="/" className="text-2xl font-bold">
        Tennis🏆💔Table
      </a>
      <p role="alert" className="rounded-lg bg-secondary-background text-secondary-text px-4 py-3 text-base">
        {message}
      </p>
      <YourOffices />
      <OpenOfficeForm />
      <a href="/#create-office" className="underline">
        Create a new office
      </a>
    </div>
  </main>
);

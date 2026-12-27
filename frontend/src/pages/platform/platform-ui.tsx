import { classNames } from "../../common/class-names";
import { Office } from "./platform-api";

const baseButton = "rounded-lg px-4 py-2 font-semibold text-center transition-opacity hover:opacity-80";
export const primaryButton = classNames(baseButton, "bg-tertiary-background text-tertiary-text");
export const secondaryButton = classNames(baseButton, "ring-1 ring-inset ring-primary-text/30");
export const dangerButton = classNames(baseButton, "bg-red-600 text-white");
export const panelClass = "rounded-xl bg-primary-text/5 ring-1 ring-inset ring-primary-text/10";

export const OfficeIcon: React.FC<{ office: Office }> = ({ office }) => (
  <span
    aria-hidden="true"
    className="size-12 shrink-0 flex items-center justify-center overflow-hidden rounded-lg bg-primary-text/10 text-2xl"
  >
    {office.favicon}
  </span>
);

export const SuspendedBadge: React.FC = () => (
  <span className="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold bg-red-600 text-white">Suspended</span>
);

export const Section: React.FC<{ title: string; description?: string; children: React.ReactNode }> = ({
  title,
  description,
  children,
}) => (
  <section aria-label={title} className={classNames(panelClass, "m-0 p-4 md:p-6 flex flex-col gap-4")}>
    <div>
      <h2 className="text-lg font-bold">{title}</h2>
      {description && <p className="text-sm opacity-70">{description}</p>}
    </div>
    {children}
  </section>
);

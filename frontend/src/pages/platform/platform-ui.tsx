import { useEffect, useRef } from "react";
import { classNames } from "../../common/class-names";
import { Office } from "./platform-api";

const baseButton =
  "rounded-lg px-4 py-2 font-semibold text-center transition-opacity hover:opacity-80 disabled:opacity-40";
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

type SectionProps = {
  title: string;
  description?: string;
  /** The button of the section, beside its title. */
  action?: React.ReactNode;
  /** True while the section shows its form. */
  isOpen?: boolean;
  children?: React.ReactNode;
};

export const Section: React.FC<SectionProps> = ({ title, description, action, isOpen = false, children }) => {
  const section = useRef<HTMLElement>(null);
  const wasOpen = useRef(isOpen);
  useEffect(() => {
    // The button that opened or closed the form is gone. Without this, a keyboard user starts again at the top.
    if (wasOpen.current !== isOpen) section.current?.focus();
    wasOpen.current = isOpen;
  }, [isOpen]);
  return (
    <section
      ref={section}
      tabIndex={-1}
      aria-label={title}
      className={classNames(panelClass, "m-0 p-4 md:p-6 flex flex-col gap-4 outline-none")}
    >
      <div className="flex items-start gap-4">
        <div className="grow min-w-0">
          <h2 className="text-lg font-bold">{title}</h2>
          {description && <p className="text-sm opacity-70">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
};

/** The save button of a form, with a cancel button if the form can close. */
export const FormButtons: React.FC<{ onCancel?: () => void; children: React.ReactNode }> = ({ onCancel, children }) =>
  onCancel ? (
    <div className="flex gap-3">
      {children}
      <button type="button" className={secondaryButton} onClick={onCancel}>
        Cancel
      </button>
    </div>
  ) : (
    <>{children}</>
  );

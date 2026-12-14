import { Switch } from "@headlessui/react";
import { classNames } from "./class-names";

/**
 * A pill switch between two options. `checked` selects the right option.
 * `className` replaces the default track colour, for use on a secondary background.
 */
export const TwoOptionSwitch = ({
  checked,
  onChange,
  leftLabel,
  rightLabel,
  className = "bg-secondary-background",
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  leftLabel: React.ReactNode;
  rightLabel: React.ReactNode;
  className?: string;
}) => {
  return (
    <Switch
      checked={checked}
      onChange={onChange}
      className={classNames(
        "group relative flex h-10 w-36 shrink-0 cursor-pointer rounded-full p-1 transition-colors duration-200 ease-in-out focus:outline-none data-[focus]:outline-1 data-[focus]:outline-white",
        className,
      )}
    >
      <div
        className={classNames(
          "absolute top-1/2 transform -translate-y-1/2 left-5 z-10",
          checked ? "text-secondary-text" : "text-primary-text",
        )}
      >
        {leftLabel}
      </div>
      <div
        className={classNames(
          "absolute top-1/2 transform -translate-y-1/2 right-5 z-10",
          checked ? "text-primary-text" : "text-secondary-text",
        )}
      >
        {rightLabel}
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none inline-block h-8 w-[5rem] translate-x-0 rounded-full bg-primary-background ring-0 shadow-lg transition duration-200 ease-in-out group-data-[checked]:translate-x-[3.5rem]"
      />
    </Switch>
  );
};

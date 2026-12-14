import { Switch } from "@headlessui/react";
import { useLayoutEffect, useRef, useState } from "react";
import { classNames } from "./class-names";

/**
 * A pill switch between two options. `checked` selects the right option.
 * The pill takes the width of the selected label.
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
  const leftRef = useRef<HTMLSpanElement>(null);
  const rightRef = useRef<HTMLSpanElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number }>();

  useLayoutEffect(() => {
    const measure = () => {
      const selected = checked ? rightRef.current : leftRef.current;
      if (!selected) return;
      const next = { left: selected.offsetLeft, width: selected.offsetWidth };
      setPill((current) => (current?.left === next.left && current?.width === next.width ? current : next));
    };
    measure();
    // Labels change width when fonts load or when a label changes with the state
    const observer = new ResizeObserver(measure);
    if (leftRef.current) observer.observe(leftRef.current);
    if (rightRef.current) observer.observe(rightRef.current);
    return () => observer.disconnect();
  }, [checked]);

  return (
    <Switch
      checked={checked}
      onChange={onChange}
      className={classNames(
        "relative inline-flex shrink-0 items-center cursor-pointer rounded-full p-1 transition-colors duration-200 ease-in-out focus:outline-none data-[focus]:outline-1 data-[focus]:outline-white",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={classNames(
          "pointer-events-none absolute top-1 bottom-1 rounded-full bg-primary-background shadow-lg transition-all duration-200 ease-in-out",
          !pill && "invisible",
        )}
        style={pill}
      />
      <span
        ref={leftRef}
        className={classNames(
          "relative z-10 whitespace-nowrap px-4 py-1",
          checked ? "text-secondary-text" : "text-primary-text",
        )}
      >
        {leftLabel}
      </span>
      <span
        ref={rightRef}
        className={classNames(
          "relative z-10 whitespace-nowrap px-4 py-1",
          checked ? "text-primary-text" : "text-secondary-text",
        )}
      >
        {rightLabel}
      </span>
    </Switch>
  );
};

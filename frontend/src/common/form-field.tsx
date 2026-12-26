export const inputClass = "w-full rounded-lg px-3 py-2 text-black bg-white ring-1 ring-gray-300";

export const Field: React.FC<{ label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>> = ({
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

export const ErrorText: React.FC<{ error: Error | null }> = ({ error }) =>
  error && (
    <p role="alert" className="font-semibold">
      {error.message}
    </p>
  );

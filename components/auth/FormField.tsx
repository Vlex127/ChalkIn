import type { ComponentProps } from "react";

type FormFieldProps = {
  label: string;
  name: string;
  hint?: string;
} & Omit<ComponentProps<"input">, "className" | "id" | "name">;

export function FormField({
  label,
  name,
  hint,
  type = "text",
  ...rest
}: FormFieldProps) {
  const hintId = `${name}-hint`;

  return (
    <div>
      <label htmlFor={name} className="text-sm font-semibold text-ink/80">
        {label}
      </label>
      <input
        {...rest}
        id={name}
        name={name}
        type={type}
        aria-describedby={hint ? hintId : undefined}
        className="mt-2 min-h-12 w-full rounded-lg border border-ink/50 bg-paper px-3.5 py-2.5 text-base text-ink transition-[border-color,box-shadow,background-color] placeholder:text-ink/45 focus-visible:border-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-coral/20 disabled:cursor-not-allowed disabled:bg-ink/5"
      />
      {hint ? (
        <p id={hintId} className="mt-1.5 text-xs leading-5 text-ink/65">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type FormFieldProps = {
  label: string;
  name: string;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
};

export function FormField({
  label,
  name,
  type = "text",
  ...rest
}: FormFieldProps) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink/70">{label}</span>
      <input
        name={name}
        type={type}
        className="mt-1 w-full rounded-xl border border-ink/15 bg-white/80 px-3.5 py-2.5 text-ink outline-none transition placeholder:text-ink/30 focus:border-coral focus:ring-2 focus:ring-coral/20"
        {...rest}
      />
    </label>
  );
}

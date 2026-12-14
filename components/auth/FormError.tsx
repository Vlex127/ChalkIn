export function FormError({
  message,
  id = "auth-form-error",
}: {
  message: string | null;
  id?: string;
}) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-3 text-sm leading-6 text-red-800"
    >
      {message}
    </p>
  );
}

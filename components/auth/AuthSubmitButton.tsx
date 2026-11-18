export function AuthSubmitButton({
  pending,
  label,
  pendingLabel,
}: {
  pending: boolean;
  label: string;
  pendingLabel: string;
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-12 w-full rounded-lg bg-ink px-4 py-2.5 font-semibold text-chalk transition-colors hover:bg-ink/90 active:bg-ink/80 disabled:cursor-wait disabled:opacity-60"
    >
      <span aria-live="polite">{pending ? pendingLabel : label}</span>
    </button>
  );
}

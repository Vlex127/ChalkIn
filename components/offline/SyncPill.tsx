export type SyncPillProps = {
  online: boolean;
  pending: number;
  ready: boolean;
  className?: string;
};

export function SyncPill({
  online,
  pending,
  ready,
  className = "",
}: SyncPillProps) {
  let dot = "bg-ink/35";
  let label = "Checking sync…";

  if (ready) {
    if (!online) {
      dot = "bg-ink/40";
      label = pending > 0 ? `Offline · ${pending} saved` : "Offline";
    } else if (pending > 0) {
      dot = "bg-coral";
      label = `${pending} waiting to sync`;
    } else {
      dot = "bg-green-600";
      label = "All synced";
    }
  }

  return (
    <p
      role="status"
      aria-live="polite"
      className={`inline-flex min-h-8 items-center gap-2 rounded-full border border-ink/20 bg-paper px-3 py-1 text-xs font-semibold text-ink/80 ${className}`}
    >
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dot}`} />
      {label}
    </p>
  );
}

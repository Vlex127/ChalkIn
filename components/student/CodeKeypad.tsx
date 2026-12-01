const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

const keyClass =
  "min-h-16 rounded-lg border-2 border-ink/20 bg-paper text-2xl font-bold tabular-nums transition-colors hover:bg-chalk active:bg-ink/10 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-20 sm:text-3xl";

export function CodeKeypad({
  onDigit,
  onBackspace,
  disabled = false,
}: {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
      {DIGITS.map((digit) => (
        <button
          key={digit}
          type="button"
          disabled={disabled}
          onClick={() => onDigit(digit)}
          className={keyClass}
        >
          {digit}
        </button>
      ))}
      <button
        type="button"
        disabled={disabled}
        onClick={() => onDigit("0")}
        className={`col-span-2 ${keyClass}`}
      >
        0
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onBackspace}
        aria-label="Delete last digit"
        className={keyClass}
      >
        <span aria-hidden="true">⌫</span>
      </button>
    </div>
  );
}

type WordmarkSize = "sm" | "md" | "lg" | "xl";

const LETTERS = ["C", "h", "a", "l", "k", "I", "n"];

const sizes: Record<WordmarkSize, string> = {
  sm: "text-[1.75rem]",
  md: "text-4xl sm:text-5xl",
  lg: "text-6xl sm:text-7xl lg:text-8xl",
  xl: "text-7xl sm:text-8xl lg:text-9xl",
};

export function AnimatedWordmark({
  size = "md",
  className = "",
}: {
  size?: WordmarkSize;
  className?: string;
}) {
  return (
    <span
      className={`wordmark group relative inline-flex select-none items-center justify-center pb-[0.18em] font-display font-black leading-none tracking-[-0.065em] ${sizes[size]} ${className}`}
      role="img"
      aria-label="ChalkIn"
    >
      <span
        aria-hidden="true"
        className="wordmark-underline absolute bottom-[0.04em] left-[7%] h-[0.055em] w-[86%] origin-left -rotate-2 scale-x-0 animate-underline-enter rounded-full bg-coral"
      />
      {LETTERS.map((letter, index) => (
        <span
          key={`${letter}-${index}`}
          aria-hidden="true"
          className="wordmark-letter-wrap mr-[0.025em] inline-block -translate-y-[65px] rotate-[15deg] scale-[.6] opacity-0 animate-letter-enter"
          style={{ animationDelay: `${index * 90}ms` }}
        >
          <span
            className={`wordmark-letter inline-block ${
              index === 0 ? "text-coral" : "text-ink"
            } group-hover:animate-wordmark-bounce`}
          >
            {letter}
          </span>
        </span>
      ))}
    </span>
  );
}

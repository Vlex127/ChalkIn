type WordmarkSize = "sm" | "md" | "lg" | "xl";

const LETTERS = ["C", "h", "a", "l", "k", "I", "n"];

const sizes: Record<WordmarkSize, string> = {
  sm: "text-[1.65rem]",
  md: "text-[clamp(2.25rem,8vw,3rem)]",
  lg: "text-[clamp(3.5rem,12vw,6rem)]",
  xl: "text-[clamp(4.25rem,16vw,7rem)]",
};

export function AnimatedWordmark({
  size = "md",
  className = "",
  animated = false,
  decorative = false,
}: {
  size?: WordmarkSize;
  className?: string;
  animated?: boolean;
  decorative?: boolean;
}) {
  return (
    <span
      className={`wordmark relative inline-flex max-w-full select-none items-center justify-center pb-[0.18em] font-display font-black leading-none tracking-[-0.065em] ${sizes[size]} ${className}`}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "ChalkIn"}
      aria-hidden={decorative ? true : undefined}
      translate="no"
    >
      <span
        aria-hidden="true"
        className={`wordmark-underline absolute bottom-[0.04em] left-[7%] h-[0.055em] w-[86%] origin-left -rotate-2 rounded-full bg-coral ${
          animated ? "scale-x-0 animate-underline-enter" : "scale-x-100"
        }`}
      />
      {LETTERS.map((letter, index) => (
        <span
          key={`${letter}-${index}`}
          aria-hidden="true"
          className={`wordmark-letter-wrap mr-[0.025em] inline-block ${
            animated
              ? "-translate-y-[0.8em] rotate-[12deg] scale-[.72] opacity-0 animate-letter-enter"
              : "opacity-100"
          }`}
          style={animated ? { animationDelay: `${index * 75}ms` } : undefined}
        >
          <span
            className={`wordmark-letter inline-block ${
              index === 0 ? "text-coral" : "text-ink"
            }`}
          >
            {letter}
          </span>
        </span>
      ))}
    </span>
  );
}

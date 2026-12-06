import { cn } from "@/lib/utils";

export interface MarqueeProps {
  items: string[];
  label?: string;
  minItems?: number;
  durationSeconds?: number;
  className?: string;
}

export function Marquee({
  items,
  label = "Startups in our directory",
  minItems = 6,
  durationSeconds = 52,
  className,
}: MarqueeProps) {
  if (items.length < minItems) {
    return null;
  }

  const clampedDuration = Math.max(40, Math.min(60, durationSeconds));

  return (
    <section
      aria-label={label}
      className={cn(
        "overflow-x-clip border-b border-[var(--border-hairline)] bg-white py-9 sm:py-11",
        className
      )}
    >
      <div className="fr-container">
        <p className="mb-5 text-center text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {label}
        </p>

        <div className="fr-marquee-wrapper mx-auto w-full">
          <div
            className="fr-marquee-track"
            style={
              {
                "--marquee-duration": `${clampedDuration}s`,
              } as React.CSSProperties
            }
          >
            <ul className="fr-marquee-list flex shrink-0 items-center">
              {items.map((name, index) => (
                <li
                  key={`a-${index}-${name}`}
                  className="shrink-0 px-5 sm:px-7"
                >
                  <span className="block max-w-[240px] truncate whitespace-nowrap text-sm font-medium text-[var(--text-muted)]">
                    {name}
                  </span>
                </li>
              ))}
            </ul>

            <ul
              aria-hidden="true"
              className="fr-marquee-list fr-marquee-duplicate flex shrink-0 items-center"
            >
              {items.map((name, index) => (
                <li
                  key={`b-${index}-${name}`}
                  className="shrink-0 px-5 sm:px-7"
                >
                  <span className="block max-w-[240px] truncate whitespace-nowrap text-sm font-medium text-[var(--text-muted)]">
                    {name}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

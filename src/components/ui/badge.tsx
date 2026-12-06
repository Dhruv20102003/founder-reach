import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium leading-none whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "bg-[var(--bg-section)] text-[var(--text-muted)]",
        accent: "bg-[var(--accent-tint)] text-[var(--accent-tint-text)]",
        solidAccent: "bg-[var(--accent)] text-white",
        success: "bg-[var(--success-tint)] text-[var(--success-text)]",
        warning: "bg-[var(--warning-tint)] text-[var(--warning-text)]",
        danger: "bg-[var(--danger-tint)] text-[var(--danger)]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export interface ChipProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  showPlus?: boolean;
}

export function Chip({
  className,
  selected = false,
  showPlus = true,
  children,
  ...props
}: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-all duration-200 sm:min-h-9 sm:px-3 sm:py-1.5",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-white",
        selected
          ? "fr-chip-pop border-[var(--accent)]/30 bg-[var(--accent-tint)] text-[var(--accent-tint-text)]"
          : "border-[var(--border-hairline)] bg-white text-[var(--text-muted)] hover:border-[var(--text-muted)]/40 hover:text-[var(--text-primary)]",
        className
      )}
      {...props}
    >
      {showPlus && (
        <Plus
          aria-hidden="true"
          className={cn(
            "h-3.5 w-3.5 transition-transform duration-200",
            selected && "rotate-45"
          )}
        />
      )}
      <span>{children}</span>
    </button>
  );
}

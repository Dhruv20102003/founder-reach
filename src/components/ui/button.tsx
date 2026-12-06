import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  [
    "group inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold",
    "transition-[background-color,color,border-color,transform] duration-200 ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-white",
    "disabled:pointer-events-none disabled:opacity-50",
    "cursor-pointer whitespace-nowrap",
  ].join(" "),
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] shadow-sm",
        secondary:
          "border border-[var(--border-hairline)] bg-white text-[var(--text-primary)] hover:bg-[var(--bg-section)]",
        destructive:
          "border border-[var(--danger-border)] bg-white text-[var(--danger)] hover:bg-[var(--danger-tint)]",
        quiet:
          "bg-transparent text-[var(--text-muted)] hover:bg-[var(--bg-section)] hover:text-[var(--text-primary)]",
      },
      size: {
        default: "min-h-11 px-5 py-2.5 text-sm",
        sm: "min-h-11 px-4 py-2 text-xs sm:min-h-9 sm:px-3.5 sm:py-1.5",
        lg: "min-h-12 px-6 py-3 text-base",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  withArrow?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, withArrow = false, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        <span>{children}</span>
        {withArrow && (
          <ArrowRight
            aria-hidden="true"
            className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-[2px] motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
          />
        )}
      </button>
    );
  }
);
Button.displayName = "Button";

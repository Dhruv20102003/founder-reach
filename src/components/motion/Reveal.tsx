"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  disabled?: boolean;
}

export function Reveal({
  children,
  className,
  delayMs = 0,
  disabled = false,
}: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  // Default HTML renders visible so nothing is ever hidden without JS
  const [state, setState] = useState<"visible" | "hidden">("visible");
  const doneRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion || disabled || doneRef.current) return;
    if (typeof IntersectionObserver === "undefined") return;

    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.92) {
      doneRef.current = true;
      return;
    }

    // Defer setting initial off-screen hidden state via rAF so it's async & smooth
    let rafId = 0;
    let observer: IntersectionObserver | null = null;

    rafId = window.requestAnimationFrame(() => {
      if (doneRef.current) return;
      setState("hidden");
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              doneRef.current = true;
              setState("visible");
              observer?.disconnect();
              break;
            }
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.05 }
      );
      observer.observe(el);
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [disabled, reducedMotion]);

  const effectiveState = reducedMotion || disabled ? "visible" : state;
  const clampedDelay = Math.max(0, Math.min(480, delayMs));

  return (
    <div
      ref={ref}
      data-reveal={effectiveState}
      style={
        clampedDelay > 0 && effectiveState === "visible"
          ? { transitionDelay: `${clampedDelay}ms` }
          : undefined
      }
      className={cn("fr-reveal", className)}
    >
      {children}
    </div>
  );
}

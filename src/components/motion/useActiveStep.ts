"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function useActiveStep(stepCount: number) {
  const [activeStep, setActiveStep] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef(0);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const nodes = Array.from(
      container.querySelectorAll<HTMLElement>("[data-step-index]")
    );
    if (nodes.length === 0) return;

    let rafId = 0;

    const measure = () => {
      rafId = 0;
      const focalY = window.innerHeight * 0.42;

      const centers = nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return rect.top + rect.height / 2;
      });

      const firstCenter = centers[0] ?? 0;
      const lastCenter = centers[centers.length - 1] ?? firstCenter;
      const span = Math.max(1, lastCenter - firstCenter);

      // Continuous progress along the step column (from slight lead-in to 100%)
      const rawProgress = clamp01((focalY - firstCenter) / span);
      const visualProgress = 0.1 + rawProgress * 0.9;

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleY(${visualProgress.toFixed(4)})`;
      }

      // Find nearest step center to the viewport focal line with light hysteresis
      let bestIdx = activeRef.current;
      let bestDist = Infinity;

      for (let i = 0; i < centers.length; i++) {
        const dist = Math.abs((centers[i] ?? 0) - focalY);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }

      const currentDist = Math.abs(
        (centers[activeRef.current] ?? 0) - focalY
      );
      if (bestIdx !== activeRef.current && bestDist + 14 < currentDist) {
        activeRef.current = bestIdx;
        setActiveStep(bestIdx);
      }
    };

    const scheduleMeasure = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", scheduleMeasure, { passive: true });
    window.addEventListener("resize", scheduleMeasure, { passive: true });

    return () => {
      window.removeEventListener("scroll", scheduleMeasure);
      window.removeEventListener("resize", scheduleMeasure);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [stepCount]);

  const scrollToStep = useCallback(
    (index: number) => {
      activeRef.current = index;
      setActiveStep(index);

      const container = containerRef.current;
      if (!container) return;
      const target = container.querySelector<HTMLElement>(
        `[data-step-index="${index}"]`
      );
      if (!target) return;

      const rect = target.getBoundingClientRect();
      const targetCenter = window.scrollY + rect.top + rect.height / 2;
      const focalOffset = window.innerHeight * 0.42;

      window.scrollTo({
        top: Math.max(0, targetCenter - focalOffset),
        behavior: reducedMotion ? "auto" : "smooth",
      });
    },
    [reducedMotion]
  );

  return { activeStep, scrollToStep, containerRef, progressBarRef };
}

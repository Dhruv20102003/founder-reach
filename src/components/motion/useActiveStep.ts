"use client";

import { useEffect, useRef, useState } from "react";

export function useActiveStep(stepCount: number) {
  const [activeStep, setActiveStep] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === "undefined") return;

    const nodes = Array.from(
      container.querySelectorAll<HTMLElement>("[data-step-index]")
    );
    if (nodes.length === 0) return;

    const ratios = new Array<number>(stepCount).fill(0);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const idxAttr = entry.target.getAttribute("data-step-index");
          const idx = idxAttr !== null ? Number(idxAttr) : -1;
          if (idx >= 0 && idx < stepCount) {
            ratios[idx] = entry.isIntersecting ? entry.intersectionRatio : 0;
          }
        }

        let bestIdx = -1;
        let bestRatio = 0;
        for (let i = 0; i < ratios.length; i++) {
          if (ratios[i]! > bestRatio) {
            bestRatio = ratios[i]!;
            bestIdx = i;
          }
        }

        if (bestIdx >= 0) {
          setActiveStep(bestIdx);
        }
      },
      {
        rootMargin: "-36% 0px -36% 0px",
        threshold: [0, 0.25, 0.5, 0.75, 1],
      }
    );

    for (const node of nodes) {
      observer.observe(node);
    }

    return () => observer.disconnect();
  }, [stepCount]);

  return { activeStep, setActiveStep, containerRef };
}

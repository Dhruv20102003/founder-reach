"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { usePrefersReducedMotion } from "@/components/motion/usePrefersReducedMotion";
import { BackgroundWorkspace } from "@/components/profile/BackgroundWorkspace";
import type { FactType, ProfileDto } from "@/modules/profile";

interface HomeExperienceProps {
  initialProfile: ProfileDto | null;
  aiConfigured: boolean;
  factTypes: FactType[];
  howItWorksSlot?: React.ReactNode;
  afterFormSlot?: React.ReactNode;
}

export function HomeExperience({
  initialProfile,
  aiConfigured,
  factTypes,
  howItWorksSlot,
  afterFormSlot,
}: HomeExperienceProps) {
  const [profile, setProfile] = useState<ProfileDto | null>(initialProfile);
  const [sampleLoadCount, setSampleLoadCount] = useState(0);
  const [heroBusy, setHeroBusy] = useState(false);
  const [heroError, setHeroError] = useState<string | null>(null);
  const [heroStatus, setHeroStatus] = useState<string | null>(null);

  const reducedMotion = usePrefersReducedMotion();
  const orbALayerRef = useRef<HTMLDivElement>(null);
  const orbBLayerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layerA = orbALayerRef.current;
    const layerB = orbBLayerRef.current;
    if (reducedMotion) {
      if (layerA) layerA.style.transform = "";
      if (layerB) layerB.style.transform = "";
      return;
    }

    let rafId = 0;

    const applyParallax = () => {
      rafId = 0;
      const y = Math.min(600, Math.max(0, window.scrollY));
      const offsetA = Math.min(40, y * 0.066);
      const offsetB = -Math.min(30, y * 0.05);
      if (orbALayerRef.current) {
        orbALayerRef.current.style.transform = `translate3d(0, ${offsetA.toFixed(1)}px, 0)`;
      }
      if (orbBLayerRef.current) {
        orbBLayerRef.current.style.transform = `translate3d(0, ${offsetB.toFixed(1)}px, 0)`;
      }
    };

    const onScroll = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(applyParallax);
    };

    applyParallax();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  async function handleHeroSampleProfile() {
    setHeroBusy(true);
    setHeroError(null);
    setHeroStatus(null);
    try {
      const res = await fetch("/api/profile/sample", { method: "POST" });
      const json = (await res.json()) as {
        profile?: ProfileDto;
        error?: string;
      };
      if (!res.ok || !json.profile) {
        setHeroError(json.error ?? "Failed to load sample profile.");
        return;
      }
      setProfile(json.profile);
      setSampleLoadCount((c) => c + 1);
      setHeroStatus(
        "Loaded fictional sample profile with confirmed facts. Review below or jump to Ranked People."
      );
      const target = document.getElementById("background-form");
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch {
      setHeroError("Network error while loading sample profile.");
    } finally {
      setHeroBusy(false);
    }
  }

  return (
    <div>
      {/* Hero on soft layered CSS gradient panel with bottom fade into white */}
      <section
        aria-labelledby="hero-heading"
        className="fr-gradient-panel -mt-16 pt-28 pb-36 sm:pt-36 sm:pb-52"
      >
        <div
          ref={orbALayerRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          <div className="fr-gradient-orb-a" />
        </div>
        <div
          ref={orbBLayerRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          <div className="fr-gradient-orb-b" />
        </div>
        <div aria-hidden="true" className="fr-hero-bottom-fade" />

        <div className="fr-container relative z-10">
          <div className="mx-auto max-w-3xl text-center">
            <h1
              id="hero-heading"
              className="fr-hero-enter font-display text-[clamp(2.75rem,6.2vw,4.5rem)] text-[var(--text-primary)]"
            >
              Write to founders you actually have something in common with.
            </h1>

            <p className="fr-hero-enter-1 mx-auto mt-6 max-w-xl text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
              Upload your CV, confirm what is true, and draft concise outreach
              grounded only in shared background.
            </p>

            <div className="fr-hero-enter-2 mt-9 flex flex-wrap items-center justify-center gap-4">
              <a
                href="#background-form"
                className={buttonVariants({ variant: "primary", size: "lg" })}
              >
                <span>Get started</span>
                <ArrowRight
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-[2px] motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                />
              </a>

              <button
                type="button"
                onClick={() => void handleHeroSampleProfile()}
                disabled={heroBusy}
                className="inline-flex min-h-11 cursor-pointer items-center rounded-full px-4 py-2 text-sm font-medium text-[var(--text-muted)] underline decoration-[var(--border-hairline)] underline-offset-4 transition-colors hover:text-[var(--text-primary)] hover:decoration-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 disabled:opacity-50"
              >
                {heroBusy ? "Loading sample..." : "Try with a sample profile"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {howItWorksSlot}

      <section
        id="background-form"
        aria-label="Your background and preferences"
        className="fr-section fr-section-soft-tint"
      >
        <div className="fr-container">
          <div className="fr-form-container">
            <BackgroundWorkspace
              key={sampleLoadCount}
              profile={profile}
              onProfileChange={setProfile}
              aiConfigured={aiConfigured}
              factTypes={factTypes}
              externalStatusMessage={heroStatus}
              externalErrorMessage={heroError}
              onClearExternalMessages={() => {
                setHeroStatus(null);
                setHeroError(null);
              }}
            />
          </div>
        </div>
      </section>

      {afterFormSlot}
    </div>
  );
}

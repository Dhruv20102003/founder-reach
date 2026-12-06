"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Reveal } from "@/components/motion/Reveal";
import { useActiveStep } from "@/components/motion/useActiveStep";
import { cn } from "@/lib/utils";

interface StepSpec {
  number: string;
  title: string;
  description: string;
  previewTitle: string;
  previewBadge: string;
}

const HOW_IT_WORKS_STEPS: StepSpec[] = [
  {
    number: "01",
    title: "Add your background",
    description:
      "Upload a CV PDF or enter facts directly. Review and confirm every school, project, skill, and target city before it shapes your outreach.",
    previewTitle: "Confirmed Profile Facts",
    previewBadge: "Sample",
  },
  {
    number: "02",
    title: "Find the right founders",
    description:
      "Rank startup founders deterministically by shared tech stack, sector, city, college, or past company — with transparent point reasons.",
    previewTitle: "Ranked Founders",
    previewBadge: "Sample",
  },
  {
    number: "03",
    title: "Review your email",
    description:
      "Draft a short, plain-English email built strictly from confirmed facts. Inspect every fact cited and test-send to your own inbox first.",
    previewTitle: "Grounded Draft & Fact Check",
    previewBadge: "Sample",
  },
  {
    number: "04",
    title: "Track outreach",
    description:
      "Keep notes, follow-up dates, and stages from Drafted through Meeting cleanly separated from test sends.",
    previewTitle: "Outreach Pipeline",
    previewBadge: "Sample",
  },
];

function StepPreviewCard({ stepIndex }: { stepIndex: number }) {
  if (stepIndex === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
          <div>
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Sample Profile
            </p>
            <p className="text-base font-semibold text-[var(--text-primary)]">
              Kiran Sample
            </p>
          </div>
          <Badge variant="success">6 / 6 Confirmed</Badge>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between rounded-[12px] bg-[var(--bg-section)] px-3.5 py-2.5">
            <span className="text-[var(--text-primary)]">
              Open-source UPI reconciliation CLI
            </span>
            <Badge variant="accent">project</Badge>
          </div>
          <div className="flex items-center justify-between rounded-[12px] bg-[var(--bg-section)] px-3.5 py-2.5">
            <span className="text-[var(--text-primary)]">
              TypeScript, PostgreSQL
            </span>
            <Badge variant="neutral">skills</Badge>
          </div>
          <div className="flex items-center justify-between rounded-[12px] bg-[var(--bg-section)] px-3.5 py-2.5">
            <span className="text-[var(--text-primary)]">
              Fintech · Bengaluru
            </span>
            <Badge variant="neutral">preferences</Badge>
          </div>
        </div>
      </div>
    );
  }

  if (stepIndex === 1) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Top Matches for Kiran Sample
          </p>
          <span className="text-xs text-[var(--text-muted)]">Deterministic</span>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between rounded-[12px] bg-[var(--bg-section)] px-3.5 py-3">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                1. Aarav Sample · Sample Fintech Labs
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Shared TypeScript, PostgreSQL + Fintech
              </p>
            </div>
            <Badge variant="solidAccent">60 pts</Badge>
          </div>

          <div className="flex items-center justify-between rounded-[12px] bg-[var(--bg-section)] px-3.5 py-3">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                2. Meera Demo · Demo Logistics AI
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Shared Python background
              </p>
            </div>
            <Badge variant="accent">25 pts</Badge>
          </div>

          <div className="flex items-center justify-between rounded-[12px] bg-[var(--bg-section)] px-3.5 py-3">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                3. Rohan Example · Example HealthTech
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Shared PostgreSQL skill
              </p>
            </div>
            <Badge variant="neutral">15 pts</Badge>
          </div>
        </div>
      </div>
    );
  }

  if (stepIndex === 2) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
          <div>
            <p className="text-xs text-[var(--text-muted)]">
              To: Aarav Sample (a***v@sample.example)
            </p>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Backend Engineering Intern chat
            </p>
          </div>
          <Badge variant="accent">86 words</Badge>
        </div>

        <div className="space-y-2.5 rounded-[12px] bg-[var(--bg-section)] p-4 text-xs leading-relaxed text-[var(--text-primary)]">
          <p>Hi Aarav,</p>
          <p>
            I am Kiran Sample, looking for a Backend Engineering Intern role,
            and one of my projects is open-source UPI reconciliation CLI.
          </p>
          <p>
            I noticed Sample Fintech Labs works with TypeScript and PostgreSQL,
            which matches my skills. Could we schedule a 15-minute chat?
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge variant="success">4 confirmed facts cited</Badge>
          <Badge variant="neutral">Test-only inbox lock</Badge>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-[12px] bg-[var(--bg-section)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Test Sent</p>
          <p className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
            1
          </p>
        </div>
        <div className="rounded-[12px] bg-[var(--accent-tint)] p-3">
          <p className="text-[11px] text-[var(--accent-tint-text)]">Contacted</p>
          <p className="mt-1 text-lg font-semibold text-[var(--accent-tint-text)]">
            1
          </p>
        </div>
        <div className="rounded-[12px] bg-[var(--success-tint)] p-3">
          <p className="text-[11px] text-[var(--success-text)]">Replied</p>
          <p className="mt-1 text-lg font-semibold text-[var(--success-text)]">
            0
          </p>
        </div>
      </div>

      <div className="space-y-2 text-xs">
        <div className="flex items-center justify-between rounded-[12px] border border-[var(--border-hairline)] px-3.5 py-2.5">
          <span className="font-medium text-[var(--text-primary)]">
            Aarav Sample · Sample Fintech Labs
          </span>
          <Badge variant="accent">Contacted</Badge>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--border-hairline)] px-3.5 py-2.5">
          <span className="min-w-0 font-medium text-[var(--text-primary)]">
            Meera Demo · Demo Logistics AI
          </span>
          <Badge variant="warning" className="shrink-0">
            Test Sent (Not Contacted)
          </Badge>
        </div>
      </div>
    </div>
  );
}

export function HowItWorksStepper() {
  const { activeStep, scrollToStep, containerRef, progressBarRef } =
    useActiveStep(HOW_IT_WORKS_STEPS.length);

  const activeSpec = HOW_IT_WORKS_STEPS[activeStep] ?? HOW_IT_WORKS_STEPS[0]!;

  return (
    <section
      aria-labelledby="how-it-works-heading"
      className="fr-section bg-white"
    >
      <div className="fr-container">
        <Reveal>
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
              How it works
            </p>
            <h2
              id="how-it-works-heading"
              className="font-display mt-2 text-[clamp(2rem,4vw,3rem)] text-[var(--text-primary)]"
            >
              Four calm steps from CV to honest outreach.
            </h2>
          </div>
        </Reveal>

        {/* Desktop 2-column sticky stepper */}
        <div className="mt-14 hidden lg:grid lg:grid-cols-12 lg:items-start lg:gap-12">
          {/* Left column: continuous GPU-accelerated progress rail + 4 spacious step cards */}
          <div className="relative col-span-6 py-4 pl-8">
            <div
              aria-hidden="true"
              className="absolute bottom-10 left-2 top-10 w-[2px] rounded-full bg-[var(--border-hairline)]"
            >
              <div
                ref={progressBarRef}
                className="h-full w-full origin-top rounded-full bg-[var(--accent)] will-change-transform"
                style={{ transform: "scaleY(0.1)" }}
              />
            </div>

            <div ref={containerRef} className="space-y-14">
              {HOW_IT_WORKS_STEPS.map((step, index) => {
                const isActive = index === activeStep;
                return (
                  <div
                    key={step.number}
                    data-step-index={index}
                    className={cn(
                      "transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                      isActive ? "opacity-100" : "opacity-45 hover:opacity-80"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => scrollToStep(index)}
                      aria-current={isActive ? "step" : undefined}
                      className={cn(
                        "w-full cursor-pointer rounded-[20px] p-7 text-left transition-[background-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2",
                        isActive
                          ? "bg-[var(--bg-section)] ring-1 ring-[var(--border-hairline)]/80"
                          : "bg-transparent"
                      )}
                    >
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                        Step {step.number}
                      </span>
                      <h3 className="font-display mt-1.5 text-3xl text-[var(--text-primary)]">
                        {step.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-muted)]">
                        {step.description}
                      </p>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right column: sticky floating Sample preview card with smooth crossfade stack */}
          <div className="col-span-6 lg:sticky lg:top-28">
            <div className="fr-gradient-panel rounded-[28px] p-6 sm:p-8">
              <div aria-hidden="true" className="fr-gradient-orb-a" />
              <div aria-hidden="true" className="fr-gradient-orb-b" />

              <Card className="relative z-10 overflow-hidden">
                <CardContent className="p-6 sm:p-8">
                  <div className="mb-5 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)] transition-opacity duration-300">
                      {activeSpec.previewTitle}
                    </span>
                    <Badge variant="neutral">
                      {activeSpec.previewBadge} Preview
                    </Badge>
                  </div>

                  {/* Layered grid keeps card height locked so swaps never cause vertical layout jumps */}
                  <div className="grid">
                    {HOW_IT_WORKS_STEPS.map((step, index) => {
                      const isActive = index === activeStep;
                      return (
                        <div
                          key={step.number}
                          aria-hidden={!isActive}
                          className={cn(
                            "col-start-1 row-start-1 transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                            isActive
                              ? "pointer-events-auto translate-y-0 opacity-100"
                              : "pointer-events-none translate-y-2 opacity-0"
                          )}
                        >
                          <StepPreviewCard stepIndex={index} />
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>

        {/* Mobile/tablet stacked layout: no sticky, simple reveal per step */}
        <div className="mt-10 space-y-6 lg:hidden">
          {HOW_IT_WORKS_STEPS.map((step, index) => (
            <Reveal key={step.number} delayMs={index * 60}>
              <Card className="border border-[var(--border-hairline)]">
                <CardContent className="space-y-4 p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                      Step {step.number}
                    </span>
                    <Badge variant="neutral">{step.previewBadge}</Badge>
                  </div>
                  <div>
                    <h3 className="font-display text-2xl text-[var(--text-primary)]">
                      {step.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
                      {step.description}
                    </p>
                  </div>
                  <div className="border-t border-[var(--border-hairline)] pt-4">
                    <StepPreviewCard stepIndex={index} />
                  </div>
                </CardContent>
              </Card>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

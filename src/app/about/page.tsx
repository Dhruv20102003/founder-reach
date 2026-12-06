import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "About — Founder Reach",
  description:
    "How Founder Reach ranks startups, keeps outreach grounded in confirmed facts, and handles your CV and privacy.",
};

const WORKFLOW_STEPS = [
  {
    number: "01",
    title: "Add your background",
    detail:
      "Upload a text-based PDF CV (up to 5 MB) or add facts manually. You can also load a fictional sample profile. Review, edit, or unconfirm every fact and confirm your name before it shapes matching or email drafts.",
  },
  {
    number: "02",
    title: "Find the right founders",
    detail:
      "Rank startup founders deterministically from your confirmed facts against stored directory fields. Filter by search query, city, or sector, and inspect each point awarded before drafting.",
  },
  {
    number: "03",
    title: "Review your email",
    detail:
      "Generate a short 60–100 word plain-English note assembled from your confirmed facts and stored company records. Inspect the cited fact map, edit freely, and test-send to the owner inbox first.",
  },
  {
    number: "04",
    title: "Track outreach",
    detail:
      "Manage stages (Drafted, Test Sent, Contacted, Replied, Meeting, Closed), follow-up dates, notes, and append-only event history. Test sends never count as contacted.",
  },
];

export default function AboutPage() {
  const repoUrl = process.env.NEXT_PUBLIC_REPO_URL?.trim() || "";
  const methodologyUrl = process.env.NEXT_PUBLIC_METHODOLOGY_URL?.trim() || "";

  return (
    <div className="bg-[var(--bg-page)]">
      {/* Intro band */}
      <section aria-labelledby="about-heading" className="pt-14 pb-10 sm:pt-20 sm:pb-14">
        <div className="fr-container">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
              About Founder Reach
            </p>
            <h1
              id="about-heading"
              className="font-display mt-2 text-[clamp(2.5rem,5.5vw,4rem)] text-[var(--text-primary)]"
            >
              Calm, honest cold outreach built on shared facts.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
              Founder Reach is a demonstration project for students and
              early-career engineers reaching out to Indian startup founders
              about internships and first roles.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/#background-form"
                className={buttonVariants({ variant: "primary" })}
              >
                <span>Open Background Setup</span>
                <ArrowRight
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-[2px] motion-reduce:transition-none"
                />
              </Link>
              <Link
                href="/people"
                className={buttonVariants({ variant: "secondary" })}
              >
                Browse Ranked Founders
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Main editorial sections */}
      <div className="fr-container space-y-12 pb-12 sm:space-y-16 sm:pb-16">
        <Reveal>
          <section aria-labelledby="about-what-heading" className="max-w-3xl space-y-3">
            <h2
              id="about-what-heading"
              className="font-display text-3xl text-[var(--text-primary)]"
            >
              What it is
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
              Instead of guessing flattering icebreakers, Founder Reach compares
              what you have actually built, studied, or worked on with a small
              hand-curated startup directory. Every score and every sentence in
              a draft traces back to stored facts you can inspect side by side.
            </p>
          </section>
        </Reveal>

        <Reveal delayMs={60}>
          <section aria-labelledby="about-steps-heading" className="space-y-6">
            <h2
              id="about-steps-heading"
              className="font-display text-3xl text-[var(--text-primary)]"
            >
              How it works
            </h2>
            <div className="grid gap-5 md:grid-cols-2">
              {WORKFLOW_STEPS.map((step) => (
                <Card
                  key={step.number}
                  className="border border-[var(--border-hairline)]"
                >
                  <CardContent className="space-y-2 p-6 sm:p-7">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                      Step {step.number}
                    </span>
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                      {step.detail}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        </Reveal>

        <div className="grid gap-10 md:grid-cols-2">
          <Reveal>
            <section aria-labelledby="about-truth-heading" className="space-y-3">
              <h2
                id="about-truth-heading"
                className="font-display text-3xl text-[var(--text-primary)]"
              >
                How emails stay true
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                The intro, shared-point sentences, and sign-off are assembled in
                code using fixed patterns over confirmed profile facts and
                stored founder/company fields. The AI returns only a subject
                line and a one-sentence closing question, both validated to
                reject placeholders, buzzwords, or claims about either person.
                The &ldquo;How this email was written&rdquo; panel lists only the
                facts present in the final text, and final review always stays
                with you.
              </p>
            </section>
          </Reveal>

          <Reveal delayMs={70}>
            <section aria-labelledby="about-privacy-heading" className="space-y-3">
              <h2
                id="about-privacy-heading"
                className="font-display text-3xl text-[var(--text-primary)]"
              >
                Your data and privacy
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                Uploaded PDF files and full extracted text are discarded
                immediately after structured fact extraction; neither is saved
                to the database or logs. When an AI provider is configured, text
                is sent once to extract education, companies, skills, projects,
                and interests (otherwise local rule-based extraction runs). Data
                is isolated per browser workspace cookie, emails on public pages
                are masked, and &ldquo;Delete my data&rdquo; erases your profile,
                facts, drafts, and tracker records.
              </p>
            </section>
          </Reveal>

          <Reveal>
            <section aria-labelledby="about-ranking-heading" className="space-y-3">
              <h2
                id="about-ranking-heading"
                className="font-display text-3xl text-[var(--text-primary)]"
              >
                How the ranking works
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                Ranking is deterministic rather than black-box. Confirmed facts
                score points across shared tech stack and skills (up to 30 pts),
                sector match (20 pts), city match (15 pts), shared education
                (15 pts), past company overlap (15 pts), and shared domain
                interests (10 pts). A reason only appears when both your
                confirmed profile and the founder&rsquo;s stored record share a
                matching value.
              </p>
            </section>
          </Reveal>

          <Reveal delayMs={70}>
            <section aria-labelledby="about-directory-heading" className="space-y-3">
              <h2
                id="about-directory-heading"
                className="font-display text-3xl text-[var(--text-primary)]"
              >
                How the directory is built
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                The directory is curated by hand from public startup sources and
                a contact-data export. Every stored address displays its exact
                trust status (<code className="text-xs">imported_unverified</code>,{" "}
                <code className="text-xs">published</code>,{" "}
                <code className="text-xs">guessed</code>,{" "}
                <code className="text-xs">domain_ok</code>, or{" "}
                <code className="text-xs">verified</code>). A{" "}
                <code className="text-xs">domain_ok</code> status checks DNS MX
                records only and never proves a mailbox exists.
              </p>
            </section>
          </Reveal>
        </div>

        <Reveal>
          <section
            aria-labelledby="about-limits-heading"
            className="max-w-3xl space-y-6 pt-4"
          >
            <div className="space-y-3">
              <h2
                id="about-limits-heading"
                className="font-display text-3xl text-[var(--text-primary)]"
              >
                Limits of this version
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                Founder Reach never emails founders directly: every test send is
                server-locked to the site owner&rsquo;s configured inbox and
                never increments contacted metrics. The startup directory is
                small and hand-built, and manual edits are always recommended
                before using any draft outside the app.
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-2xl text-[var(--text-primary)]">
                Built with
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Next.js, TypeScript, PostgreSQL, Drizzle ORM, Tailwind CSS,
                Nodemailer, unpdf, and an open-weight language model through an
                OpenAI-compatible API.
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-2xl text-[var(--text-primary)]">
                Links
              </h2>
              <div className="flex flex-wrap items-center gap-5 text-sm">
                <Link
                  href="/"
                  className="inline-flex min-h-11 items-center text-[var(--accent)] underline underline-offset-4 sm:min-h-0"
                >
                  Back to Home
                </Link>
                <Link
                  href="/people"
                  className="inline-flex min-h-11 items-center text-[var(--accent)] underline underline-offset-4 sm:min-h-0"
                >
                  Ranked Founders
                </Link>
                {repoUrl && (
                  <a
                    href={repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center text-[var(--accent)] underline underline-offset-4 sm:min-h-0"
                  >
                    GitHub
                  </a>
                )}
                {methodologyUrl && (
                  <a
                    href={methodologyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center text-[var(--accent)] underline underline-offset-4 sm:min-h-0"
                  >
                    Methodology
                  </a>
                )}
              </div>
            </div>
          </section>
        </Reveal>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    step: 1,
    label: "Background",
    href: "/",
    match: (p: string) => p === "/",
  },
  {
    step: 2,
    label: "People",
    href: "/people",
    match: (p: string) => p === "/people",
  },
  {
    step: 3,
    label: "Draft",
    href: "/people",
    match: (p: string) => p.startsWith("/people/"),
  },
  {
    step: 4,
    label: "Tracker",
    href: "/tracker",
    match: (p: string) => p === "/tracker",
  },
];

export function StepFlowNav() {
  const pathname = usePathname() ?? "/";
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const activeStep = STEPS.find((s) => s.match(pathname));
  const isAdmin = pathname.startsWith("/admin");
  const isAbout = pathname === "/about";

  return (
    <header
      className={cn(
        "sticky top-0 z-40 h-16 w-full border-b transition-[background-color,border-color,backdrop-filter] duration-300 motion-reduce:transition-none",
        scrolled || mobileOpen
          ? "border-[var(--border-hairline)] bg-white/85 backdrop-blur-md"
          : "border-transparent bg-transparent"
      )}
    >
      <div className="fr-container flex h-full items-center justify-between gap-4">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="inline-flex min-h-11 items-center text-base font-semibold tracking-tight text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-white rounded-full px-1"
        >
          Founder Reach
        </Link>

        {/* Desktop center step pills */}
        <nav
          aria-label="Outreach steps"
          className="hidden items-center gap-1 rounded-full bg-white/70 p-1 ring-1 ring-[var(--border-hairline)]/80 backdrop-blur-sm md:flex"
        >
          {STEPS.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-9 items-center rounded-full px-4 py-1.5 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2",
                  active
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop quiet About and Admin links */}
        <div className="hidden items-center gap-1 md:flex">
          <Link
            href="/about"
            aria-current={isAbout ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2",
              isAbout
                ? "text-[var(--accent)] underline underline-offset-4"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            )}
          >
            About
          </Link>
          <Link
            href="/admin"
            aria-current={isAdmin ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2",
              isAdmin
                ? "text-[var(--accent)] underline underline-offset-4"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            )}
          >
            Admin
          </Link>
        </div>

        {/* Mobile compact indicator + menu toggle */}
        <div className="flex items-center gap-2 md:hidden">
          <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-[var(--text-muted)] ring-1 ring-[var(--border-hairline)]">
            {isAdmin
              ? "Admin"
              : isAbout
                ? "About"
                : activeStep
                  ? `Step ${activeStep.step} of 4`
                  : "Step 1 of 4"}
          </span>
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMobileOpen((open) => !open)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-white text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
          >
            {mobileOpen ? (
              <X aria-hidden="true" className="h-5 w-5" />
            ) : (
              <Menu aria-hidden="true" className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile collapsible menu */}
      {mobileOpen && (
        <nav
          id="mobile-nav-menu"
          aria-label="Mobile outreach steps"
          className="border-b border-[var(--border-hairline)] bg-white px-4 pb-4 pt-2 shadow-sm md:hidden"
        >
          <div className="flex flex-col gap-1">
            {STEPS.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex min-h-11 items-center justify-between rounded-full px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
                    active
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--text-muted)] hover:bg-[var(--bg-section)] hover:text-[var(--text-primary)]"
                  )}
                >
                  <span>{item.label}</span>
                  <span className="text-xs opacity-80">Step {item.step}</span>
                </Link>
              );
            })}
            <Link
              href="/about"
              aria-current={isAbout ? "page" : undefined}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "mt-1 flex min-h-11 items-center justify-between rounded-full border-t border-[var(--border-hairline)] px-4 pt-1 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
                isAbout ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
              )}
            >
              <span>About</span>
            </Link>
            <Link
              href="/admin"
              aria-current={isAdmin ? "page" : undefined}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex min-h-11 items-center justify-between rounded-full px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
                isAdmin ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
              )}
            >
              <span>Admin</span>
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}

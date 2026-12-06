"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClosingAboutBand } from "@/components/home/ClosingAboutBand";

export function SiteFooter() {
  const pathname = usePathname() ?? "/";

  if (pathname === "/") {
    return <ClosingAboutBand ctaHref="#background-form" />;
  }

  if (pathname === "/about") {
    return <ClosingAboutBand ctaHref="/#background-form" />;
  }

  return (
    <footer className="mt-16 bg-[var(--bg-page)] py-10">
      <div className="fr-container flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-6 text-xs text-[var(--text-muted)]">
        <span>Founder Reach · demonstration project</span>
        <nav aria-label="Footer links" className="flex items-center gap-5">
          <Link
            href="/about"
            className="inline-flex min-h-11 items-center transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 sm:min-h-0"
          >
            About
          </Link>
          <Link
            href="/admin"
            className="inline-flex min-h-11 items-center transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 sm:min-h-0"
          >
            Admin
          </Link>
        </nav>
      </div>
    </footer>
  );
}

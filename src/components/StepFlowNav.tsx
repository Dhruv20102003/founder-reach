"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const STEPS = [
  { label: "1. Background", href: "/", match: (p: string) => p === "/" },
  {
    label: "2. People",
    href: "/people",
    match: (p: string) => p === "/people",
  },
  {
    label: "3. Draft",
    href: "/people",
    match: (p: string) => p.startsWith("/people/"),
  },
  {
    label: "4. Tracker",
    href: "/tracker",
    match: (p: string) => p === "/tracker",
  },
];

export function StepFlowNav() {
  const pathname = usePathname() ?? "/";

  return (
    <nav aria-label="Outreach steps" className="flex flex-wrap items-center gap-1.5">
      {STEPS.map((step) => {
        const active = step.match(pathname);
        return (
          <Link
            key={step.label}
            href={step.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 sm:text-sm ${
              active
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {step.label}
          </Link>
        );
      })}
      <Link
        href="/admin"
        aria-current={pathname.startsWith("/admin") ? "page" : undefined}
        className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 sm:text-sm ${
          pathname.startsWith("/admin")
            ? "border-slate-900 bg-slate-900 text-white"
            : "border-slate-200 text-slate-700 hover:bg-slate-100"
        }`}
      >
        Admin
      </Link>
    </nav>
  );
}

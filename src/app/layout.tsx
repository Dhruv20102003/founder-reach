import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Founder Reach — Cold Outreach for Indian Startups",
  description:
    "Upload your CV, discover Indian startup founders ranked by shared background, and craft grounded cold emails.",
};

const STEPS = [
  { label: "1. Background", href: "/" },
  { label: "2. People", href: "/people" },
  { label: "3. Draft", href: "/people" },
  { label: "4. Tracker", href: "/tracker" },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3">
            <Link
              href="/"
              className="text-lg font-semibold tracking-tight text-slate-900"
            >
              Founder Reach
            </Link>
            <nav aria-label="Outreach steps" className="flex flex-wrap gap-2">
              {STEPS.map((step) => (
                <Link
                  key={step.label}
                  href={step.href}
                  className="rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                >
                  {step.label}
                </Link>
              ))}
              <Link
                href="/admin"
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Admin
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}

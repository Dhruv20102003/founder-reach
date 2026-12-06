import type { Metadata } from "next";
import Link from "next/link";
import { StepFlowNav } from "@/components/StepFlowNav";
import "./globals.css";

export const metadata: Metadata = {
  title: "Founder Reach — Cold Outreach for Indian Startups",
  description:
    "Upload your CV, discover Indian startup founders ranked by shared background, and craft grounded cold emails.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Link
              href="/"
              className="text-lg font-semibold tracking-tight text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              Founder Reach
            </Link>
            <StepFlowNav />
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-3 py-6 sm:px-4 sm:py-8">
          {children}
        </main>
      </body>
    </html>
  );
}

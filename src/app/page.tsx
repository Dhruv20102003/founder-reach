import Link from "next/link";

export default function HomePage() {
  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Cold outreach to Indian startup founders, grounded in real overlap
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Upload your CV or try a sample profile, confirm extracted facts, see
          ranked founders with transparent shared signals, and review an
          evidence-backed cold email before sending a test to your own inbox.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <span className="inline-flex items-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white">
            Step 1: Background (Coming in Phase 3)
          </span>
          <Link
            href="/api/health"
            className="inline-flex items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Check Health
          </Link>
        </div>
      </div>
    </section>
  );
}

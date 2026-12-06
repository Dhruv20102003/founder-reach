export default function RootLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fr-container py-12 sm:py-16"
    >
      <div className="fr-card mx-auto max-w-3xl space-y-4 p-8">
        <span className="sr-only">Loading Founder Reach...</span>
        <div className="fr-skeleton h-4 w-28 rounded-full" />
        <div className="fr-skeleton h-8 w-3/4 rounded-lg" />
        <div className="fr-skeleton h-4 w-full rounded-lg" />
        <div className="fr-skeleton h-4 w-5/6 rounded-lg" />
      </div>
    </div>
  );
}

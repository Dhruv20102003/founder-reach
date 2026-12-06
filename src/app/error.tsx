"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function RootError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="fr-container py-12 sm:py-16">
      <Card
        role="alert"
        className="mx-auto max-w-xl border border-[var(--danger-border)]"
      >
        <CardContent className="p-8">
          <h1 className="font-display text-3xl text-[var(--text-primary)]">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Please try again. If the issue persists, check your server
            configuration and database connection.
          </p>
          <div className="mt-6">
            <Button type="button" onClick={() => reset()}>
              Try Again
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

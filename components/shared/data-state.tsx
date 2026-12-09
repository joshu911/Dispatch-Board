import type { ReactNode } from "react";

/** Standard "loading / failed" panel so every page handles slow or broken backends the same way. */
export function DataState({
  loading,
  error,
  onRetry,
  children,
}: {
  loading: boolean;
  error: Error | string | null;
  onRetry?: () => void;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <div className="mt-6 rounded-xl border border-border bg-card px-6 py-16 text-center text-xs text-muted-foreground">
        Loading…
      </div>
    );
  }
  if (error) {
    return (
      <div className="mt-6 rounded-xl border border-border bg-card px-6 py-16 text-center">
        <p className="text-sm font-semibold">Something went wrong</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {typeof error === "string" ? error : error.message}
        </p>
        {onRetry && (
          <button className="primary-button mt-5" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  }
  return <>{children}</>;
}

// A placeholder block that holds the place of content still loading, so the
// page doesn't jump when the real content arrives. Size it with className,
// e.g. <Skeleton className="h-4 w-32" />.

export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`block animate-shimmer rounded-control bg-raised ${className}`} />;
}

// A small spinner for work in flight where there's no shape to hold a place
// for: a submitting button, the step that is running right now.
// Content with a known shape uses <Skeleton> instead.

export function Spinner() {
  return (
    <svg className="size-3.5 animate-spin" viewBox="0 0 16 16" fill="none" role="status" aria-label="Loading">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="2" opacity="0.25" />
      <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

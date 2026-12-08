/** Downward disclosure triangle shared by sidebar groups and dropdowns. */
export function Caret({ className }: { className: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M18 8.5L6 8.5L12 17.5L18 8.5Z" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-lg font-semibold tracking-tight whitespace-nowrap">
      <svg viewBox="0 0 24 24" aria-hidden className="size-6">
        <rect width="24" height="24" fill="var(--color-brand)" />
        <path d="M4 19C12 18 11 6 20 5" fill="none" stroke="white" strokeWidth="2.5" />
      </svg>
      Cost Control
    </span>
  );
}

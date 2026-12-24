export function Mark({ className = "h-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="var(--color-client)" />
      <circle cx="32" cy="16" r="15" fill="var(--color-freelancer)" />
      <path d="M24 3.3a15 15 0 0 1 0 25.4 15 15 0 0 1 0-25.4Z" fill="var(--color-bone)" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <Mark className="h-6" />
      <span className="text-xl font-[680] tracking-tight [font-stretch:115%]">Truce</span>
    </span>
  );
}

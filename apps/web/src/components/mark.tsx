import { LOGO, MARK_BOX, WORDMARK_BOX } from "@/lib/logo";

function Halves() {
  return (
    <>
      <path d={LOGO.left} fill="var(--color-client)" />
      <path d={LOGO.right} fill="var(--color-freelancer)" />
    </>
  );
}

export function Mark({ className = "h-7" }: { className?: string }) {
  return (
    <svg viewBox={MARK_BOX} className={className} aria-hidden="true">
      <Halves />
    </svg>
  );
}

export function Wordmark({ className = "h-6" }: { className?: string }) {
  return (
    <svg viewBox={WORDMARK_BOX} className={className} role="img" aria-label="Truce">
      <Halves />
      <path d={LOGO.letters} fill="currentColor" />
    </svg>
  );
}

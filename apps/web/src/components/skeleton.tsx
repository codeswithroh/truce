export const Skeleton = ({ className = "" }: { className?: string }) => (
  <span className={`skeleton block rounded-2xl ${className}`} aria-hidden="true" />
);

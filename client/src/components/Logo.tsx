import { Link } from 'react-router';

export function Logo({ className = '' }: { className?: string }) {
  return (
    <Link to="/" className={`inline-flex items-center gap-2 ${className}`} aria-label="mysoovup home">
      <svg viewBox="0 0 40 28" className="h-6 w-auto" aria-hidden>
        {[
          [3, 9, 19],
          [11, 3, 25],
          [19, 9, 19],
          [27, 13, 15],
          [35, 10, 18],
        ].map(([x, y1, y2]) => (
          <line key={x} x1={x} x2={x} y1={y1} y2={y2} stroke="var(--color-amber)" strokeWidth="4" strokeLinecap="round" />
        ))}
      </svg>
      <span className="font-display text-xl font-extrabold tracking-tight">mysoovup</span>
    </Link>
  );
}

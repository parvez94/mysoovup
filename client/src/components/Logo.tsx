import { useId } from 'react';
import { Link } from 'react-router';

export function LogoMark({ className = 'h-6 w-auto' }: { className?: string }) {
  // Unique per instance: a gradient defined inside a hidden element would hide every logo using it.
  const id = `msu-logo-${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 40 28" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="40" y2="28">
          <stop offset="0" stopColor="#ff6b3d" />
          <stop offset="1" stopColor="#ff3d7f" />
        </linearGradient>
      </defs>
      {[
        [3, 9, 19],
        [11, 3, 25],
        [19, 9, 19],
        [27, 13, 15],
        [35, 10, 18],
      ].map(([x, y1, y2]) => (
        <line key={x} x1={x} x2={x} y1={y1} y2={y2} stroke={`url(#${id})`} strokeWidth="4" strokeLinecap="round" />
      ))}
    </svg>
  );
}

export function Logo({ className = '' }: { className?: string }) {
  return (
    <Link to="/" className={`inline-flex items-center gap-2 ${className}`} aria-label="mysoovup home">
      <LogoMark />
      <span className="font-display text-xl font-extrabold tracking-tight">mysoovup</span>
    </Link>
  );
}

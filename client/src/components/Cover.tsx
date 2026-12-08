import { Music2 } from 'lucide-react';

/** Square cover art with a branded placeholder when none is set. */
export function Cover({ src, alt, className = 'size-12' }: { src?: string; alt: string; className?: string }) {
  if (src) return <img src={src} alt={alt} loading="lazy" className={`${className} shrink-0 rounded-[var(--radius-cover)] bg-smoke object-cover`} />;
  return (
    <div
      role="img"
      aria-label={alt}
      className={`${className} grid shrink-0 place-items-center rounded-[var(--radius-cover)] text-white/80`}
      style={{ background: 'linear-gradient(140deg, color-mix(in oklab, var(--color-coral) 55%, var(--color-velvet)), color-mix(in oklab, var(--color-pink) 40%, var(--color-night)))' }}
    >
      <Music2 className="size-2/5 max-h-8 max-w-8" aria-hidden />
    </div>
  );
}

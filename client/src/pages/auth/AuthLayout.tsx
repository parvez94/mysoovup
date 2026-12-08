import type { ReactNode } from 'react';
import { Logo } from '@/components/Logo';

/** Equalizer bars that rise once on load: the single motion moment of the auth screens. */
function Bars() {
  const heights = [38, 62, 84, 55, 96, 70, 44, 78, 58, 90, 36, 66, 82, 48, 72, 60, 40, 88, 52, 68];
  return (
    <div className="flex h-56 items-end gap-2" aria-hidden>
      {heights.map((h, i) => (
        <span
          key={i}
          className="w-full origin-bottom rounded-full motion-safe:animate-[rise_900ms_cubic-bezier(.2,.8,.2,1)_both]"
          style={{
            height: `${h}%`,
            animationDelay: `${i * 35}ms`,
            background: 'linear-gradient(to top, var(--color-coral), var(--color-pink) 60%, var(--color-gold))',
            opacity: 0.45 + (h / 100) * 0.55,
          }}
        />
      ))}
      <style>{`@keyframes rise { from { transform: scaleY(0.04) } to { transform: scaleY(1) } }`}</style>
    </div>
  );
}

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-velvet p-12 lg:flex">
        <div
          className="pointer-events-none absolute -bottom-40 -left-24 size-[640px] rounded-full opacity-40 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--color-pink), transparent 65%)' }}
          aria-hidden
        />
        <Logo className="relative" />
        <div className="relative">
          <Bars />
          <p className="mt-10 max-w-md font-display text-5xl leading-[1.02] font-extrabold tracking-tight">
            Music straight from the artists who make it.
          </p>
        </div>
        <p className="relative text-sm text-dusk">© {new Date().getFullYear()} mysoovup</p>
      </div>

      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo className="lg:hidden" />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-extrabold">{title}</h1>
          <p className="mt-2 text-dusk">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

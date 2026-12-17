import { useEffect, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';

export function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative w-full max-w-xs">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-dusk" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 w-full rounded-full border border-smoke bg-velvet pr-4 pl-9 text-sm text-mist placeholder:text-dusk/70 focus:border-mist focus:outline-none"
      />
    </div>
  );
}

export function FilterChips<T extends string>({ value, onChange, options }: { value: T | ''; onChange: (v: T | '') => void; options: Array<{ value: T | ''; label: string; count?: number }> }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter">
      {options.map((o) => (
        <button
          key={o.label}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${value === o.value ? 'bg-mist text-night' : 'bg-velvet text-dusk hover:text-mist'}`}
        >
          {o.label}
          {!!o.count && <span className={`rounded-full px-1.5 text-xs ${value === o.value ? 'bg-night/15' : 'bg-coral/20 text-coral'}`}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

const PILL: Record<string, string> = {
  approved: 'bg-success/15 text-success',
  published: 'bg-success/15 text-success',
  active: 'bg-success/15 text-success',
  ready: 'bg-success/15 text-success',
  pending: 'bg-gold/15 text-gold',
  pending_review: 'bg-gold/15 text-gold',
  processing: 'bg-gold/15 text-gold',
  draft: 'bg-smoke text-dusk',
  rejected: 'bg-danger/15 text-danger',
  suspended: 'bg-danger/15 text-danger',
  removed: 'bg-danger/15 text-danger',
  failed: 'bg-danger/15 text-danger',
  cleared: 'bg-success/15 text-success',
  needs_review: 'bg-gold/15 text-gold',
  ai_generated: 'bg-danger/15 text-danger',
};
const LABEL: Record<string, string> = {
  pending_review: 'In review',
  published: 'Live',
  approved: 'Approved',
  pending: 'Pending',
  cleared: 'Cleared for sale',
  needs_review: 'Needs review',
  ai_generated: 'AI-generated',
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${PILL[status] ?? 'bg-smoke text-dusk'}`}>
      {LABEL[status] ?? status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ')}
    </span>
  );
}

export function ActionButton({ children, onClick, tone = 'default', disabled }: { children: ReactNode; onClick: () => void; tone?: 'default' | 'primary' | 'danger'; disabled?: boolean }) {
  const tones = {
    default: 'border border-haze text-mist hover:border-mist',
    primary: 'bg-sunset text-white hover:brightness-110',
    danger: 'border border-danger/40 text-danger hover:bg-danger/10',
  };
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`h-8 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-40 ${tones[tone]}`}>
      {children}
    </button>
  );
}

export function EmptyRow({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-12 text-center text-dusk">
        {children}
      </td>
    </tr>
  );
}

export const th = 'px-4 py-3 font-medium whitespace-nowrap';
export const td = 'px-4 py-3';
export const tableWrap = 'overflow-x-auto rounded-xl border border-smoke';
export const table = 'w-full text-left text-sm';
export const thead = 'bg-velvet text-dusk';

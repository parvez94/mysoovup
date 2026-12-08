import { useRef, useState } from 'react';

interface Props {
  value: number;
  max: number;
  onChange: (v: number) => void;
  /** Called once when dragging ends (use for expensive actions like seeking). */
  onCommit?: (v: number) => void;
  label: string;
  valueText?: (v: number) => string;
  step?: number;
  className?: string;
}

/**
 * Horizontal slider: thin track that thickens on hover, gradient fill, thumb on hover.
 * Works with mouse, touch and keyboard.
 */
export function Slider({ value, max, onChange, onCommit, label, valueText, step, className = '' }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const shown = drag ?? value;
  const pct = max > 0 ? Math.min(100, Math.max(0, (shown / max) * 100)) : 0;

  const valueAt = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * max;
  };

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(shown)}
      aria-valuetext={valueText?.(shown)}
      className={`group relative flex h-4 cursor-pointer touch-none items-center ${className}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const v = valueAt(e.clientX);
        setDrag(v);
        onChange(v);
      }}
      onPointerMove={(e) => {
        if (drag === null) return;
        const v = valueAt(e.clientX);
        setDrag(v);
        onChange(v);
      }}
      onPointerUp={(e) => {
        if (drag === null) return;
        const v = valueAt(e.clientX);
        setDrag(null);
        onCommit?.(v);
      }}
      onKeyDown={(e) => {
        const s = step ?? max / 20;
        let v: number | null = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') v = Math.min(max, value + s);
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') v = Math.max(0, value - s);
        if (e.key === 'Home') v = 0;
        if (e.key === 'End') v = max;
        if (v !== null) {
          e.preventDefault();
          onChange(v);
          onCommit?.(v);
        }
      }}
    >
      <div className="relative h-1 w-full overflow-hidden rounded-full bg-haze transition-[height] group-hover:h-1.5">
        <div className={`absolute inset-y-0 left-0 rounded-full ${drag !== null ? 'bg-sunset' : 'bg-mist group-hover:bg-sunset'}`} style={{ width: `${pct}%` }} />
      </div>
      <div
        className={`pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow transition-opacity ${drag !== null ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'}`}
        style={{ left: `${pct}%` }}
      />
    </div>
  );
}

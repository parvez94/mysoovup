import { useId, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { X } from 'lucide-react';

export function TextArea({ label, error, hint, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string; hint?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <textarea
        id={id}
        aria-invalid={!!error}
        {...rest}
        className={`w-full rounded-lg border bg-velvet px-3.5 py-2.5 text-mist placeholder:text-dusk/60 focus:border-mist focus:outline-none ${error ? 'border-danger' : 'border-smoke hover:border-haze'}`}
      />
      {error ? <p className="mt-1.5 text-sm text-danger">{error}</p> : hint ? <p className="mt-1.5 text-sm text-dusk">{hint}</p> : null}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: ReactNode }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {description && <p className="mt-0.5 text-sm text-dusk">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-sunset' : 'bg-haze'}`}
      >
        <span className={`absolute top-0.5 left-0 size-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5.5' : 'translate-x-0.5'}`} />
      </button>
    </div>
  );
}

/** Pick up to `max` items from a list of options, shown as chips. */
export function ChipPicker({
  label,
  options,
  value,
  onChange,
  max,
  error,
}: {
  label: string;
  options: Array<{ value: string; label: string; color?: string }>;
  value: string[];
  onChange: (v: string[]) => void;
  max: number;
  error?: string;
}) {
  const full = value.length >= max;
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">
        {label} <span className="font-normal text-dusk">· up to {max}</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              disabled={!on && full}
              onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors disabled:opacity-40 ${
                on ? 'border-transparent bg-sunset font-semibold text-white' : 'border-smoke text-dusk hover:border-haze hover:text-mist'
              }`}
            >
              {o.label}
              {on && <X className="size-3.5" aria-hidden />}
            </button>
          );
        })}
      </div>
      {error && <p className="mt-1.5 text-sm text-danger">{error}</p>}
    </fieldset>
  );
}

export function Alert({ tone = 'danger', children }: { tone?: 'danger' | 'gold' | 'success'; children: ReactNode }) {
  const tones = {
    danger: 'border-danger/40 bg-danger/10 text-danger',
    gold: 'border-gold/40 bg-gold/10 text-gold',
    success: 'border-success/40 bg-success/10 text-success',
  };
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`rounded-lg border px-4 py-3 text-sm ${tones[tone]}`}>
      {children}
    </div>
  );
}

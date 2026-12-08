import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useAdminAction, useAdminGenres, type AdminGenre } from '@/lib/admin';
import { Dialog } from '@/components/ui/Dialog';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { Alert, Toggle } from '@/components/ui/Controls';
import { getApiError } from '@/lib/api';
import { ActionButton } from './shared';

function GenreDialog({ genre, onClose }: { genre: AdminGenre | null; onClose: () => void }) {
  const action = useAdminAction();
  const [name, setName] = useState(genre?.name ?? '');
  const [color, setColor] = useState(genre?.color ?? '#ff6b3d');
  const [error, setError] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const body = { name, color, active: genre?.active ?? true };
    action.mutate(
      genre ? { method: 'patch', url: `/admin/genres/${genre.id}`, body, success: 'Genre saved' } : { url: '/admin/genres', body, success: 'Genre added' },
      { onSuccess: onClose, onError: (err) => setError(getApiError(err).message) },
    );
  };

  return (
    <Dialog open onClose={onClose} title={genre ? `Edit ${genre.name}` : 'New genre'}>
      <form onSubmit={submit} className="space-y-5">
        {error && <Alert>{error}</Alert>}
        <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        <div>
          <span className="mb-1.5 block text-sm font-medium">Tile color</span>
          <div className="flex items-center gap-3">
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-11 w-16 cursor-pointer rounded-lg border border-smoke bg-night p-1" aria-label="Tile color" />
            <div
              className="grid h-16 flex-1 items-end rounded-lg p-3 font-display font-bold"
              style={{ background: `linear-gradient(150deg, ${color}, color-mix(in oklab, ${color} 35%, var(--color-night)))` }}
              aria-hidden
            >
              {name || 'Preview'}
            </div>
          </div>
        </div>
        {genre && <p className="text-sm text-dusk">Renaming keeps every song tagged with this genre.</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={action.isPending} disabled={!name.trim()}>
            {genre ? 'Save genre' : 'Add genre'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function AdminGenresPage() {
  const { data, isLoading } = useAdminGenres();
  const action = useAdminAction();
  const [editing, setEditing] = useState<AdminGenre | 'new' | null>(null);

  const move = (i: number, d: -1 | 1) => {
    if (!data) return;
    const ids = data.map((g) => g.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    action.mutate({ url: '/admin/genres/reorder', body: { ids } });
  };

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="max-w-lg text-dusk">Genres artists can tag songs with, shown as tiles on Home and Search in this order. Hidden genres stay on existing songs but can't be browsed.</p>
        <Button type="button" onClick={() => setEditing('new')}>
          <Plus className="size-4" aria-hidden /> Add genre
        </Button>
      </div>

      <ol className="mt-6 space-y-2">
        {isLoading && <li className="h-20 animate-pulse rounded-xl bg-velvet" />}
        {data?.map((g, i) => (
          <li key={g.id} className={`flex items-center gap-3 rounded-xl border border-smoke bg-velvet p-3 ${g.active ? '' : 'opacity-60'}`}>
            <div className="flex flex-col">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="p-0.5 text-dusk hover:text-mist disabled:opacity-30" aria-label={`Move ${g.name} up`}>
                <ArrowUp className="size-4" />
              </button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === data.length - 1} className="p-0.5 text-dusk hover:text-mist disabled:opacity-30" aria-label={`Move ${g.name} down`}>
                <ArrowDown className="size-4" />
              </button>
            </div>
            <span className="size-10 shrink-0 rounded-lg" style={{ background: g.color }} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{g.name}</p>
              <p className="text-sm text-dusk">
                {g.trackCount} live {g.trackCount === 1 ? 'song' : 'songs'}
              </p>
            </div>
            <div className="w-28 shrink-0">
              <Toggle
                checked={g.active}
                onChange={(v) => action.mutate({ method: 'patch', url: `/admin/genres/${g.id}`, body: { active: v }, success: v ? `${g.name} shown` : `${g.name} hidden` })}
                label={g.active ? 'Shown' : 'Hidden'}
              />
            </div>
            <ActionButton onClick={() => setEditing(g)}>Edit</ActionButton>
            <button
              type="button"
              disabled={g.trackCount > 0}
              title={g.trackCount ? 'Songs use this genre. Hide it instead.' : undefined}
              onClick={() => window.confirm(`Delete ${g.name}?`) && action.mutate({ method: 'delete', url: `/admin/genres/${g.id}`, success: 'Genre deleted' })}
              className="rounded-full p-2 text-dusk hover:text-danger disabled:opacity-30 disabled:hover:text-dusk"
              aria-label={`Delete ${g.name}`}
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ol>

      {editing && <GenreDialog genre={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

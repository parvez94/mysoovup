import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import { useAdminAction, useAdminSections, type AdminSection, type PickedItem } from '@/lib/admin';
import { useSearch } from '@/lib/catalog';
import { Dialog } from '@/components/ui/Dialog';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { Alert, Toggle } from '@/components/ui/Controls';
import { getApiError } from '@/lib/api';
import { ActionButton, SearchInput, useDebounced } from './shared';

type Kind = 'tracks' | 'artists' | 'playlists';
type Source = AdminSection['source'];

const KIND_LABEL: Record<Kind, string> = { tracks: 'Songs', artists: 'Artists', playlists: 'Playlists' };
const AUTO_SOURCES: Record<Kind, Array<{ value: Source; label: string; hint: string }>> = {
  tracks: [
    { value: 'new_releases', label: 'New releases', hint: 'Newest published songs' },
    { value: 'trending', label: 'Trending', hint: 'Most played in the last 7 days' },
  ],
  artists: [{ value: 'popular_artists', label: 'Popular artists', hint: 'Approved artists with the most plays' }],
  playlists: [{ value: 'editorial_playlists', label: 'Curated playlists', hint: 'Playlists marked as curated in the Playlists tab' }],
};

function describe(s: AdminSection) {
  if (s.source === 'manual') return `${KIND_LABEL[s.kind as Kind]} · hand-picked (${s.items.length})`;
  const auto = AUTO_SOURCES[s.kind as Kind]?.find((a) => a.value === s.source);
  return `${KIND_LABEL[s.kind as Kind]} · ${auto?.label ?? s.source} · up to ${s.limit}`;
}

const bodyOf = (s: Pick<AdminSection, 'title' | 'subtitle' | 'kind' | 'source' | 'limit' | 'active'> & { items: PickedItem[] }) => ({
  title: s.title,
  subtitle: s.subtitle || undefined,
  kind: s.kind,
  source: s.source,
  items: s.source === 'manual' ? s.items.map((i) => i.id) : [],
  limit: s.limit,
  active: s.active,
});

/** Search the public catalog and pick songs, artists or playlists for a hand-picked row. */
function ItemPicker({ kind, items, onChange }: { kind: Kind; items: PickedItem[]; onChange: (items: PickedItem[]) => void }) {
  const [text, setText] = useState('');
  const q = useDebounced(text);
  const { data, isFetching } = useSearch(q);
  const chosen = new Set(items.map((i) => i.id));

  const results: PickedItem[] =
    kind === 'tracks'
      ? (data?.tracks ?? []).map((t) => ({ id: t.id, label: t.title, sublabel: t.artist.name, image: t.coverUrl }))
      : kind === 'artists'
        ? (data?.artists ?? []).map((a) => ({ id: a.id, label: a.name, image: a.avatarUrl }))
        : (data?.playlists ?? []).map((p) => ({ id: p.id, label: p.title, sublabel: p.owner.name, image: p.coverUrl ?? p.mosaic[0] }));

  const move = (i: number, d: -1 | 1) => {
    const next = [...items];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">
        {KIND_LABEL[kind]} in this row <span className="font-normal text-dusk">· {items.length} of 50</span>
      </p>
      {items.length > 0 && (
        <ol className="space-y-1 rounded-lg border border-smoke p-1">
          {items.map((it, i) => (
            <li key={it.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-smoke/50">
              <span className="w-5 text-right text-xs text-dusk tabular-nums">{i + 1}</span>
              {it.image ? <img src={it.image} alt="" className="size-8 rounded object-cover" /> : <span className="size-8 rounded bg-smoke" />}
              <span className="min-w-0 flex-1 truncate text-sm">
                {it.label}
                {it.sublabel && <span className="text-dusk"> · {it.sublabel}</span>}
              </span>
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="p-1 text-dusk hover:text-mist disabled:opacity-30" aria-label="Move up">
                <ArrowUp className="size-4" />
              </button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} className="p-1 text-dusk hover:text-mist disabled:opacity-30" aria-label="Move down">
                <ArrowDown className="size-4" />
              </button>
              <button type="button" onClick={() => onChange(items.filter((x) => x.id !== it.id))} className="p-1 text-dusk hover:text-danger" aria-label={`Remove ${it.label}`}>
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ol>
      )}
      <SearchInput value={text} onChange={setText} placeholder={`Find ${KIND_LABEL[kind].toLowerCase()} to add`} />
      {q && (
        <ul className="max-h-56 space-y-1 overflow-y-auto">
          {isFetching && !results.length ? (
            <li className="px-2 py-2 text-sm text-dusk">Searching…</li>
          ) : !results.length ? (
            <li className="px-2 py-2 text-sm text-dusk">Nothing found. Only live, public content can be added.</li>
          ) : (
            results.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  disabled={chosen.has(r.id) || items.length >= 50}
                  onClick={() => onChange([...items, r])}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-smoke/60 disabled:opacity-40"
                >
                  {r.image ? <img src={r.image} alt="" className="size-8 rounded object-cover" /> : <span className="size-8 rounded bg-smoke" />}
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {r.label}
                    {r.sublabel && <span className="text-dusk"> · {r.sublabel}</span>}
                  </span>
                  <span className="text-xs font-semibold text-dusk">{chosen.has(r.id) ? 'Added' : 'Add'}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

function SectionDialog({ section, onClose }: { section: AdminSection | null; onClose: () => void }) {
  const action = useAdminAction();
  const [title, setTitle] = useState(section?.title ?? '');
  const [subtitle, setSubtitle] = useState(section?.subtitle ?? '');
  const [kind, setKind] = useState<Kind>((section?.kind as Kind) ?? 'tracks');
  const [source, setSource] = useState<Source>(section?.source ?? 'manual');
  const [limit, setLimit] = useState(section?.limit ?? 12);
  const [items, setItems] = useState<PickedItem[]>(section?.items ?? []);
  const [error, setError] = useState('');

  const changeKind = (k: Kind) => {
    setKind(k);
    setItems([]);
    if (source !== 'manual') setSource(AUTO_SOURCES[k][0].value);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const body = bodyOf({ title, subtitle, kind, source, limit, items, active: section?.active ?? true });
    action.mutate(
      section ? { method: 'put', url: `/admin/home-sections/${section.id}`, body, success: 'Row saved' } : { url: '/admin/home-sections', body, success: 'Row added' },
      { onSuccess: onClose, onError: (err) => setError(getApiError(err).message) },
    );
  };

  const select = 'h-11 w-full rounded-lg border border-smoke bg-night px-3 text-mist focus:border-mist focus:outline-none';

  return (
    <Dialog open onClose={onClose} title={section ? 'Edit row' : 'New home page row'} width="max-w-xl">
      <form onSubmit={submit} className="space-y-5">
        {error && <Alert>{error}</Alert>}
        <Field label="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Fresh on the coast" />
        <Field label="Subtitle (optional)" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} maxLength={160} />
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Shows</span>
            <select value={kind} onChange={(e) => changeKind(e.target.value as Kind)} className={select}>
              <option value="tracks">Songs</option>
              <option value="artists">Artists</option>
              <option value="playlists">Playlists</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Filled by</span>
            <select value={source} onChange={(e) => setSource(e.target.value as Source)} className={select}>
              <option value="manual">Hand-picked</option>
              {AUTO_SOURCES[kind].map((a) => (
                <option key={a.value} value={a.value}>
                  Automatic: {a.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {source === 'manual' ? (
          <ItemPicker kind={kind} items={items} onChange={setItems} />
        ) : (
          <>
            <p className="text-sm text-dusk">{AUTO_SOURCES[kind].find((a) => a.value === source)?.hint}. Updates on its own.</p>
            <div className="max-w-40">
              <Field label="How many" type="number" min={1} max={50} value={limit} onChange={(e) => setLimit(Number(e.target.value) || 12)} />
            </div>
          </>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={action.isPending} disabled={!title.trim() || (source === 'manual' && !items.length)}>
            {section ? 'Save row' : 'Add row'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function AdminHomePage() {
  const { data, isLoading } = useAdminSections();
  const action = useAdminAction();
  const [editing, setEditing] = useState<AdminSection | 'new' | null>(null);

  const move = (i: number, d: -1 | 1) => {
    if (!data) return;
    const ids = data.map((s) => s.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    action.mutate({ url: '/admin/home-sections/reorder', body: { ids } });
  };

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="max-w-lg text-dusk">These rows appear on everyone's home page, top to bottom. Empty rows are hidden automatically. Changes show up within a minute.</p>
        <Button type="button" onClick={() => setEditing('new')}>
          <Plus className="size-4" aria-hidden /> Add row
        </Button>
      </div>

      <ol className="mt-6 space-y-2">
        {isLoading && <li className="h-20 animate-pulse rounded-xl bg-velvet" />}
        {data?.map((s, i) => (
          <li key={s.id} className={`flex items-center gap-3 rounded-xl border border-smoke bg-velvet p-4 ${s.active ? '' : 'opacity-60'}`}>
            <div className="flex flex-col">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="p-0.5 text-dusk hover:text-mist disabled:opacity-30" aria-label={`Move ${s.title} up`}>
                <ArrowUp className="size-4" />
              </button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === data.length - 1} className="p-0.5 text-dusk hover:text-mist disabled:opacity-30" aria-label={`Move ${s.title} down`}>
                <ArrowDown className="size-4" />
              </button>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{s.title}</p>
              <p className="truncate text-sm text-dusk">{describe(s)}</p>
            </div>
            <div className="w-28 shrink-0">
              <Toggle
                checked={s.active}
                onChange={(v) => action.mutate({ method: 'put', url: `/admin/home-sections/${s.id}`, body: bodyOf({ ...s, active: v }), success: v ? 'Row shown' : 'Row hidden' })}
                label={s.active ? 'Shown' : 'Hidden'}
              />
            </div>
            <ActionButton onClick={() => setEditing(s)}>Edit</ActionButton>
            <button
              type="button"
              onClick={() => window.confirm(`Delete the "${s.title}" row?`) && action.mutate({ method: 'delete', url: `/admin/home-sections/${s.id}`, success: 'Row deleted' })}
              className="rounded-full p-2 text-dusk hover:text-danger"
              aria-label={`Delete ${s.title}`}
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ol>

      {editing && <SectionDialog section={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

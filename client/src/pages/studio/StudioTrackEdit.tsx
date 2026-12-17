import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Camera, Loader2, Trash2 } from 'lucide-react';
import { api, getApiError } from '@/lib/api';
import { formatBytes, formatDuration } from '@/lib/format';
import { useGenres, useStudioInvalidate, useStudioTrack, useTrackAction, type StudioTrack } from '@/lib/studio';
import { Cover } from '@/components/Cover';
import { StatusBadge } from '@/components/studio/StatusBadge';
import { WaveformPlayer } from '@/components/studio/WaveformPlayer';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { Alert, ChipPicker, TextArea, Toggle } from '@/components/ui/Controls';
import { AiDeclarationPicker, AiSaleStatus, type AiDeclaration } from '@/components/studio/AiDeclaration';

interface FormState {
  title: string;
  featuredArtists: string;
  genres: string[];
  explicit: boolean;
  language: string;
  releaseDate: string;
  isrc: string;
  lyrics: string;
  saleEnabled: boolean;
  price: string;
  aiDeclaration?: AiDeclaration;
}

function toForm(t: StudioTrack): FormState {
  return {
    title: t.title,
    featuredArtists: t.featuredArtists.join(', '),
    genres: t.genres,
    explicit: t.explicit,
    language: t.language ?? '',
    releaseDate: t.releaseDate?.slice(0, 10) ?? '',
    isrc: t.isrc ?? '',
    lyrics: t.lyrics ?? '',
    saleEnabled: t.sale.enabled,
    price: t.sale.priceCents ? (t.sale.priceCents / 100).toFixed(2) : '',
    aiDeclaration: t.aiDeclaration,
  };
}

export function StudioTrackEditPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const justUploaded = (location.state as { justUploaded?: boolean } | null)?.justUploaded;
  const { data: track, isLoading, isError } = useStudioTrack(id);
  const genres = useGenres();
  const invalidate = useStudioInvalidate();
  const action = useTrackAction(id);
  const coverInput = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger' | 'gold'; text: string } | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  // Load the form once the track arrives (and keep it if the user is editing while processing polls).
  useEffect(() => {
    if (track && !form) setForm(toForm(track));
  }, [track, form]);

  if (isError) return <p className="text-dusk">This track couldn't load. It may have been deleted.</p>;
  if (isLoading || !track || !form) return <div className="h-96 animate-pulse rounded-xl bg-velvet" />;

  const processing = track.processing.status === 'pending' || track.processing.status === 'processing';
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));

  async function save(e?: FormEvent) {
    e?.preventDefault();
    if (!form) return false;
    setSaving(true);
    setMessage(null);
    setFields({});
    try {
      const priceCents = Math.round(parseFloat(form.price || '0') * 100);
      await api.patch(`/studio/tracks/${id}`, {
        title: form.title,
        featuredArtists: form.featuredArtists,
        genres: form.genres,
        explicit: form.explicit,
        language: form.language || undefined,
        releaseDate: form.releaseDate || undefined,
        isrc: form.isrc,
        lyrics: form.lyrics,
        sale: { enabled: form.saleEnabled, priceCents: priceCents || undefined, currency: 'USD' },
        aiDeclaration: form.aiDeclaration,
      });
      await invalidate();
      setMessage({ tone: 'success', text: 'Changes saved.' });
      return true;
    } catch (err) {
      const { message, fields } = getApiError(err);
      setMessage({ tone: 'danger', text: message });
      setFields({ ...fields, price: fields['sale.priceCents'] ?? fields.priceCents ?? fields.sale });
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function changeCover(file?: File) {
    if (!file) return;
    setCoverUploading(true);
    setMessage(null);
    const body = new FormData();
    body.append('image', file);
    try {
      await api.post(`/studio/tracks/${id}/cover`, body);
      await invalidate();
    } catch (err) {
      setMessage({ tone: 'danger', text: getApiError(err).message });
    } finally {
      setCoverUploading(false);
    }
  }

  async function run(kind: 'publish' | 'unpublish' | 'reprocess') {
    setMessage(null);
    if (kind === 'publish' && !(await save())) return;
    try {
      const t = await action.mutateAsync(kind);
      if (kind === 'publish') {
        setMessage(
          t.status === 'published'
            ? { tone: 'success', text: 'Published. Your track is live on mysoovup.' }
            : { tone: 'gold', text: 'Submitted. It goes live as soon as your artist profile is approved.' },
        );
      } else if (kind === 'unpublish') {
        setMessage({ tone: 'success', text: 'Unpublished. The track is a draft again.' });
      }
    } catch (err) {
      setMessage({ tone: 'danger', text: getApiError(err).message });
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${track!.title}"? This removes the track and its audio files for good.`)) return;
    try {
      await api.delete(`/studio/tracks/${id}`);
      await invalidate();
      navigate('/studio/tracks', { replace: true });
    } catch (err) {
      setMessage({ tone: 'danger', text: getApiError(err).message });
    }
  }

  const isLive = track.status === 'published' || track.status === 'pending_review';

  return (
    <div>
      <Link to="/studio/tracks" className="inline-flex items-center gap-1.5 text-sm font-semibold text-dusk hover:text-mist">
        <ArrowLeft className="size-4" aria-hidden /> All tracks
      </Link>

      {/* Header */}
      <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-end">
        <button
          type="button"
          onClick={() => coverInput.current?.click()}
          className="group relative size-48 shrink-0 overflow-hidden rounded-xl shadow-2xl shadow-black/50"
          aria-label="Change cover art"
        >
          <Cover src={track.coverUrl} alt="" className="size-48" />
          <span className="absolute inset-0 grid place-items-center bg-night/60 text-sm font-semibold opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            {coverUploading ? <Loader2 className="size-6 animate-spin" /> : <span className="flex items-center gap-2"><Camera className="size-4" /> {track.coverUrl ? 'Change cover' : 'Add cover'}</span>}
          </span>
        </button>
        <input ref={coverInput} type="file" accept=".jpg,.jpeg,.png,.webp" className="sr-only" tabIndex={-1} onChange={(e) => changeCover(e.target.files?.[0])} />

        <div className="min-w-0">
          <StatusBadge track={track} />
          <h2 className="mt-2 text-3xl font-extrabold break-words md:text-5xl">{track.title}</h2>
          <p className="mt-2 text-sm text-dusk">
            {track.artistName}
            {track.durationSec ? ` · ${formatDuration(track.durationSec)}` : ''}
            {track.originalFormat ? ` · ${track.originalFormat.toUpperCase()} ${formatBytes(track.originalSizeBytes)}` : ''}
          </p>
        </div>
      </div>

      <div className="mt-8 max-w-3xl space-y-4">
        {justUploaded && processing && (
          <Alert tone="gold">Upload complete. We're preparing your audio for streaming, which usually takes under a minute. You can fill in details meanwhile.</Alert>
        )}
        {track.processing.status === 'failed' && (
          <Alert>
            {track.processing.error ?? "This file couldn't be processed."}{' '}
            <button type="button" onClick={() => run('reprocess')} className="font-semibold underline underline-offset-4">
              Try again
            </button>
          </Alert>
        )}
        {track.status === 'rejected' && track.rejectionReason && <Alert>Changes needed: {track.rejectionReason}</Alert>}
        {message && <Alert tone={message.tone}>{message.text}</Alert>}

        {track.processing.status === 'ready' && track.streamUrl ? (
          <WaveformPlayer src={track.streamUrl} peaks={track.waveform ?? []} durationSec={track.durationSec} />
        ) : processing ? (
          <div className="flex h-[90px] items-center gap-3 rounded-xl border border-smoke bg-velvet px-5 text-sm text-dusk">
            <Loader2 className="size-5 animate-spin text-coral" aria-hidden /> Preparing audio…
          </div>
        ) : null}
      </div>

      {/* Details */}
      <form onSubmit={save} className="mt-10 max-w-3xl space-y-10" noValidate>
        <section className="space-y-6" aria-labelledby="details">
          <h3 id="details" className="text-xl font-bold">
            Details
          </h3>
          <Field label="Title" value={form.title} onChange={(e) => set('title', e.target.value)} error={fields.title} maxLength={200} />
          <Field label="Featured artists" hint="Separate names with commas." value={form.featuredArtists} onChange={(e) => set('featuredArtists', e.target.value)} />
          <ChipPicker label="Genres" max={3} value={form.genres} onChange={(v) => set('genres', v)} options={(genres.data ?? []).map((g) => ({ value: g.slug, label: g.name }))} />
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Release date" type="date" value={form.releaseDate} onChange={(e) => set('releaseDate', e.target.value)} error={fields.releaseDate} />
            <Field label="Language" value={form.language} onChange={(e) => set('language', e.target.value)} placeholder="English" />
          </div>
          <Field label="ISRC" hint="Optional. The code your distributor gave this recording." value={form.isrc} onChange={(e) => set('isrc', e.target.value)} error={fields.isrc} placeholder="US-ABC-24-00001" />
          <Toggle checked={form.explicit} onChange={(v) => set('explicit', v)} label="Explicit lyrics" />
          <TextArea label="Lyrics" rows={6} value={form.lyrics} onChange={(e) => set('lyrics', e.target.value)} />
          <AiDeclarationPicker value={form.aiDeclaration} onChange={(v) => set('aiDeclaration', v)} error={fields.aiDeclaration} />
          {!track.aiDeclaration && <p className="-mt-3 text-sm text-gold">Please answer this question and save, so your song can be checked for sale.</p>}
        </section>

        <section className="space-y-5 rounded-xl border border-smoke bg-velvet p-5" aria-labelledby="selling">
          <h3 id="selling" className="text-xl font-bold">
            Selling
          </h3>
          <AiSaleStatus
            status={track.aiStatus}
            scanStatus={track.aiCheck.status}
            appealRequested={!!track.aiAppeal}
            onRequestReview={async (message) => {
              try {
                await api.post(`/studio/tracks/${id}/ai-review`, { message });
                await invalidate();
                setMessage({ tone: 'success', text: 'Review requested. The team will listen and get back to you.' });
              } catch (err) {
                setMessage({ tone: 'danger', text: getApiError(err).message });
              }
            }}
          />
          <Toggle
            checked={form.saleEnabled}
            onChange={(v) => set('saleEnabled', v)}
            label="Sell this track in partner stores"
            description="Buyers pay in the partner app and download the full-quality file. Listeners on mysoovup can still stream it."
          />
          {form.saleEnabled && (
            <div className="max-w-48">
              <Field
                label="Price (USD)"
                type="number"
                inputMode="decimal"
                min="0.5"
                step="0.01"
                value={form.price}
                onChange={(e) => set('price', e.target.value)}
                error={fields.price}
                placeholder="1.29"
              />
            </div>
          )}
        </section>

        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-smoke bg-night/90 px-4 py-4 backdrop-blur md:-mx-8 md:px-8">
          <Button type="submit" variant="secondary" loading={saving}>
            Save changes
          </Button>
          {isLive ? (
            <Button type="button" variant="ghost" onClick={() => run('unpublish')} loading={action.isPending}>
              Unpublish
            </Button>
          ) : (
            <Button type="button" onClick={() => run('publish')} disabled={track.processing.status !== 'ready'} loading={action.isPending}>
              Publish
            </Button>
          )}
          <button type="button" onClick={remove} className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-dusk hover:text-danger">
            <Trash2 className="size-4" aria-hidden /> Delete track
          </button>
        </div>
      </form>
    </div>
  );
}

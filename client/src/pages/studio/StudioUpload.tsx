import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { FileAudio, ImagePlus, UploadCloud, X } from 'lucide-react';
import { api, getApiError } from '@/lib/api';
import { formatBytes, titleFromFilename } from '@/lib/format';
import { useGenres, useStudioInvalidate, type StudioTrack } from '@/lib/studio';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { Alert, ChipPicker, Toggle } from '@/components/ui/Controls';
import { AiDeclarationPicker, type AiDeclaration } from '@/components/studio/AiDeclaration';

const AUDIO_ACCEPT = '.wav,.flac,.mp3,.m4a,.aac,.aiff,.aif,.ogg';
const IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp';
const MAX_AUDIO_MB = 1024;

export function StudioUploadPage() {
  const navigate = useNavigate();
  const invalidate = useStudioInvalidate();
  const genres = useGenres();
  const audioInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  const [audio, setAudio] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string>();
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState('');
  const [featured, setFeatured] = useState('');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [explicit, setExplicit] = useState(false);
  const [aiDeclaration, setAiDeclaration] = useState<AiDeclaration>();

  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});

  function pickAudio(file?: File) {
    if (!file) return;
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!AUDIO_ACCEPT.split(',').includes(ext)) {
      setError('Choose a WAV, FLAC, MP3, M4A, AIFF or OGG file.');
      return;
    }
    if (file.size > MAX_AUDIO_MB * 1024 * 1024) {
      setError(`That file is ${formatBytes(file.size)}. The limit is ${MAX_AUDIO_MB} MB.`);
      return;
    }
    setError('');
    setAudio(file);
    if (!title) setTitle(titleFromFilename(file.name));
  }

  function pickCover(file?: File) {
    if (!file) return;
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setCover(file);
    setCoverPreview(URL.createObjectURL(file));
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    pickAudio(e.dataTransfer.files[0]);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!audio) return;
    setError('');
    setFields({});
    setProgress(0);

    const form = new FormData();
    form.append('audio', audio);
    if (cover) form.append('cover', cover);
    form.append('title', title);
    if (featured.trim()) form.append('featuredArtists', featured);
    selectedGenres.forEach((g) => form.append('genres', g));
    form.append('explicit', String(explicit));
    if (aiDeclaration) form.append('aiDeclaration', aiDeclaration);

    try {
      const { data } = await api.post<{ track: StudioTrack }>('/studio/tracks', form, {
        onUploadProgress: (ev) => setProgress(ev.total ? Math.round((ev.loaded / ev.total) * 100) : null),
      });
      await invalidate();
      navigate(`/studio/tracks/${data.track.id}`, { replace: true, state: { justUploaded: true } });
    } catch (err) {
      const { message, fields } = getApiError(err);
      setError(message);
      setFields(fields);
      setProgress(null);
    }
  }

  const uploading = progress !== null;

  if (!audio) {
    return (
      <div className="mx-auto max-w-3xl">
        {error && (
          <div className="mb-4">
            <Alert>{error}</Alert>
          </div>
        )}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`relative flex flex-col items-center rounded-2xl border-2 border-dashed px-6 py-20 text-center transition-colors ${
            dragging ? 'border-pink bg-pink/10' : 'border-haze'
          }`}
        >
          <div className="glow grid size-16 place-items-center rounded-full bg-sunset text-white">
            <UploadCloud className="size-7" aria-hidden />
          </div>
          <h2 className="mt-6 text-2xl font-bold">Drag your track here</h2>
          <p className="mt-2 text-dusk">WAV or FLAC gives the best quality. MP3, M4A, AIFF and OGG work too. Up to 1 GB.</p>
          <Button type="button" variant="secondary" className="mt-6" onClick={() => audioInput.current?.click()}>
            Choose file
          </Button>
          <input ref={audioInput} type="file" accept={AUDIO_ACCEPT} className="sr-only" onChange={(e) => pickAudio(e.target.files?.[0])} tabIndex={-1} />
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-8 lg:grid-cols-[280px_1fr]" noValidate>
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => coverInput.current?.click()}
          className="group relative grid aspect-square w-full place-items-center overflow-hidden rounded-xl border border-dashed border-haze bg-velvet text-dusk hover:border-mist hover:text-mist"
        >
          {coverPreview ? (
            <>
              <img src={coverPreview} alt="Cover preview" className="absolute inset-0 size-full object-cover" />
              <span className="absolute inset-x-3 bottom-3 rounded-full bg-night/80 py-1.5 text-sm font-semibold text-mist opacity-0 backdrop-blur group-hover:opacity-100">
                Change cover
              </span>
            </>
          ) : (
            <span className="flex flex-col items-center gap-2 text-sm font-medium">
              <ImagePlus className="size-7" aria-hidden />
              Add cover art
              <span className="text-xs font-normal text-dusk">Square, at least 1000×1000</span>
            </span>
          )}
        </button>
        <input ref={coverInput} type="file" accept={IMAGE_ACCEPT} className="sr-only" onChange={(e) => pickCover(e.target.files?.[0])} tabIndex={-1} />
        <p className="text-xs text-dusk">If your file already has cover art inside it, we'll use that when you don't add one here.</p>
      </div>

      <div className="max-w-2xl space-y-6">
        <div className="flex items-center gap-3 rounded-xl border border-smoke bg-velvet p-3.5">
          <FileAudio className="size-8 shrink-0 text-coral" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{audio.name}</p>
            <p className="text-xs text-dusk">{formatBytes(audio.size)}</p>
          </div>
          {!uploading && (
            <button type="button" onClick={() => setAudio(null)} className="rounded-full p-1.5 text-dusk hover:bg-smoke hover:text-mist" aria-label="Remove file">
              <X className="size-4" />
            </button>
          )}
        </div>

        {error && <Alert>{error}</Alert>}

        <Field label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} error={fields.title} maxLength={200} />
        <Field
          label="Featured artists"
          hint="Separate names with commas. Leave empty if there are none."
          value={featured}
          onChange={(e) => setFeatured(e.target.value)}
          placeholder="e.g. Nia Grace, DJ Coast"
        />
        <ChipPicker
          label="Genres"
          max={3}
          value={selectedGenres}
          onChange={setSelectedGenres}
          options={(genres.data ?? []).map((g) => ({ value: g.slug, label: g.name }))}
          error={fields.genres}
        />
        <Toggle checked={explicit} onChange={setExplicit} label="Explicit lyrics" description="Mark this if the song has strong language." />
        <AiDeclarationPicker value={aiDeclaration} onChange={setAiDeclaration} error={fields.aiDeclaration} />

        {uploading ? (
          <div aria-live="polite">
            <div className="flex justify-between text-sm">
              <span className="font-medium">{progress === 100 ? 'Finishing upload…' : 'Uploading…'}</span>
              <span className="text-dusk tabular-nums">{progress ?? 0}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-smoke">
              <div className="h-full rounded-full bg-sunset transition-[width] duration-300" style={{ width: `${progress ?? 0}%` }} />
            </div>
            <p className="mt-2 text-sm text-dusk">Keep this page open until the upload finishes.</p>
          </div>
        ) : (
          <div className="flex gap-3 pt-2">
            <Button type="submit" disabled={!title.trim() || !aiDeclaration}>
              Upload track
            </Button>
            <Button type="button" variant="ghost" onClick={() => navigate('/studio')}>
              Cancel
            </Button>
          </div>
        )}
      </div>
    </form>
  );
}

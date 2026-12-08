import { useState } from 'react';
import { Link } from 'react-router';
import { useStudioTracks, type TrackStatus } from '@/lib/studio';
import { TrackTable } from './TrackRow';

const FILTERS: Array<{ value?: TrackStatus; label: string }> = [
  { label: 'All' },
  { value: 'published', label: 'Live' },
  { value: 'draft', label: 'Drafts' },
  { value: 'pending_review', label: 'In review' },
  { value: 'rejected', label: 'Changes needed' },
];

export function StudioTracksPage() {
  const [status, setStatus] = useState<TrackStatus | undefined>();
  const { data, isLoading, isError } = useStudioTracks(status);

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter tracks">
        {FILTERS.map((f) => (
          <button
            key={f.label}
            type="button"
            aria-pressed={status === f.value}
            onClick={() => setStatus(f.value)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${status === f.value ? 'bg-mist text-night' : 'bg-velvet text-dusk hover:text-mist'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {isError ? (
          <p className="text-dusk">Tracks couldn't load. Refresh the page to try again.</p>
        ) : isLoading ? (
          <div className="h-64 animate-pulse rounded-xl bg-velvet" />
        ) : data?.tracks.length ? (
          <TrackTable tracks={data.tracks} />
        ) : (
          <p className="rounded-xl border border-dashed border-haze px-6 py-12 text-center text-dusk">
            {status ? 'No tracks here yet.' : 'No tracks yet.'}{' '}
            <Link to="/studio/upload" className="font-semibold text-mist underline underline-offset-4">
              Upload a track
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

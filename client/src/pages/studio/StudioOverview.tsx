import { Link } from 'react-router';
import { Upload } from 'lucide-react';
import { useStudioOverview } from '@/lib/studio';
import { formatCount } from '@/lib/format';
import { TrackTable } from './TrackRow';

export function StudioOverviewPage() {
  const { data, isLoading, isError } = useStudioOverview();

  if (isError) return <p className="text-dusk">Your studio couldn't load. Refresh the page to try again.</p>;

  const stats = [
    { label: 'Plays', value: data?.totals.plays },
    { label: 'Likes', value: data?.totals.likes },
    { label: 'Followers', value: data?.totals.followers },
    { label: 'Sales', value: data?.totals.sales },
  ];

  return (
    <div className="space-y-10">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-smoke bg-velvet px-5 py-4">
            <dt className="text-sm text-dusk">{s.label}</dt>
            <dd className="mt-1 font-display text-3xl font-extrabold tabular-nums">{isLoading ? '–' : formatCount(s.value)}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="recent">
        <div className="flex items-baseline justify-between">
          <h2 id="recent" className="text-xl font-bold">
            Recent uploads
          </h2>
          {!!data?.counts.total && (
            <Link to="/studio/tracks" className="text-sm font-semibold text-dusk hover:text-mist">
              See all {data.counts.total}
            </Link>
          )}
        </div>

        <div className="mt-4">
          {isLoading ? (
            <div className="h-40 animate-pulse rounded-xl bg-velvet" />
          ) : data?.recentTracks.length ? (
            <TrackTable tracks={data.recentTracks} />
          ) : (
            <div className="rounded-xl border border-dashed border-haze px-6 py-14 text-center">
              <p className="font-display text-2xl font-bold">Upload your first track</p>
              <p className="mx-auto mt-2 max-w-md text-dusk">WAV or FLAC gives the best quality. MP3, M4A, AIFF and OGG work too.</p>
              <Link to="/studio/upload" className="glow mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-sunset px-6 text-sm font-semibold text-white hover:brightness-110">
                <Upload className="size-4" aria-hidden /> Upload track
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

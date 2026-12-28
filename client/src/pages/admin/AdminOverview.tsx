import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { useAdminStats } from '@/lib/admin';
import { formatBytes, formatCount } from '@/lib/format';

/** Plays per day for the last 30 days, as simple bars. */
function PlaysChart({ days }: { days: Array<{ date: string; plays: number }> }) {
  // Fill in days with no plays so the bars line up with the calendar.
  const byDate = new Map(days.map((d) => [d.date, d.plays]));
  const series = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.now() - (29 - i) * 864e5);
    const key = d.toISOString().slice(0, 10);
    return { key, label: d.toLocaleDateString('en', { month: 'short', day: 'numeric' }), plays: byDate.get(key) ?? 0 };
  });
  const max = Math.max(1, ...series.map((s) => s.plays));

  return (
    <figure className="rounded-xl border border-smoke bg-velvet p-5">
      <figcaption className="flex items-baseline justify-between">
        <span className="font-semibold">Plays, last 30 days</span>
        <span className="text-sm text-dusk tabular-nums">{formatCount(series.reduce((a, s) => a + s.plays, 0))} total</span>
      </figcaption>
      <div className="mt-5 flex h-40 items-end gap-1" role="img" aria-label={`Daily plays over the last 30 days, peak ${max}`}>
        {series.map((s) => (
          <div key={s.key} className="group relative flex h-full flex-1 items-end">
            <div
              className="w-full rounded-t bg-sunset opacity-80 transition-opacity group-hover:opacity-100"
              style={{ height: `${Math.max(s.plays ? 3 : 1, (s.plays / max) * 100)}%`, opacity: s.plays ? undefined : 0.15 }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-md bg-mist px-2 py-1 text-xs font-semibold whitespace-nowrap text-night opacity-0 group-hover:opacity-100">
              {s.label}: {s.plays}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-dusk">
        <span>{series[0].label}</span>
        <span>Today</span>
      </div>
    </figure>
  );
}

export function AdminOverviewPage() {
  const { data, isLoading } = useAdminStats();
  if (isLoading || !data) return <div className="h-64 animate-pulse rounded-xl bg-velvet" />;

  const todo = [
    { n: data.artists.pending ?? 0, text: 'artists waiting for approval', to: '/admin/artists?status=pending' },
    { n: data.tracks.pending_review ?? 0, text: 'tracks waiting in review', to: '/admin/tracks?status=pending_review' },
    { n: data.aiReview, text: 'songs waiting for an AI check decision', to: '/admin/tracks?status=ai_review' },
  ].filter((t) => t.n > 0);

  const tiles = [
    { label: 'Listeners and artists', value: data.users, note: `${data.newUsers} new this week` },
    { label: 'Approved artists', value: data.artists.approved ?? 0, note: `${data.artists.pending ?? 0} pending` },
    { label: 'Live tracks', value: data.tracks.published ?? 0, note: `${data.tracks.draft ?? 0} drafts` },
    { label: 'Plays this week', value: data.plays7, note: `${formatCount(data.likes)} likes all time` },
  ];

  return (
    <div className="space-y-8">
      {!data.aiDetector && (
        <p className="rounded-xl border border-smoke bg-velvet px-4 py-3 text-sm text-dusk">
          The automatic AI-music scan isn't set up, so every new song waits for your decision in <strong className="text-mist">Tracks → AI review</strong>. Add your
          Sightengine keys to <code className="text-mist">server/.env</code> to scan uploads automatically.
        </p>
      )}
      {todo.length > 0 && (
        <section aria-labelledby="todo" className="rounded-xl border border-gold/30 bg-gold/5 p-2">
          <h2 id="todo" className="sr-only">
            Needs attention
          </h2>
          {todo.map((t) => (
            <Link key={t.to} to={t.to} className="flex items-center gap-3 rounded-lg px-3 py-3 hover:bg-gold/10">
              <span className="grid min-w-8 place-items-center rounded-full bg-gold px-2 py-0.5 text-sm font-bold text-night tabular-nums">{t.n}</span>
              <span className="font-medium">{t.text}</span>
              <ChevronRight className="ml-auto size-4 text-dusk" aria-hidden />
            </Link>
          ))}
        </section>
      )}

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl border border-smoke bg-velvet px-5 py-4">
            <dt className="text-sm text-dusk">{t.label}</dt>
            <dd className="mt-1 font-display text-3xl font-extrabold tabular-nums">{formatCount(t.value)}</dd>
            <dd className="mt-0.5 text-xs text-dusk">{t.note}</dd>
          </div>
        ))}
      </dl>

      {data.disk && (
        <section aria-labelledby="disk" className="rounded-xl border border-smoke bg-velvet p-5">
          <div className="flex items-baseline justify-between">
            <h2 id="disk" className="font-sans text-base font-semibold">
              Server disk
            </h2>
            <span className="text-sm text-dusk tabular-nums">
              {formatBytes(data.disk.freeBytes)} free of {formatBytes(data.disk.totalBytes)}
            </span>
          </div>
          {(() => {
            const used = 1 - data.disk.freeBytes / data.disk.totalBytes;
            return (
              <>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-smoke" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(used * 100)} aria-label="Disk used">
                  <div className={`h-full rounded-full ${used > 0.9 ? 'bg-danger' : used > 0.75 ? 'bg-gold' : 'bg-sunset'}`} style={{ width: `${used * 100}%` }} />
                </div>
                {used > 0.75 && (
                  <p className={`mt-2 text-sm ${used > 0.9 ? 'text-danger' : 'text-gold'}`}>
                    The disk is {Math.round(used * 100)}% full. Uploads stop working when it's full, so plan more storage soon.
                  </p>
                )}
              </>
            );
          })()}
        </section>
      )}

      <PlaysChart days={data.playsByDay} />
    </div>
  );
}

import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { Pause, Play } from 'lucide-react';
import { useAdminTracks, useAdminAction, useAdminStats, type AdminTrack } from '@/lib/admin';
import { usePlayer } from '@/stores/player';
import { formatBytes, formatCount, formatDate, formatDuration } from '@/lib/format';
import { Cover } from '@/components/Cover';
import { Dialog } from '@/components/ui/Dialog';
import { TextArea } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import type { Track } from '@/lib/types';
import { ActionButton, EmptyRow, FilterChips, SearchInput, StatusPill, table, tableWrap, td, th, thead, useDebounced } from './shared';

type Filter = AdminTrack['status'] | 'processing_failed';

/** Shape the admin row as a player track so reviewers can listen in the normal player. */
const asTrack = (t: AdminTrack): Track => ({
  id: t.id,
  title: t.title,
  slug: t.id,
  artist: { id: t.artist.id, name: t.artist.name },
  featuredArtists: t.featuredArtists,
  coverUrl: t.coverUrl,
  durationSec: t.durationSec,
  explicit: t.explicit,
  genres: t.genres,
  streamUrl: t.streamUrl,
  playCount: t.playCount,
  likeCount: t.likeCount,
  forSale: !!t.sale?.enabled,
});

function ReasonDialog({ track, mode, onClose }: { track: AdminTrack | null; mode: 'reject' | 'remove'; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const action = useAdminAction();
  if (!track) return null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    action.mutate(
      { url: `/admin/tracks/${track.id}/${mode}`, body: { reason }, success: mode === 'reject' ? 'Sent back to the artist' : 'Track removed' },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog open onClose={onClose} title={mode === 'reject' ? `Send "${track.title}" back` : `Remove "${track.title}"`}>
      <form onSubmit={submit} className="space-y-5">
        <TextArea
          label={mode === 'reject' ? 'What should the artist change?' : 'Reason (optional)'}
          hint={mode === 'reject' ? 'The artist sees this on the track page.' : 'Removed tracks disappear from mysoovup and partner stores.'}
          rows={4}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={500}
          required={mode === 'reject'}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={action.isPending} disabled={mode === 'reject' && !reason.trim()}>
            {mode === 'reject' ? 'Send back' : 'Remove track'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function AdminTracksPage() {
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') ?? 'pending_review') as Filter | '';
  const [text, setText] = useState(params.get('q') ?? '');
  const q = useDebounced(text);
  const { data, isLoading } = useAdminTracks({ status, q });
  const stats = useAdminStats().data;
  const action = useAdminAction();
  const [dialog, setDialog] = useState<{ track: AdminTrack; mode: 'reject' | 'remove' } | null>(null);

  const currentId = usePlayer((s) => s.queue[s.index]?.id);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const playList = usePlayer((s) => s.playList);
  const toggle = usePlayer((s) => s.toggle);

  const listen = (t: AdminTrack) => {
    if (!t.streamUrl) return;
    if (currentId === t.id) toggle();
    else playList([asTrack(t)], 0, { source: 'other', label: 'Admin review', href: '/admin/tracks' });
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <FilterChips<Filter>
          value={status}
          onChange={(v) => setParams(v ? { status: v } : { status: '' })}
          options={[
            { value: 'pending_review', label: 'In review', count: stats?.tracks.pending_review },
            { value: 'published', label: 'Live' },
            { value: 'draft', label: 'Drafts' },
            { value: 'rejected', label: 'Sent back' },
            { value: 'removed', label: 'Removed' },
            { value: 'processing_failed', label: 'Failed processing' },
            { value: '', label: 'All' },
          ]}
        />
        <SearchInput value={text} onChange={setText} placeholder="Search title or artist" />
      </div>

      {status === 'pending_review' && (
        <p className="mt-4 text-sm text-dusk">Tracks from artists who aren't approved yet wait here. Approving the artist publishes all of their waiting tracks at once.</p>
      )}

      <div className={`mt-6 ${tableWrap}`}>
        <table className={table}>
          <thead className={thead}>
            <tr>
              <th className={th}>Track</th>
              <th className={th}>Status</th>
              <th className={th}>File</th>
              <th className={`${th} text-right`}>Plays</th>
              <th className={th}>Uploaded</th>
              <th className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-smoke">
            {isLoading ? (
              <EmptyRow colSpan={6}>Loading…</EmptyRow>
            ) : !data?.tracks.length ? (
              <EmptyRow colSpan={6}>{status === 'pending_review' ? 'Nothing waiting for review.' : 'No tracks match.'}</EmptyRow>
            ) : (
              data.tracks.map((t) => {
                const active = currentId === t.id;
                return (
                  <tr key={t.id} className="align-top hover:bg-velvet/60">
                    <td className={td}>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => listen(t)}
                          disabled={!t.streamUrl}
                          className="group relative shrink-0 disabled:cursor-not-allowed"
                          aria-label={active && isPlaying ? `Pause ${t.title}` : `Listen to ${t.title}`}
                        >
                          <Cover src={t.coverUrl} alt="" className="size-12" />
                          {t.streamUrl && (
                            <span className={`absolute inset-0 grid place-items-center rounded-[var(--radius-cover)] bg-night/60 ${active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                              {active && isPlaying ? <Pause className="size-5 fill-current" /> : <Play className="size-5 fill-current" />}
                            </span>
                          )}
                        </button>
                        <div className="min-w-0">
                          <p className={`truncate font-semibold ${active ? 'text-coral' : ''}`}>{t.title}</p>
                          <p className="truncate text-xs text-dusk">
                            {t.artist.name}
                            {t.explicit ? ' · Explicit' : ''}
                            {t.genres.length ? ` · ${t.genres.join(', ')}` : ''}
                          </p>
                        </div>
                      </div>
                      {t.rejectionReason && <p className="mt-2 max-w-md text-xs text-danger">Note: {t.rejectionReason}</p>}
                      {t.processing.status === 'failed' && (
                        <p className="mt-2 max-w-md text-xs text-danger">
                          {t.processing.error}
                          {t.processing.detail && <span className="mt-1 block font-mono text-[11px] break-all text-dusk">{t.processing.detail}</span>}
                        </p>
                      )}
                    </td>
                    <td className={td}>
                      <StatusPill status={t.processing.status === 'ready' ? t.status : t.processing.status} />
                    </td>
                    <td className={`${td} whitespace-nowrap text-dusk`}>
                      {t.originalFormat?.toUpperCase()} {formatBytes(t.originalSizeBytes)}
                      <br />
                      {t.durationSec ? formatDuration(t.durationSec) : '–'}
                    </td>
                    <td className={`${td} text-right tabular-nums`}>{formatCount(t.playCount)}</td>
                    <td className={`${td} whitespace-nowrap text-dusk`}>{formatDate(t.createdAt)}</td>
                    <td className={td}>
                      <div className="flex justify-end gap-2">
                        {(t.status === 'pending_review' || t.status === 'draft' || t.status === 'rejected') && t.processing.status === 'ready' && (
                          <ActionButton tone="primary" onClick={() => action.mutate({ url: `/admin/tracks/${t.id}/approve`, success: `"${t.title}" is live` })}>
                            Publish
                          </ActionButton>
                        )}
                        {(t.status === 'pending_review' || t.status === 'published') && (
                          <ActionButton onClick={() => setDialog({ track: t, mode: 'reject' })}>Send back</ActionButton>
                        )}
                        {t.status !== 'removed' ? (
                          <ActionButton tone="danger" onClick={() => setDialog({ track: t, mode: 'remove' })}>
                            Remove
                          </ActionButton>
                        ) : (
                          <ActionButton onClick={() => action.mutate({ url: `/admin/tracks/${t.id}/restore`, success: 'Restored as a draft' })}>Restore</ActionButton>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {dialog && <ReasonDialog track={dialog.track} mode={dialog.mode} onClose={() => setDialog(null)} />}
    </div>
  );
}

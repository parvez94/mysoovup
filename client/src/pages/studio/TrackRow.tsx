import { Link } from 'react-router';
import { Cover } from '@/components/Cover';
import { StatusBadge } from '@/components/studio/StatusBadge';
import { formatCount, formatDate, formatDuration } from '@/lib/format';
import type { StudioTrack } from '@/lib/studio';

export function TrackTable({ tracks }: { tracks: StudioTrack[] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-smoke">
      <table className="w-full text-left text-sm">
        <thead className="bg-velvet text-dusk">
          <tr>
            <th className="px-4 py-3 font-medium">Track</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="hidden px-4 py-3 text-right font-medium md:table-cell">Plays</th>
            <th className="hidden px-4 py-3 text-right font-medium md:table-cell">Likes</th>
            <th className="hidden px-4 py-3 font-medium lg:table-cell">Added</th>
            <th className="hidden px-4 py-3 text-right font-medium sm:table-cell">Length</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-smoke">
          {tracks.map((t) => (
            <tr key={t.id} className="transition-colors hover:bg-velvet/60">
              <td className="px-4 py-3">
                <Link to={`/studio/tracks/${t.id}`} className="flex min-w-0 items-center gap-3 font-semibold hover:underline">
                  <Cover src={t.coverUrl} alt="" className="size-11" />
                  <span className="truncate">{t.title}</span>
                  {t.aiStatus === 'ai' && <span className="shrink-0 rounded-sm border border-dusk/50 px-1 text-[9px] font-bold text-mist">AI</span>}
                </Link>
              </td>
              <td className="px-4 py-3">
                <StatusBadge track={t} />
              </td>
              <td className="hidden px-4 py-3 text-right tabular-nums md:table-cell">{formatCount(t.playCount)}</td>
              <td className="hidden px-4 py-3 text-right tabular-nums md:table-cell">{formatCount(t.likeCount)}</td>
              <td className="hidden px-4 py-3 text-dusk lg:table-cell">{formatDate(t.createdAt)}</td>
              <td className="hidden px-4 py-3 text-right text-dusk tabular-nums sm:table-cell">{t.durationSec ? formatDuration(t.durationSec) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

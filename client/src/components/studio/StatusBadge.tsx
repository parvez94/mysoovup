import { Loader2 } from 'lucide-react';
import type { StudioTrack } from '@/lib/studio';

/** One badge per track: processing state wins over publish state while audio is being prepared. */
export function StatusBadge({ track }: { track: Pick<StudioTrack, 'status' | 'processing'> }) {
  const p = track.processing.status;
  if (p === 'pending' || p === 'processing') {
    return (
      <Badge className="bg-gold/15 text-gold">
        <Loader2 className="size-3 animate-spin" aria-hidden /> Processing
      </Badge>
    );
  }
  if (p === 'failed') return <Badge className="bg-danger/15 text-danger">Couldn't process</Badge>;

  switch (track.status) {
    case 'published':
      return <Badge className="bg-success/15 text-success">Live</Badge>;
    case 'pending_review':
      return <Badge className="bg-gold/15 text-gold">In review</Badge>;
    case 'rejected':
      return <Badge className="bg-danger/15 text-danger">Changes needed</Badge>;
    default:
      return <Badge className="bg-smoke text-dusk">Draft</Badge>;
  }
}

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${className}`}>{children}</span>;
}

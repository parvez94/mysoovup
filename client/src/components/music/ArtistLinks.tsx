import { Fragment } from 'react';
import { Link } from 'react-router';
import type { Track } from '@/lib/types';

/** "Artist, Featured One, Featured Two" with the main artist linked. */
export function ArtistLinks({ track, className = 'hover:text-mist hover:underline' }: { track: Pick<Track, 'artist' | 'featuredArtists' | 'explicit' | 'aiGenerated'>; className?: string }) {
  return (
    <>
      {track.explicit && (
        <span className="mr-1.5 inline-grid h-4 min-w-4 place-items-center rounded-sm bg-dusk/30 px-1 align-[1px] text-[9px] font-bold text-mist" title="Explicit">
          E
        </span>
      )}
      {track.aiGenerated && (
        <span
          className="mr-1.5 inline-grid h-4 place-items-center rounded-sm border border-dusk/50 px-1 align-[1px] text-[9px] font-bold tracking-wide text-mist"
          title="AI-generated song"
          aria-label="AI-generated"
        >
          AI
        </span>
      )}
      {track.artist.slug ? (
        <Link to={`/artist/${track.artist.slug}`} className={className} onClick={(e) => e.stopPropagation()}>
          {track.artist.name}
        </Link>
      ) : (
        <span>{track.artist.name}</span>
      )}
      {track.featuredArtists.map((name) => (
        <Fragment key={name}>, {name}</Fragment>
      ))}
    </>
  );
}

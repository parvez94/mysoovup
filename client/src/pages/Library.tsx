import { useState } from 'react';
import { Link } from 'react-router';
import { Heart, Plus } from 'lucide-react';
import { useFollowing, useLikedSongs } from '@/lib/catalog';
import { useCreatePlaylist, useMyPlaylists } from '@/lib/library';
import { ArtistCard, PlaylistCardView } from '@/components/music/Cards';
import { PlayListButton } from '@/components/music/Cards';
import { TrackList } from '@/components/music/TrackList';

type Tab = 'playlists' | 'artists';

export function LibraryPage() {
  const [tab, setTab] = useState<Tab>('playlists');
  const playlists = useMyPlaylists();
  const following = useFollowing();
  const liked = useLikedSongs();
  const create = useCreatePlaylist();

  const chip = (t: Tab, label: string) => (
    <button
      type="button"
      aria-pressed={tab === t}
      onClick={() => setTab(t)}
      className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${tab === t ? 'bg-mist text-night' : 'bg-velvet text-dusk hover:text-mist'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="pt-2">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-4xl font-extrabold md:text-5xl">Your library</h1>
        <button type="button" onClick={() => create.create()} className="inline-flex h-10 items-center gap-2 rounded-full border border-haze px-4 text-sm font-semibold hover:border-mist">
          <Plus className="size-4" aria-hidden /> New playlist
        </button>
      </div>
      <div className="mt-6 flex gap-2" role="group" aria-label="Show">
        {chip('playlists', 'Playlists')}
        {chip('artists', 'Artists')}
      </div>

      {tab === 'playlists' ? (
        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
          <Link
            to="/library/liked"
            className="relative col-span-2 flex min-h-56 flex-col justify-end overflow-hidden rounded-xl p-5"
            style={{ background: 'linear-gradient(135deg, var(--color-coral), var(--color-pink) 55%, #8a2be2)' }}
          >
            <Heart className="absolute top-5 left-5 size-8 fill-white text-white" aria-hidden />
            <p className="font-display text-3xl font-extrabold text-white">Liked songs</p>
            <p className="mt-1 text-sm font-medium text-white/85">{liked.data ? `${liked.data.total} ${liked.data.total === 1 ? 'song' : 'songs'}` : ' '}</p>
          </Link>
          {playlists.data?.map((p) => (
            <PlaylistCardView key={p.id} playlist={p} />
          ))}
        </div>
      ) : following.data?.length ? (
        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
          {following.data.map((a) => (
            <ArtistCard key={a.id} artist={a} />
          ))}
        </div>
      ) : (
        <p className="mt-10 text-dusk">Artists you follow show up here. Open an artist's page and select Follow.</p>
      )}
    </div>
  );
}

export function LikedSongsPage() {
  const { data, isLoading } = useLikedSongs();
  const context = { source: 'library' as const, label: 'Liked songs', href: '/library/liked' };
  return (
    <div>
      <header
        className="flex min-h-[260px] items-end gap-6 rounded-2xl px-6 pb-7 md:px-8"
        style={{ background: 'linear-gradient(160deg, var(--color-coral), var(--color-pink) 50%, color-mix(in oklab, #8a2be2 50%, var(--color-night)))' }}
      >
        <div className="hidden size-40 shrink-0 place-items-center rounded-lg bg-white/15 shadow-2xl shadow-black/30 backdrop-blur sm:grid">
          <Heart className="size-16 fill-white text-white" aria-hidden />
        </div>
        <div>
          <p className="text-sm font-semibold text-white/90">Playlist</p>
          <h1 className="mt-1 text-5xl font-extrabold text-white md:text-7xl">Liked songs</h1>
          <p className="mt-3 text-sm font-medium text-white/90">{data ? `${data.total} ${data.total === 1 ? 'song' : 'songs'}` : ' '}</p>
        </div>
      </header>

      {isLoading ? (
        <div className="mt-8 h-64 animate-pulse rounded-xl bg-velvet" />
      ) : data?.tracks.length ? (
        <>
          <div className="mt-6">
            <PlayListButton tracks={data.tracks} context={context} />
          </div>
          <div className="mt-6">
            <TrackList tracks={data.tracks} context={context} column="added" />
          </div>
        </>
      ) : (
        <div className="mt-16 text-center">
          <p className="font-display text-2xl font-bold">Songs you like will appear here</p>
          <p className="mt-2 text-dusk">Save songs by selecting the heart.</p>
          <Link to="/search" className="mt-6 inline-flex h-11 items-center rounded-full bg-mist px-6 text-sm font-semibold text-night hover:bg-white">
            Find songs
          </Link>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { useParams } from 'react-router';
import { BadgeCheck } from 'lucide-react';
import { useArtist } from '@/lib/catalog';
import { useFollow } from '@/lib/library';
import { formatCount } from '@/lib/format';
import { PlayListButton } from '@/components/music/Cards';
import { TrackList } from '@/components/music/TrackList';
import { PlaceholderPage } from './Placeholder';
import type { Artist } from '@/lib/types';

function FollowButton({ artist }: { artist: Artist }) {
  const { following, toggle } = useFollow(artist);
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={following}
      className={`h-9 rounded-full border px-5 text-sm font-semibold transition-colors ${following ? 'border-coral text-coral' : 'border-haze text-mist hover:border-mist'}`}
    >
      {following ? 'Following' : 'Follow'}
    </button>
  );
}

function FollowerLine({ artist }: { artist: Artist }) {
  const { followerCount } = useFollow(artist);
  return (
    <p className="mt-3 text-sm font-medium text-mist/90">
      {formatCount(artist.totalPlays)} plays · {formatCount(followerCount)} {followerCount === 1 ? 'follower' : 'followers'}
    </p>
  );
}

export function ArtistPage() {
  const { slug = '' } = useParams();
  const { data, isLoading, isError } = useArtist(slug);
  const [showAll, setShowAll] = useState(false);

  if (isError) return <PlaceholderPage title="Artist not found" description="This artist doesn't exist or isn't on mysoovup yet." />;
  if (isLoading || !data) return <div className="mt-2 h-80 animate-pulse rounded-2xl bg-velvet" />;

  const { artist, popular, latest } = data;
  const context = { source: 'artist' as const, label: artist.name, href: `/artist/${artist.slug}` };

  return (
    <div>
      {/* Hero */}
      <header className="relative flex min-h-[300px] items-end overflow-hidden rounded-2xl px-5 pt-16 pb-7 md:min-h-[360px] md:px-8">
        {artist.bannerUrl || artist.avatarUrl ? (
          <img src={artist.bannerUrl ?? artist.avatarUrl} alt="" className={`absolute inset-0 size-full object-cover ${artist.bannerUrl ? '' : 'scale-110 blur-2xl'}`} />
        ) : (
          <div className="absolute inset-0 bg-sunset" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-night via-night/40 to-transparent" />

        <div className="relative flex items-end gap-6">
          {!artist.bannerUrl && (
            <div className="hidden size-44 shrink-0 overflow-hidden rounded-full shadow-2xl shadow-black/50 sm:block">
              {artist.avatarUrl ? (
                <img src={artist.avatarUrl} alt="" className="size-full object-cover" />
              ) : (
                <div className="grid size-full place-items-center bg-night/30 font-display text-7xl font-extrabold text-white">{artist.name.slice(0, 1)}</div>
              )}
            </div>
          )}
          <div className="min-w-0">
            {artist.verified && (
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <BadgeCheck className="size-5 text-gold" aria-hidden /> Verified artist
              </p>
            )}
            <h1 className="mt-1 text-5xl leading-[0.95] font-extrabold break-words md:text-7xl lg:text-8xl">{artist.name}</h1>
            <FollowerLine artist={artist} />
          </div>
        </div>
      </header>

      <div className="mt-6 flex items-center gap-5">
        <PlayListButton tracks={popular.length ? popular : latest} context={context} />
        <FollowButton artist={artist} />
      </div>

      {popular.length ? (
        <section className="mt-10" aria-labelledby="popular">
          <h2 id="popular" className="mb-4 text-2xl font-bold">
            Popular
          </h2>
          <TrackList tracks={showAll ? popular : popular.slice(0, 5)} context={context} />
          {popular.length > 5 && (
            <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-3 px-3 text-sm font-semibold text-dusk hover:text-mist">
              {showAll ? 'Show less' : 'See more'}
            </button>
          )}
        </section>
      ) : (
        <p className="mt-10 text-dusk">{artist.name} hasn't released any songs yet.</p>
      )}

      {latest.length > 5 && (
        <section className="mt-12" aria-labelledby="all-releases">
          <h2 id="all-releases" className="mb-4 text-2xl font-bold">
            All songs
          </h2>
          <TrackList tracks={latest} context={{ ...context, label: `${artist.name} · All songs` }} column="none" />
        </section>
      )}

      {(artist.bio || Object.values(artist.links).some(Boolean)) && (
        <section className="mt-12 max-w-3xl" aria-labelledby="about">
          <h2 id="about" className="mb-4 text-2xl font-bold">
            About
          </h2>
          <div className="rounded-2xl bg-velvet p-6">
            {artist.bio && <p className="leading-relaxed whitespace-pre-line text-mist/90">{artist.bio}</p>}
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
              {artist.links.website && (
                <a href={artist.links.website} target="_blank" rel="noopener noreferrer" className="text-dusk hover:text-mist">
                  Website
                </a>
              )}
              {artist.links.instagram && (
                <a href={`https://instagram.com/${artist.links.instagram.replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer" className="text-dusk hover:text-mist">
                  Instagram
                </a>
              )}
              {artist.links.youtube && (
                <a href={`https://youtube.com/${artist.links.youtube.startsWith('@') ? artist.links.youtube : `@${artist.links.youtube}`}`} target="_blank" rel="noopener noreferrer" className="text-dusk hover:text-mist">
                  YouTube
                </a>
              )}
              {artist.links.tiktok && (
                <a href={`https://tiktok.com/@${artist.links.tiktok.replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer" className="text-dusk hover:text-mist">
                  TikTok
                </a>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

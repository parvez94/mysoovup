import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Globe, Lock, Pencil, Trash2 } from 'lucide-react';
import { usePlaylist } from '@/lib/catalog';
import { api, getApiError } from '@/lib/api';
import { toast } from '@/stores/toast';
import { formatDuration } from '@/lib/format';
import { PlayListButton } from '@/components/music/Cards';
import { PlaylistArt } from '@/components/music/PlaylistArt';
import { TrackList } from '@/components/music/TrackList';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { TextArea, Toggle } from '@/components/ui/Controls';
import { PlaceholderPage } from './Placeholder';
import type { PlaylistCard } from '@/lib/types';

function EditDialog({ playlist, onClose }: { playlist: PlaylistCard; onClose: () => void }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState(playlist.title);
  const [description, setDescription] = useState(playlist.description ?? '');
  const [isPublic, setIsPublic] = useState(playlist.isPublic);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/playlists/${playlist.id}`, { title, description, isPublic });
      await Promise.all([qc.invalidateQueries({ queryKey: ['playlist', playlist.id] }), qc.invalidateQueries({ queryKey: ['me', 'playlists'] })]);
      onClose();
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <form
        onSubmit={onSubmit}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-title"
        className="w-full max-w-md space-y-5 rounded-2xl border border-smoke bg-velvet p-6 shadow-2xl"
      >
        <h2 id="edit-title" className="text-2xl font-bold">
          Edit playlist
        </h2>
        {error && <p className="text-sm text-danger">{error}</p>}
        <Field label="Name" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} autoFocus />
        <TextArea label="Description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} />
        <Toggle checked={isPublic} onChange={setIsPublic} label="Public" description="Anyone with the link can see and play it." />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving} disabled={!title.trim()}>
            Save
          </Button>
        </div>
      </form>
    </div>
  );
}

export function PlaylistPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, isError } = usePlaylist(id);
  const [editing, setEditing] = useState(false);

  if (isError) return <PlaceholderPage title="Playlist not found" description="This playlist doesn't exist or is private." />;
  if (isLoading || !data) return <div className="mt-2 h-72 animate-pulse rounded-2xl bg-velvet" />;

  const { playlist, tracks } = data;
  const context = { source: 'playlist' as const, label: playlist.title, href: `/playlist/${playlist.id}` };
  const total = tracks.reduce((a, t) => a + t.durationSec, 0);

  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['playlist', id] }), qc.invalidateQueries({ queryKey: ['me', 'playlists'] })]);

  async function removeTrack(trackId: string) {
    try {
      await api.delete(`/playlists/${id}/tracks/${trackId}`);
      await refresh();
      toast('Removed from playlist');
    } catch (err) {
      toast(getApiError(err).message);
    }
  }

  async function deletePlaylist() {
    if (!window.confirm(`Delete "${playlist.title}"? This can't be undone.`)) return;
    try {
      await api.delete(`/playlists/${id}`);
      await qc.invalidateQueries({ queryKey: ['me', 'playlists'] });
      toast('Playlist deleted');
      navigate('/library', { replace: true });
    } catch (err) {
      toast(getApiError(err).message);
    }
  }

  return (
    <div>
      <header className="relative overflow-hidden rounded-2xl bg-velvet p-6 md:p-8">
        {playlist.mosaic[0] || playlist.coverUrl ? (
          <img src={playlist.coverUrl ?? playlist.mosaic[0]} alt="" className="absolute inset-0 size-full scale-125 object-cover opacity-40 blur-3xl" aria-hidden />
        ) : (
          <div className="absolute inset-0 bg-sunset opacity-30 blur-2xl" aria-hidden />
        )}
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end">
          <PlaylistArt playlist={playlist} className="size-44 shadow-2xl shadow-black/50 md:size-52" />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              {playlist.isPublic ? <Globe className="size-4" aria-hidden /> : <Lock className="size-4" aria-hidden />}
              {playlist.isEditorial ? 'Curated by mysoovup' : playlist.isPublic ? 'Public playlist' : 'Private playlist'}
            </p>
            <h1 className="mt-1 text-4xl leading-tight font-extrabold break-words md:text-6xl">{playlist.title}</h1>
            {playlist.description && <p className="mt-2 max-w-2xl text-mist/80">{playlist.description}</p>}
            <p className="mt-3 text-sm font-medium text-mist/90">
              {playlist.owner.name} · {tracks.length} {tracks.length === 1 ? 'song' : 'songs'}
              {total ? `, ${formatDuration(total)}` : ''}
            </p>
          </div>
        </div>
      </header>

      <div className="mt-6 flex items-center gap-4">
        <PlayListButton tracks={tracks} context={context} />
        {playlist.isOwner && (
          <>
            <button type="button" onClick={() => setEditing(true)} className="rounded-full p-2 text-dusk hover:text-mist" aria-label="Edit playlist" title="Edit playlist">
              <Pencil className="size-5" />
            </button>
            <button type="button" onClick={deletePlaylist} className="rounded-full p-2 text-dusk hover:text-danger" aria-label="Delete playlist" title="Delete playlist">
              <Trash2 className="size-5" />
            </button>
          </>
        )}
      </div>

      {tracks.length ? (
        <div className="mt-6">
          <TrackList tracks={tracks} context={context} column="added" onRemove={playlist.isOwner ? (t) => removeTrack(t.id) : undefined} />
        </div>
      ) : (
        <div className="mt-12 text-center">
          <p className="font-display text-2xl font-bold">This playlist is empty</p>
          <p className="mt-2 text-dusk">{playlist.isOwner ? 'Add songs from any song\'s "…" menu, under "Add to playlist".' : 'Check back later.'}</p>
        </div>
      )}

      {editing && <EditDialog playlist={playlist} onClose={() => setEditing(false)} />}
    </div>
  );
}

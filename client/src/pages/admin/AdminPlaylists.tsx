import { useState } from 'react';
import { Link } from 'react-router';
import { useAdminAction, useAdminPlaylists } from '@/lib/admin';
import { useCreatePlaylist } from '@/lib/library';
import { PlaylistArt } from '@/components/music/PlaylistArt';
import { Toggle } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Plus } from 'lucide-react';
import { EmptyRow, FilterChips, SearchInput, table, tableWrap, td, th, thead, useDebounced } from './shared';

export function AdminPlaylistsPage() {
  const [filter, setFilter] = useState<'editorial' | ''>('');
  const [text, setText] = useState('');
  const q = useDebounced(text);
  const { data, isLoading } = useAdminPlaylists({ status: filter, q });
  const action = useAdminAction();
  const create = useCreatePlaylist();

  return (
    <div>
      <p className="max-w-2xl text-dusk">
        Curated playlists fill the "Made for you" row on the home page. To make one, create a playlist, add songs from any song's "…" menu, then mark it as curated here.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <FilterChips<'editorial'>
          value={filter}
          onChange={setFilter}
          options={[
            { value: '', label: 'All public and private' },
            { value: 'editorial', label: 'Curated' },
          ]}
        />
        <div className="flex items-center gap-3">
          <SearchInput value={text} onChange={setText} placeholder="Search playlists" />
          <Button type="button" variant="secondary" onClick={() => create.create({ title: 'New curated playlist' })}>
            <Plus className="size-4" aria-hidden /> New playlist
          </Button>
        </div>
      </div>

      <div className={`mt-6 ${tableWrap}`}>
        <table className={table}>
          <thead className={thead}>
            <tr>
              <th className={th}>Playlist</th>
              <th className={th}>Owner</th>
              <th className={`${th} text-right`}>Songs</th>
              <th className={th}>Visibility</th>
              <th className={th}>Curated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-smoke">
            {isLoading ? (
              <EmptyRow colSpan={5}>Loading…</EmptyRow>
            ) : !data?.playlists.length ? (
              <EmptyRow colSpan={5}>No playlists yet.</EmptyRow>
            ) : (
              data.playlists.map((p) => (
                <tr key={p.id} className="hover:bg-velvet/60">
                  <td className={td}>
                    <Link to={`/playlist/${p.id}`} className="flex items-center gap-3 font-semibold hover:underline">
                      <PlaylistArt playlist={p} className="size-11" />
                      <span className="truncate">{p.title}</span>
                    </Link>
                  </td>
                  <td className={`${td} text-dusk`}>{p.owner.name}</td>
                  <td className={`${td} text-right tabular-nums`}>{p.trackCount}</td>
                  <td className={`${td} text-dusk`}>{p.isPublic ? 'Public' : 'Private'}</td>
                  <td className={td}>
                    <div className="w-20">
                      <Toggle
                        checked={p.isEditorial}
                        onChange={(v) =>
                          !v || p.isPublic
                            ? action.mutate({ method: 'patch', url: `/admin/playlists/${p.id}`, body: { isEditorial: v }, success: v ? 'Marked as curated' : 'No longer curated' })
                            : window.alert('Make this playlist public before marking it as curated.')
                        }
                        label={p.isEditorial ? 'Yes' : 'No'}
                      />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

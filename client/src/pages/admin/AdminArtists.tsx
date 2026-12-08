import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { BadgeCheck } from 'lucide-react';
import { useAdminArtists, useAdminAction, useAdminStats, type AdminArtist } from '@/lib/admin';
import { formatCount, formatDate } from '@/lib/format';
import { ActionButton, EmptyRow, FilterChips, SearchInput, StatusPill, table, tableWrap, td, th, thead, useDebounced } from './shared';

type Status = AdminArtist['status'];

export function AdminArtistsPage() {
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') ?? 'pending') as Status | '';
  const [text, setText] = useState('');
  const q = useDebounced(text);
  const { data, isLoading } = useAdminArtists({ status, q });
  const stats = useAdminStats().data;
  const action = useAdminAction();

  const run = (a: AdminArtist, verb: 'approve' | 'reject' | 'suspend' | 'reinstate') => {
    if (verb === 'suspend' && !window.confirm(`Suspend ${a.name}? Their songs come down until you reinstate them.`)) return;
    if (verb === 'reject' && !window.confirm(`Reject ${a.name}? They won't be able to publish.`)) return;
    const done = { approve: 'Approved', reject: 'Rejected', suspend: 'Suspended', reinstate: 'Reinstated' }[verb];
    action.mutate({ url: `/admin/artists/${a.id}/${verb}`, success: `${done} ${a.name}` });
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <FilterChips<Status>
          value={status}
          onChange={(v) => setParams(v ? { status: v } : { status: '' })}
          options={[
            { value: 'pending', label: 'Pending', count: stats?.artists.pending },
            { value: 'approved', label: 'Approved' },
            { value: 'suspended', label: 'Suspended' },
            { value: 'rejected', label: 'Rejected' },
            { value: '', label: 'All' },
          ]}
        />
        <SearchInput value={text} onChange={setText} placeholder="Search artists" />
      </div>

      <div className={`mt-6 ${tableWrap}`}>
        <table className={table}>
          <thead className={thead}>
            <tr>
              <th className={th}>Artist</th>
              <th className={th}>Status</th>
              <th className={`${th} text-right`}>Live tracks</th>
              <th className={`${th} text-right`}>Waiting</th>
              <th className={`${th} text-right`}>Followers</th>
              <th className={th}>Joined</th>
              <th className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-smoke">
            {isLoading ? (
              <EmptyRow colSpan={7}>Loading…</EmptyRow>
            ) : !data?.artists.length ? (
              <EmptyRow colSpan={7}>{status === 'pending' ? 'No artists are waiting for approval.' : 'No artists match.'}</EmptyRow>
            ) : (
              data.artists.map((a) => (
                <tr key={a.id} className="hover:bg-velvet/60">
                  <td className={td}>
                    <div className="flex items-center gap-3">
                      <div className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-sunset font-display font-bold text-white">
                        {a.avatarUrl ? <img src={a.avatarUrl} alt="" className="size-full object-cover" /> : a.name.slice(0, 1)}
                      </div>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1 font-semibold">
                          {a.status === 'approved' ? (
                            <Link to={`/artist/${a.slug}`} className="truncate hover:underline">
                              {a.name}
                            </Link>
                          ) : (
                            <span className="truncate">{a.name}</span>
                          )}
                          {a.verified && <BadgeCheck className="size-4 shrink-0 text-gold" aria-label="Verified" />}
                        </p>
                        <p className="truncate text-xs text-dusk">{a.user?.email ?? 'No account'}</p>
                      </div>
                    </div>
                  </td>
                  <td className={td}>
                    <StatusPill status={a.status} />
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{a.trackCount}</td>
                  <td className={`${td} text-right tabular-nums`}>
                    {a.waitingTracks ? (
                      <Link to={`/admin/tracks?status=pending_review&q=${encodeURIComponent(a.name)}`} className="font-semibold text-gold hover:underline">
                        {a.waitingTracks}
                      </Link>
                    ) : (
                      <span className="text-dusk">0</span>
                    )}
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{formatCount(a.followerCount)}</td>
                  <td className={`${td} whitespace-nowrap text-dusk`}>{formatDate(a.createdAt)}</td>
                  <td className={td}>
                    <div className="flex justify-end gap-2">
                      {a.status === 'pending' && (
                        <>
                          <ActionButton tone="primary" onClick={() => run(a, 'approve')}>
                            Approve{a.waitingTracks ? ` + publish ${a.waitingTracks}` : ''}
                          </ActionButton>
                          <ActionButton tone="danger" onClick={() => run(a, 'reject')}>
                            Reject
                          </ActionButton>
                        </>
                      )}
                      {a.status === 'approved' && (
                        <>
                          <ActionButton onClick={() => action.mutate({ method: 'patch', url: `/admin/artists/${a.id}`, body: { verified: !a.verified }, success: a.verified ? 'Verified badge removed' : 'Marked as verified' })}>
                            {a.verified ? 'Unverify' : 'Verify'}
                          </ActionButton>
                          <ActionButton tone="danger" onClick={() => run(a, 'suspend')}>
                            Suspend
                          </ActionButton>
                        </>
                      )}
                      {(a.status === 'suspended' || a.status === 'rejected') && (
                        <ActionButton onClick={() => run(a, 'reinstate')}>Reinstate</ActionButton>
                      )}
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

import { useState } from 'react';
import { useAdminUsers, useAdminAction, type AdminUser } from '@/lib/admin';
import { useAuth } from '@/stores/auth';
import { formatDate } from '@/lib/format';
import { ActionButton, EmptyRow, FilterChips, SearchInput, StatusPill, table, tableWrap, td, th, thead, useDebounced } from './shared';

type Role = AdminUser['role'];

export function AdminUsersPage() {
  const me = useAuth((s) => s.user);
  const [role, setRole] = useState<Role | ''>('');
  const [text, setText] = useState('');
  const q = useDebounced(text);
  const { data, isLoading } = useAdminUsers({ role, q });
  const action = useAdminAction();

  const changeRole = (u: AdminUser, next: Role) => {
    if (next === u.role) return;
    const msg =
      next === 'admin'
        ? `Make ${u.displayName} an admin? They'll be able to manage everything.`
        : next === 'artist'
          ? `Make ${u.displayName} an artist? They get an approved artist profile and can upload.`
          : `Change ${u.displayName} to a listener?`;
    if (!window.confirm(msg)) return;
    action.mutate({ method: 'patch', url: `/admin/users/${u.id}`, body: { role: next }, success: 'Role updated' });
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <FilterChips<Role>
          value={role}
          onChange={setRole}
          options={[
            { value: '', label: 'Everyone' },
            { value: 'listener', label: 'Listeners' },
            { value: 'artist', label: 'Artists' },
            { value: 'admin', label: 'Admins' },
          ]}
        />
        <SearchInput value={text} onChange={setText} placeholder="Search name or email" />
      </div>

      <div className={`mt-6 ${tableWrap}`}>
        <table className={table}>
          <thead className={thead}>
            <tr>
              <th className={th}>Person</th>
              <th className={th}>Role</th>
              <th className={th}>Status</th>
              <th className={th}>Joined</th>
              <th className={th}>Last sign-in</th>
              <th className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-smoke">
            {isLoading ? (
              <EmptyRow colSpan={6}>Loading…</EmptyRow>
            ) : !data?.users.length ? (
              <EmptyRow colSpan={6}>No one matches.</EmptyRow>
            ) : (
              data.users.map((u) => {
                const self = u.id === me?.id;
                return (
                  <tr key={u.id} className="hover:bg-velvet/60">
                    <td className={td}>
                      <p className="font-semibold">
                        {u.displayName}
                        {self && <span className="ml-2 text-xs font-normal text-dusk">(you)</span>}
                      </p>
                      <p className="text-xs text-dusk">{u.email}</p>
                    </td>
                    <td className={td}>
                      <select
                        value={u.role}
                        disabled={self}
                        onChange={(e) => changeRole(u, e.target.value as Role)}
                        aria-label={`Role for ${u.displayName}`}
                        className="h-8 rounded-lg border border-smoke bg-velvet px-2 text-sm text-mist focus:border-mist focus:outline-none disabled:opacity-60"
                      >
                        <option value="listener">Listener</option>
                        <option value="artist">Artist</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className={td}>
                      <StatusPill status={u.status} />
                    </td>
                    <td className={`${td} whitespace-nowrap text-dusk`}>{formatDate(u.createdAt)}</td>
                    <td className={`${td} whitespace-nowrap text-dusk`}>{u.lastLoginAt ? formatDate(u.lastLoginAt) : 'Never'}</td>
                    <td className={td}>
                      <div className="flex justify-end">
                        {!self &&
                          (u.status === 'active' ? (
                            <ActionButton
                              tone="danger"
                              onClick={() =>
                                window.confirm(`Suspend ${u.displayName}? They're signed out and can't sign in until reactivated.`) &&
                                action.mutate({ method: 'patch', url: `/admin/users/${u.id}`, body: { status: 'suspended' }, success: 'Account suspended' })
                              }
                            >
                              Suspend
                            </ActionButton>
                          ) : (
                            <ActionButton onClick={() => action.mutate({ method: 'patch', url: `/admin/users/${u.id}`, body: { status: 'active' }, success: 'Account reactivated' })}>
                              Reactivate
                            </ActionButton>
                          ))}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {data && data.total > data.users.length && <p className="mt-3 text-sm text-dusk">Showing {data.users.length} of {data.total}. Search to narrow it down.</p>}
    </div>
  );
}

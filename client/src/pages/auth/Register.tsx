import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Headphones, Mic } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/stores/auth';
import { getApiError } from '@/lib/api';

type AccountType = 'listener' | 'artist';

const TYPES: Array<{ value: AccountType; label: string; text: string; icon: typeof Headphones }> = [
  { value: 'listener', label: 'Listen', text: 'Stream, like and make playlists', icon: Headphones },
  { value: 'artist', label: 'Share my music', text: 'Upload tracks and see your listeners', icon: Mic },
];

export function RegisterPage() {
  const register = useAuth((s) => s.register);
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [accountType, setAccountType] = useState<AccountType>(params.get('type') === 'artist' ? 'artist' : 'listener');
  const [form, setForm] = useState({ displayName: '', artistName: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setFields({});
    try {
      const user = await register({
        accountType,
        email: form.email,
        password: form.password,
        displayName: form.displayName,
        artistName: accountType === 'artist' ? form.artistName || form.displayName : undefined,
      });
      navigate(user.artist ? '/studio' : '/', { replace: true });
    } catch (err) {
      const { message, fields } = getApiError(err);
      setError(message);
      setFields(fields);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Free to join. Takes less than a minute.">
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">I want to</legend>
          <div className="grid grid-cols-2 gap-3">
            {TYPES.map(({ value, label, text, icon: Icon }) => (
              <label
                key={value}
                className={`cursor-pointer rounded-xl border p-3.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-coral ${
                  accountType === value ? 'border-coral bg-coral/10' : 'border-smoke hover:border-haze'
                }`}
              >
                <input type="radio" name="accountType" value={value} checked={accountType === value} onChange={() => setAccountType(value)} className="sr-only" />
                <Icon className="size-5" aria-hidden />
                <span className="mt-2 block text-sm font-semibold">{label}</span>
                <span className="mt-0.5 block text-xs leading-snug text-dusk">{text}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {error && (
          <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}

        <Field label="Your name" autoComplete="name" required value={form.displayName} onChange={set('displayName')} error={fields.displayName} />
        {accountType === 'artist' && (
          <Field
            label="Artist name"
            hint="How your name appears on your songs. You can change it later."
            value={form.artistName}
            onChange={set('artistName')}
            placeholder={form.displayName}
            error={fields.artistName}
          />
        )}
        <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} error={fields.email} />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          hint="At least 8 characters, with a letter and a number."
          value={form.password}
          onChange={set('password')}
          error={fields.password}
        />
        <Button type="submit" loading={loading} className="w-full">
          Create account
        </Button>
      </form>
      <p className="mt-8 text-sm text-dusk">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-mist underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}

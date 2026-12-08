import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { api, getApiError } from '@/lib/api';
import { useStudioInvalidate, useStudioOverview } from '@/lib/studio';
import { useAuth } from '@/stores/auth';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { Alert, TextArea } from '@/components/ui/Controls';

interface ProfileForm {
  name: string;
  bio: string;
  country: string;
  website: string;
  instagram: string;
  youtube: string;
  tiktok: string;
}

export function StudioProfilePage() {
  const { data } = useStudioOverview();
  const invalidate = useStudioInvalidate();
  const refreshSession = useAuth((s) => s.init);
  const avatarInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const artist = data?.artist;

  useEffect(() => {
    if (artist && !form) {
      setForm({
        name: artist.name,
        bio: artist.bio ?? '',
        country: artist.country ?? '',
        website: artist.links?.website ?? '',
        instagram: artist.links?.instagram ?? '',
        youtube: artist.links?.youtube ?? '',
        tiktok: artist.links?.tiktok ?? '',
      });
    }
  }, [artist, form]);

  if (!artist || !form) return <div className="h-96 animate-pulse rounded-xl bg-velvet" />;

  const set = (key: keyof ProfileForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => (f ? { ...f, [key]: e.target.value } : f));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setMessage(null);
    setFields({});
    try {
      await api.patch('/studio/profile', {
        name: form.name,
        bio: form.bio,
        country: form.country,
        links: { website: form.website, instagram: form.instagram, youtube: form.youtube, tiktok: form.tiktok },
      });
      await Promise.all([invalidate(), refreshSession()]);
      setMessage({ tone: 'success', text: 'Profile saved.' });
    } catch (err) {
      const { message, fields } = getApiError(err);
      setMessage({ tone: 'danger', text: message });
      setFields({ ...fields, website: fields['links.website'] });
    } finally {
      setSaving(false);
    }
  }

  async function changeAvatar(file?: File) {
    if (!file) return;
    setUploading(true);
    const body = new FormData();
    body.append('image', file);
    try {
      await api.post('/studio/profile/avatar', body);
      await invalidate();
    } catch (err) {
      setMessage({ tone: 'danger', text: getApiError(err).message });
    } finally {
      setUploading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="max-w-2xl space-y-6" noValidate>
      <div className="flex items-center gap-5">
        <button
          type="button"
          onClick={() => avatarInput.current?.click()}
          className="group relative size-28 shrink-0 overflow-hidden rounded-full bg-sunset"
          aria-label="Change profile photo"
        >
          {artist.avatarUrl ? (
            <img src={artist.avatarUrl} alt="" className="size-full object-cover" />
          ) : (
            <span className="font-display text-4xl font-extrabold text-white">{artist.name.slice(0, 1)}</span>
          )}
          <span className="absolute inset-0 grid place-items-center bg-night/60 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            {uploading ? <Loader2 className="size-6 animate-spin" /> : <Camera className="size-6" />}
          </span>
        </button>
        <input ref={avatarInput} type="file" accept=".jpg,.jpeg,.png,.webp" className="sr-only" tabIndex={-1} onChange={(e) => changeAvatar(e.target.files?.[0])} />
        <div>
          <p className="font-semibold">Profile photo</p>
          <p className="text-sm text-dusk">Square image, at least 600×600.</p>
        </div>
      </div>

      {message && <Alert tone={message.tone}>{message.text}</Alert>}

      <Field label="Artist name" value={form.name} onChange={set('name')} error={fields.name} />
      <TextArea label="Bio" rows={5} value={form.bio} onChange={set('bio')} hint="Tell listeners who you are and what your music is about." maxLength={4000} />
      <Field label="Country" value={form.country} onChange={set('country')} placeholder="United States" />

      <fieldset className="space-y-4">
        <legend className="text-xl font-bold">Links</legend>
        <Field label="Website" type="url" value={form.website} onChange={set('website')} error={fields.website} placeholder="https://" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Instagram" value={form.instagram} onChange={set('instagram')} placeholder="@yourname" />
          <Field label="YouTube" value={form.youtube} onChange={set('youtube')} placeholder="@yourchannel" />
          <Field label="TikTok" value={form.tiktok} onChange={set('tiktok')} placeholder="@yourname" />
        </div>
      </fieldset>

      <Button type="submit" loading={saving}>
        Save profile
      </Button>
    </form>
  );
}

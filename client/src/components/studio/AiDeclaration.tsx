import { useState, type FormEvent } from 'react';
import { Bot, Check, Clock, Sparkles, UserRound } from 'lucide-react';
import { Alert, TextArea } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';

export type AiDeclaration = 'human' | 'assisted' | 'ai';
export type AiStatus = 'cleared' | 'needs_review' | 'ai';

const OPTIONS: Array<{ value: AiDeclaration; label: string; text: string; icon: typeof UserRound }> = [
  { value: 'human', label: 'Made by people', text: 'Written, performed and produced by humans. Regular tools like effects and mixing plugins are fine.', icon: UserRound },
  { value: 'assisted', label: 'Made with some AI help', text: 'People made it, with AI used for parts such as mastering, a loop, or a backing track.', icon: Sparkles },
  { value: 'ai', label: 'Fully AI-generated', text: 'Created with a tool like Suno or Udio, from a prompt or with little human performance.', icon: Bot },
];

/** Required question at upload: how was this track made? */
export function AiDeclarationPicker({ value, onChange, error }: { value?: AiDeclaration; onChange: (v: AiDeclaration) => void; error?: string }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">How was this track made?</legend>
      <p className="mt-0.5 mb-3 text-sm text-dusk">Every song is also checked automatically. Only songs made by people can be sold in partner stores.</p>
      <div className="grid gap-2" role="radiogroup">
        {OPTIONS.map(({ value: v, label, text, icon: Icon }) => {
          const on = value === v;
          return (
            <label
              key={v}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-coral ${
                on ? 'border-coral bg-coral/10' : 'border-smoke hover:border-haze'
              }`}
            >
              <input type="radio" name="aiDeclaration" value={v} checked={on} onChange={() => onChange(v)} className="sr-only" />
              <Icon className={`mt-0.5 size-5 shrink-0 ${on ? 'text-coral' : 'text-dusk'}`} aria-hidden />
              <span>
                <span className="block text-sm font-semibold">{label}</span>
                <span className="mt-0.5 block text-xs leading-snug text-dusk">{text}</span>
              </span>
            </label>
          );
        })}
      </div>
      {error && <p className="mt-1.5 text-sm text-danger">{error}</p>}
    </fieldset>
  );
}

/** Explains where the song stands on selling, in the studio's Selling section. */
export function AiSaleStatus({
  status,
  scanStatus,
  appealRequested,
  onRequestReview,
}: {
  status: AiStatus;
  scanStatus: 'pending' | 'done' | 'failed' | 'skipped';
  appealRequested: boolean;
  onRequestReview: (message: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await onRequestReview(message);
      setOpen(false);
    } finally {
      setSending(false);
    }
  };

  if (status === 'cleared') {
    return (
      <p className="flex items-center gap-2 text-sm font-medium text-success">
        <Check className="size-4" aria-hidden /> Cleared for sale. This song was confirmed as made by people.
      </p>
    );
  }
  if (status === 'needs_review') {
    return (
      <p className="flex items-start gap-2 text-sm text-gold">
        <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
        {scanStatus === 'pending'
          ? 'Checking for AI. This usually takes under a minute.'
          : 'Waiting for review. The mysoovup team listens before songs can be sold. You can turn on selling now; it starts once the song is cleared.'}
      </p>
    );
  }
  return (
    <>
      <Alert tone="danger">
        <p className="font-semibold">Not for sale: identified as AI-generated</p>
        <p className="mt-1">It still streams on mysoovup, with an AI label. If people made this song, ask for a review and the team will listen.</p>
        <div className="mt-3">
          {appealRequested ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-gold">
              <Clock className="size-4" aria-hidden /> Review requested
            </span>
          ) : (
            <button type="button" onClick={() => setOpen(true)} className="font-semibold text-mist underline underline-offset-4">
              Ask for a review
            </button>
          )}
        </div>
      </Alert>
      <Dialog open={open} onClose={() => setOpen(false)} title="Ask for a review">
        <form onSubmit={submit} className="space-y-5">
          <TextArea
            label="Anything the team should know? (optional)"
            hint="For example how you recorded it, who played on it, or a link to a session video."
            rows={4}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={sending}>
              Send request
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

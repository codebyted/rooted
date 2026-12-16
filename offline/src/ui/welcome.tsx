import { useRef, useState, useTransition } from "react";
import { Share, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { AuthShell } from "@/components/shared/auth-shell";
import type { Translation } from "@/lib/bible/provider";
import { cn } from "@/lib/utils";
import { createProfile, restoreBackup } from "@offline/data/setup";
import { shouldInstallFirst } from "@offline/platform";

const clean = (value: string) => value.replace(/\D/g, "").slice(0, 6);

/** First launch: a name, a translation and an optional PIN. No email, no password, no server. */
export function Welcome({ translations, onDone }: { translations: Translation[]; onDone: () => void }) {
  const [name, setName] = useState("");
  const [translation, setTranslation] = useState(translations.find((t) => t.isDefault)?.id ?? translations[0]?.id ?? "");
  const [usePin, setUsePin] = useState(false);
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const [installFirst] = useState(shouldInstallFirst);

  return (
    <AuthShell>
      <form
        className="space-y-6"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return setError("Enter your name.");
          if (usePin && pin.length < 4) return setError("A PIN is 4 to 6 digits.");
          if (usePin && pin !== confirm) return setError("The two PINs don't match.");
          setError(null);
          start(async () => {
            try {
              await createProfile({ fullName: name, preferredTranslation: translation, pin: usePin ? pin : null });
              onDone();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
            }
          });
        }}
      >
        {installFirst ? (
          <div role="note" className="space-y-2 rounded-xl border border-forest/30 bg-sage-soft/60 p-4 text-sm">
            <p className="font-medium">Add Rooted to your Home Screen first</p>
            <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
              <li>
                Tap the Share button <Share className="inline size-4 align-text-bottom" aria-label="Share" /> in Safari.
              </li>
              <li>
                Choose <span className="font-medium text-foreground">Add to Home Screen</span>, then Add.
              </li>
              <li>Open Rooted from your Home Screen and set it up there.</li>
            </ol>
            <p className="text-muted-foreground">It then works without internet. Anything set up here in Safari stays in Safari.</p>
          </div>
        ) : null}

        <div className="space-y-2">
          <p className="eyebrow">Welcome</p>
          <h1 className="text-[2rem] leading-tight font-semibold">Let&apos;s set up Rooted</h1>
          <p className="text-sm text-muted-foreground">
            Rooted works without internet. Everything you write stays on this phone. There&apos;s no account to create.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="welcome-name">Your name</Label>
          <Input id="welcome-name" value={name} maxLength={120} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />
        </div>

        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium">Bible translation</legend>
          <div className="grid gap-2">
            {translations.map((t) => (
              <label
                key={t.id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition-colors",
                  translation === t.id ? "border-forest bg-sage-soft/60" : "border-border bg-card hover:bg-muted/50",
                )}
              >
                <input type="radio" name="translation" value={t.id} checked={translation === t.id} onChange={() => setTranslation(t.id)} className="mt-1 accent-[var(--forest)]" />
                <span>
                  <span className="block font-medium">{t.name}</span>
                  <span className="block text-xs text-muted-foreground">{t.id}{t.isDefault ? " · modern English" : " · traditional English"}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="welcome-pin-toggle" className="text-sm font-medium">Lock with a PIN</Label>
            <Switch id="welcome-pin-toggle" checked={usePin} onCheckedChange={setUsePin} />
          </div>
          {usePin ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="welcome-pin">PIN</Label>
                <Input id="welcome-pin" type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(clean(e.target.value))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="welcome-pin2">Repeat PIN</Label>
                <Input id="welcome-pin2" type="password" inputMode="numeric" autoComplete="off" value={confirm} onChange={(e) => setConfirm(clean(e.target.value))} />
              </div>
              <p className="text-xs text-muted-foreground sm:col-span-2">4 to 6 digits. There is no way to reset a forgotten PIN except restoring a backup.</p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Optional. Stops others who use this phone from opening your journal.</p>
          )}
        </div>

        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "Setting up…" : "Begin"}
        </Button>

        <div className="border-t border-border pt-4 text-center">
          <button type="button" className="inline-flex items-center gap-2 text-sm font-medium text-forest hover:underline" onClick={() => fileInput.current?.click()}>
            <Upload className="size-4" aria-hidden="true" />
            Restore from a backup instead
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                await restoreBackup(await file.text());
                onDone();
              } catch (err) {
                setError(err instanceof Error ? err.message : "That backup couldn't be restored.");
              }
            }}
          />
        </div>
      </form>
    </AuthShell>
  );
}

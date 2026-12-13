import { useEffect, useRef, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AuthShell } from "@/components/shared/auth-shell";
import { firstName } from "@/lib/format";
import { checkPin } from "@offline/data/profile";
import { eraseEverything } from "@offline/data/setup";

const MAX_TRIES = 5;
const WAIT_SECONDS = 30;

export function LockScreen({ name, onUnlock }: { name: string; onUnlock: () => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [waitUntil, setWaitUntil] = useState(0);
  const [now, setNow] = useState(0);
  const [eraseOpen, setEraseOpen] = useState(false);
  const [eraseText, setEraseText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const waiting = waitUntil > now;

  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [waiting]);

  useEffect(() => input.current?.focus(), []);

  const submit = async (value: string) => {
    if (waiting || value.length < 4) return;
    if (await checkPin(value)) {
      onUnlock();
      return;
    }
    const next = tries + 1;
    setPin("");
    if (next >= MAX_TRIES) {
      setTries(0);
      setWaitUntil(Date.now() + WAIT_SECONDS * 1000);
      setNow(Date.now());
      setError(`Too many tries. Wait ${WAIT_SECONDS} seconds.`);
    } else {
      setTries(next);
      setError("That PIN isn't right.");
    }
  };

  return (
    <AuthShell>
      <form
        className="space-y-6 text-center"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(pin);
        }}
      >
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-sage-soft text-forest">
          <LockKeyhole className="size-7" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">Welcome back, {firstName(name)}</h1>
          <p className="text-sm text-muted-foreground">Enter your PIN to open Rooted.</p>
        </div>
        <label htmlFor="unlock-pin" className="sr-only">PIN</label>
        <Input
          ref={input}
          id="unlock-pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          className="mx-auto h-14 max-w-56 text-center text-2xl tracking-[0.5em]"
          value={pin}
          disabled={waiting}
          onChange={(e) => {
            const value = e.target.value.replace(/\D/g, "").slice(0, 6);
            setPin(value);
            setError(null);
          }}
        />
        <p role="alert" className="min-h-5 text-sm text-destructive">
          {waiting ? `Too many tries. Wait ${Math.ceil((waitUntil - now) / 1000)} seconds.` : error}
        </p>
        <Button type="submit" size="lg" className="w-full" disabled={waiting || pin.length < 4}>
          Unlock
        </Button>
        <button type="button" className="text-sm text-muted-foreground underline underline-offset-4" onClick={() => setEraseOpen(true)}>
          Forgot your PIN?
        </button>
      </form>

      <AlertDialog open={eraseOpen} onOpenChange={setEraseOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Forgot your PIN?</AlertDialogTitle>
            <AlertDialogDescription>
              Rooted has no server, so a PIN can&apos;t be reset. You can erase everything on this phone and start again, then restore a backup if you have one. Type ERASE to confirm. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input value={eraseText} onChange={(e) => setEraseText(e.target.value)} aria-label="Type ERASE to confirm" autoComplete="off" />
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my data</AlertDialogCancel>
            <AlertDialogAction
              disabled={eraseText.trim() !== "ERASE"}
              onClick={() => eraseEverything().then(() => window.location.assign("/"))}
            >
              Erase everything
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AuthShell>
  );
}

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Download, KeyRound, Shield, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/page-skeleton";
import { useLive } from "@offline/data/live";
import { getViewer } from "@offline/data/profile";
import { getTranslations } from "@offline/data/content";
import { backupJson, restoreBackup, saveFile, setName, setPin, setTranslation } from "@offline/data/setup";
import { isAppleMobile } from "@offline/platform";
import { PinFields } from "@offline/ui/pin-fields";
import { useTitle } from "@offline/ui/title";

function message(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export default function ProfilePage() {
  useTitle("Profile & settings");
  const data = useLive(async () => ({ viewer: await getViewer(), translations: await getTranslations() }), []);
  if (!data) return <PageSkeleton />;
  const { viewer, translations } = data;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Profile & settings" description="Everything here is stored on this phone." />
      <NameSection key={viewer.fullName} initial={viewer.fullName} />
      <section className="surface space-y-3 p-5 sm:p-7" aria-labelledby="tr-heading">
        <h2 id="tr-heading" className="text-lg font-semibold">Bible translation</h2>
        <Select
          value={viewer.preferredTranslation}
          onValueChange={(id) =>
            setTranslation(id).then(
              () => toast.success("Translation updated."),
              (e) => toast.error(message(e)),
            )
          }
        >
          <SelectTrigger aria-label="Preferred translation" className="w-full sm:w-80">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {translations.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.id} · {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">Used for the verse of the day, studies and plans. You can switch while reading too.</p>
      </section>
      <PinSection hasPin={viewer.hasPin} />
      <BackupSection />
      <section className="surface space-y-3 p-5 sm:p-7" aria-labelledby="privacy-heading">
        <h2 id="privacy-heading" className="flex items-center gap-2 text-lg font-semibold">
          <Shield className="size-5 text-sage" aria-hidden="true" />
          Your privacy
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>Rooted works without internet. Your journal, prayers, notes and progress are stored only on this phone.</li>
          <li>Nothing is sent anywhere. There is no account and no server.</li>
          <li>Uninstalling the app or clearing its data deletes everything. Keep a backup somewhere safe.</li>
          <li>A PIN stops someone using your phone from opening Rooted. It does not encrypt the data.</li>
        </ul>
      </section>
      <section className="space-y-1 px-1 text-xs text-muted-foreground" aria-label="Scripture">
        {translations.map((t) => (
          <p key={t.id}>
            {t.name}: {t.attribution ?? t.license}
          </p>
        ))}
      </section>
    </div>
  );
}

function NameSection({ initial }: { initial: string }) {
  const [name, setValue] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <form
      className="surface space-y-3 p-5 sm:p-7"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          try {
            await setName(name);
            toast.success("Name saved.");
          } catch (error) {
            toast.error(message(error));
          }
        });
      }}
    >
      <Label htmlFor="full-name" className="text-lg font-semibold">Your name</Label>
      <div className="flex gap-2">
        <Input id="full-name" value={name} maxLength={120} autoComplete="name" onChange={(e) => setValue(e.target.value)} />
        <Button type="submit" disabled={pending || name.trim() === initial || !name.trim()}>Save</Button>
      </div>
    </form>
  );
}

function PinSection({ hasPin }: { hasPin: boolean }) {
  const [editing, setEditing] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  return (
    <section className="surface space-y-3 p-5 sm:p-7" aria-labelledby="pin-heading">
      <h2 id="pin-heading" className="flex items-center gap-2 text-lg font-semibold">
        <KeyRound className="size-5 text-sage" aria-hidden="true" />
        PIN lock
      </h2>
      <p className="text-sm text-muted-foreground">
        {hasPin ? "Rooted asks for your PIN when it opens and after a minute in the background." : "Add a 4 to 6 digit PIN so only you can open Rooted on this phone."}
      </p>
      {editing ? (
        <PinFields
          submitLabel={hasPin ? "Change PIN" : "Set PIN"}
          onCancel={() => setEditing(false)}
          onSubmit={async (pin) => {
            await setPin(pin);
            toast.success(hasPin ? "PIN changed." : "PIN set.");
            setEditing(false);
          }}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setEditing(true)}>{hasPin ? "Change PIN" : "Set a PIN"}</Button>
          {hasPin ? <Button variant="ghost" onClick={() => setRemoveOpen(true)}>Remove PIN</Button> : null}
        </div>
      )}
      <AlertDialog open={removeOpen} onOpenChange={setRemoveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove your PIN?</AlertDialogTitle>
            <AlertDialogDescription>Anyone using this phone will be able to open Rooted and read your journal.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep PIN</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                setPin(null).then(
                  () => toast.success("PIN removed."),
                  (e) => toast.error(message(e)),
                )
              }
            >
              Remove PIN
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function BackupSection() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<string | null>(null);
  const [busy, start] = useTransition();

  return (
    <section className="surface space-y-3 p-5 sm:p-7" aria-labelledby="backup-heading">
      <h2 id="backup-heading" className="text-lg font-semibold">Backup</h2>
      <p className="text-sm text-muted-foreground">
        Save everything to a file you can keep in Google Drive or iCloud Drive, email to yourself, or move to a new phone. Restoring a backup replaces what is on this phone.
      </p>
      {isAppleMobile() ? (
        <p className="text-sm text-muted-foreground">
          On iPhone and iPad, removing Rooted from the Home Screen deletes everything in it. Save a backup first.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={busy}
          onClick={() =>
            start(async () => {
              try {
                const { fileName, json } = await backupJson();
                await saveFile(fileName, "application/json", json);
              } catch (error) {
                toast.error(message(error));
              }
            })
          }
        >
          <Download className="size-4" aria-hidden="true" /> Save a backup
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => fileInput.current?.click()}>
          <Upload className="size-4" aria-hidden="true" /> Restore a backup
        </Button>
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
            if (file) setPendingFile(await file.text());
          }}
        />
      </div>
      <AlertDialog open={pendingFile !== null} onOpenChange={(open) => !open && setPendingFile(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace everything on this phone?</AlertDialogTitle>
            <AlertDialogDescription>
              Your current journal, prayers, habits and progress will be replaced by the backup. This can&apos;t be undone, so save a backup first if you need the current data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const text = pendingFile;
                setPendingFile(null);
                if (text === null) return;
                restoreBackup(text).then(
                  () => window.location.assign("/home"),
                  (e) => toast.error(message(e)),
                );
              }}
            >
              Restore
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const clean = (value: string) => value.replace(/\D/g, "").slice(0, 6);

/** New PIN plus confirmation. */
export function PinFields({ submitLabel, onSubmit, onCancel }: { submitLabel: string; onSubmit: (pin: string) => Promise<void>; onCancel?: () => void }) {
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="new-pin">New PIN</Label>
          <Input id="new-pin" type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(clean(e.target.value))} aria-describedby="pin-hint" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm-pin">Repeat PIN</Label>
          <Input id="confirm-pin" type="password" inputMode="numeric" autoComplete="off" value={confirm} onChange={(e) => setConfirm(clean(e.target.value))} />
        </div>
      </div>
      <p id="pin-hint" className="text-xs text-muted-foreground">4 to 6 digits. If you forget it, only a backup can bring your data back.</p>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="flex gap-2">
        <Button
          type="button"
          disabled={pending}
          onClick={() => {
            if (pin.length < 4) return setError("A PIN is 4 to 6 digits.");
            if (pin !== confirm) return setError("The two PINs don't match.");
            setError(null);
            start(async () => {
              try {
                await onSubmit(pin);
              } catch (e) {
                setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
              }
            });
          }}
        >
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </div>
  );
}

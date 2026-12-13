"use client";

import { useId, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatReference, parseReference, type PassageRef } from "@/lib/bible/references";

/**
 * Type a reference ("John 15:1-11", "Psalm 23", "Genesis 1-2"); the parsed passage is
 * shown back so the admin can confirm it. The server checks that the verses exist.
 */
export function PassageField({
  label = "Passage",
  initial,
  onChange,
  error,
}: {
  label?: string;
  initial: PassageRef | null;
  onChange: (ref: PassageRef | null) => void;
  error?: string;
}) {
  const id = useId();
  const [text, setText] = useState(initial ? formatReference(initial) : "");
  const parsed = text.trim() ? parseReference(text) : null;
  const message = error ?? (text.trim() && !parsed ? "We couldn't read that reference. Try a form like “John 15:1–11”." : undefined);

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={text}
        placeholder="e.g. John 15:1-11"
        aria-invalid={message ? true : undefined}
        aria-describedby={`${id}-status`}
        onChange={(e) => {
          setText(e.target.value);
          onChange(e.target.value.trim() ? parseReference(e.target.value) : null);
        }}
      />
      <p id={`${id}-status`} className="text-[0.8rem]" aria-live="polite">
        {message ? (
          <span role="alert" className="font-medium text-destructive">{message}</span>
        ) : parsed ? (
          <span className="inline-flex items-center gap-1.5 text-success">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            {formatReference(parsed)}
          </span>
        ) : (
          <span className="text-muted-foreground">Book, chapter and verses.</span>
        )}
      </p>
    </div>
  );
}

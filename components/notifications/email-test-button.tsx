"use client";

import { useTransition } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sendTestEmail } from "@/app/actions/notifications";

export function EmailTestButton() {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await sendTestEmail();
          if (result.ok) toast.success(result.message ?? "Test email sent.");
          else toast.error(result.error);
        })
      }
    >
      <Send className="size-4" aria-hidden="true" />
      {pending ? "Sending…" : "Send a test email"}
    </Button>
  );
}

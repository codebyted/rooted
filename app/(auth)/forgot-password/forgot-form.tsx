"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, fieldAria } from "@/components/shared/field";
import { forgotPasswordSchema } from "@/lib/validation";
import { requestPasswordReset } from "../actions";

export function ForgotPasswordForm() {
  const [pending, startTransition] = useTransition();
  const [sent, setSent] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: "" } });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    startTransition(async () => {
      const result = await requestPasswordReset(values);
      if (result.ok) setSent(result.message ?? "Check your inbox.");
      else setFormError(result.error);
    });
  });

  if (sent) {
    return (
      <div role="status" className="surface flex gap-3 p-5">
        <MailCheck className="mt-0.5 size-5 shrink-0 text-forest" aria-hidden="true" />
        <div className="space-y-1 text-sm">
          <p className="font-medium text-foreground">Check your email</p>
          <p className="text-muted-foreground">{sent} The link expires in one hour.</p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <Field id="email" label="Email" error={errors.email?.message}>
        <Input type="email" autoComplete="email" inputMode="email" {...fieldAria("email", errors.email?.message)} {...form.register("email")} />
      </Field>
      {formError ? (
        <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {formError}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}

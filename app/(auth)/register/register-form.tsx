"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, fieldAria } from "@/components/shared/field";
import { PasswordInput } from "@/components/shared/password-input";
import { registerSchema } from "@/lib/validation";
import { signUp } from "../actions";

export function RegisterForm() {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    startTransition(async () => {
      const result = await signUp(values, timezone);
      if (result && !result.ok) setFormError(result.error);
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <Field id="fullName" label="Full name" error={errors.fullName?.message}>
        <Input autoComplete="name" {...fieldAria("fullName", errors.fullName?.message)} {...form.register("fullName")} />
      </Field>
      <Field id="email" label="Email" error={errors.email?.message}>
        <Input type="email" autoComplete="email" inputMode="email" {...fieldAria("email", errors.email?.message)} {...form.register("email")} />
      </Field>
      <Field id="password" label="Password" hint="At least 8 characters, with a letter and a number." error={errors.password?.message}>
        <PasswordInput autoComplete="new-password" {...fieldAria("password", errors.password?.message, true)} {...form.register("password")} />
      </Field>
      <Field id="confirmPassword" label="Confirm password" error={errors.confirmPassword?.message}>
        <PasswordInput autoComplete="new-password" {...fieldAria("confirmPassword", errors.confirmPassword?.message)} {...form.register("confirmPassword")} />
      </Field>
      {formError ? (
        <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {formError}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Creating your account…" : "Create account"}
      </Button>
      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        Your journal and private prayers are visible only to you. Group members see your name, photo and what you choose to share.
      </p>
    </form>
  );
}

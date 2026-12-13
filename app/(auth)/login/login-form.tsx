"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, fieldAria } from "@/components/shared/field";
import { PasswordInput } from "@/components/shared/password-input";
import { loginSchema } from "@/lib/validation";
import { resendConfirmation, signIn } from "../actions";

export function LoginForm({ next }: { next?: string }) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const form = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    startTransition(async () => {
      const result = await signIn(values, next);
      if (result && !result.ok) {
        setFormError(result.error);
        setUnconfirmed(Boolean(result.fieldErrors?.unconfirmed));
      }
    });
  });

  const resend = () =>
    startTransition(async () => {
      const result = await resendConfirmation(form.getValues("email"));
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
    });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <Field id="email" label="Email" error={errors.email?.message}>
        <Input type="email" autoComplete="email" inputMode="email" {...fieldAria("email", errors.email?.message)} {...form.register("email")} />
      </Field>
      <Field id="password" label="Password" error={errors.password?.message}>
        <PasswordInput autoComplete="current-password" {...fieldAria("password", errors.password?.message)} {...form.register("password")} />
      </Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm font-medium text-forest underline-offset-4 hover:underline">
          Forgot password?
        </Link>
      </div>
      {formError ? (
        <div role="alert" className="space-y-2 rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <p>{formError}</p>
          {unconfirmed ? (
            <button type="button" onClick={resend} className="font-medium underline underline-offset-4" disabled={pending}>
              Resend confirmation email
            </button>
          ) : null}
        </div>
      ) : null}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

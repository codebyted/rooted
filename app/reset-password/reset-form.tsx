"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, fieldAria } from "@/components/shared/field";
import { PasswordInput } from "@/components/shared/password-input";
import { resetPasswordSchema } from "@/lib/validation";
import { updatePassword } from "@/app/(auth)/actions";

export function ResetPasswordForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(resetPasswordSchema), defaultValues: { password: "", confirmPassword: "" } });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    startTransition(async () => {
      const result = await updatePassword(values);
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      toast.success(result.message);
      router.replace("/home");
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <Field id="password" label="New password" hint="At least 8 characters, with a letter and a number." error={errors.password?.message}>
        <PasswordInput autoComplete="new-password" {...fieldAria("password", errors.password?.message, true)} {...form.register("password")} />
      </Field>
      <Field id="confirmPassword" label="Confirm new password" error={errors.confirmPassword?.message}>
        <PasswordInput autoComplete="new-password" {...fieldAria("confirmPassword", errors.confirmPassword?.message)} {...form.register("confirmPassword")} />
      </Field>
      {formError ? (
        <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {formError}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}

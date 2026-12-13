"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, fieldAria } from "@/components/shared/field";
import { profileSchema } from "@/lib/validation";
import { updateProfile } from "@/app/actions/profile";

export function ProfileForm({ initial, email }: { initial: { fullName: string; bio: string }; email: string }) {
  const [pending, startTransition] = useTransition();
  const form = useForm({ resolver: zodResolver(profileSchema), defaultValues: initial });
  const { errors, isDirty } = form.formState;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) =>
        startTransition(async () => {
          const result = await updateProfile(values);
          if (result.ok) {
            toast.success(result.message);
            form.reset(values);
          } else toast.error(result.error);
        }),
      )}
    >
      <Field id="fullName" label="Full name" error={errors.fullName?.message}>
        <Input maxLength={120} autoComplete="name" {...fieldAria("fullName", errors.fullName?.message)} {...form.register("fullName")} />
      </Field>
      <Field id="email" label="Email" hint="Used to sign in. Visible only to you and administrators.">
        <Input id="email" value={email} readOnly disabled aria-describedby="email-hint" />
      </Field>
      <Field id="bio" label="Introduction" optional hint="Shown to your group." error={errors.bio?.message}>
        <Textarea maxLength={500} {...fieldAria("bio", errors.bio?.message, true)} {...form.register("bio")} />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending || !isDirty}>{pending ? "Saving…" : "Save profile"}</Button>
      </div>
    </form>
  );
}

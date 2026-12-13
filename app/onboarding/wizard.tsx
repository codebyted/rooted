"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Lock, Sprout, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Field } from "@/components/shared/field";
import { ChoiceChips } from "@/components/shared/choice-chips";
import { TimezoneSelect } from "@/components/shared/timezone-select";
import { AvatarUploader } from "@/components/shared/avatar-uploader";
import { NOTIFICATION_CATEGORIES, SPIRITUAL_GOALS, STUDY_INTERESTS } from "@/lib/constants";
import { APP_NAME } from "@/lib/env";
import { completeOnboarding } from "@/app/actions/profile";

const STEPS = ["Welcome", "About you", "Interests", "Goals", "Daily rhythm", "Notifications", "Your group"] as const;

export function OnboardingWizard({
  userId,
  initialName,
  initialAvatar,
  initialTimezone,
}: {
  userId: string;
  initialName: string;
  initialAvatar: string | null;
  initialTimezone: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ groupName: string | null } | null>(null);

  const [fullName, setFullName] = useState(initialName);
  const [bio, setBio] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  const [readingTime, setReadingTime] = useState("07:00");
  const [prayerTime, setPrayerTime] = useState("21:00");
  const [timezone, setTimezone] = useState(initialTimezone);
  const [disabled, setDisabled] = useState<string[]>([]);

  const nameError = step === 1 && fullName.trim().length === 0 ? "Please tell us your name" : null;
  const last = step === STEPS.length - 1;

  const next = () => {
    setError(null);
    // Accounts created without a timezone default to UTC; use the browser's zone instead.
    if (timezone === "UTC" && initialTimezone === "UTC") {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected && detected !== "UTC") setTimezone(detected);
    }
    if (step === 1 && !fullName.trim()) {
      setError("Please tell us your name");
      return;
    }
    if (!last) {
      setStep((s) => s + 1);
      return;
    }
    startTransition(async () => {
      const result = await completeOnboarding({
        fullName,
        bio,
        interests,
        goals,
        readingTime,
        prayerTime,
        timezone,
        disabledCategories: disabled,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDone(result.data);
    });
  };

  if (done) {
    return (
      <section className="surface space-y-6 p-8 text-center sm:p-10" aria-live="polite">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-sage-soft text-forest">
          <Sprout className="size-6" aria-hidden="true" />
        </span>
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold">You&apos;re all set, {fullName.trim().split(/\s+/)[0]}</h1>
          <p className="text-muted-foreground">
            {done.groupName
              ? `You've joined ${done.groupName}. Say hello in the group discussion when you're ready.`
              : "An administrator will place you in a small group soon. In the meantime, everything else is ready for you."}
          </p>
        </div>
        <Button size="lg" onClick={() => router.replace("/home")}>
          Go to my home
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Step {step + 1} of {STEPS.length}
          </span>
          <span>{STEPS[step]}</span>
        </div>
        <Progress value={((step + 1) / STEPS.length) * 100} aria-label="Onboarding progress" />
      </div>

      <section className="surface space-y-6 p-6 sm:p-8">
        {step === 0 ? (
          <div className="space-y-6">
            <div className="space-y-2">
              <p className="eyebrow">Welcome</p>
              <h1 className="text-3xl font-semibold">We&apos;re glad you&apos;re here</h1>
              <p className="leading-relaxed text-muted-foreground">
                {APP_NAME} is a quiet place to grow in faith: study Scripture, build gentle daily rhythms, pray, and walk
                alongside a small group. A few questions will help us shape it around you. You can skip anything optional.
              </p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-3">
              {[
                { icon: BookOpen, text: "Daily studies & reading plans" },
                { icon: Sprout, text: "Habits without pressure" },
                { icon: Users, text: "A small group to grow with" },
              ].map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 rounded-xl bg-sage-soft/60 p-3 text-sm text-forest">
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-5">
            <StepTitle title="Tell us about yourself" text="Your group will see your name, photo and introduction." />
            <AvatarUploader userId={userId} name={fullName} initialUrl={initialAvatar} />
            <Field id="fullName" label="Full name" error={nameError ?? undefined}>
              <Input id="fullName" value={fullName} maxLength={120} autoComplete="name" onChange={(e) => setFullName(e.target.value)} aria-invalid={nameError ? true : undefined} />
            </Field>
            <Field id="bio" label="A short introduction" optional hint={`${bio.length}/500`}>
              <Textarea id="bio" value={bio} maxLength={500} placeholder="Where you're from, what brings you here…" onChange={(e) => setBio(e.target.value)} />
            </Field>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5">
            <StepTitle title="What would you like to study?" text="Pick as many as you like. We'll use these to suggest studies." />
            <ChoiceChips label="Study interests" options={STUDY_INTERESTS} value={interests} onChange={setInterests} max={20} />
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-5">
            <StepTitle title="What are you hoping for?" text="Choose the goals that matter to you right now." />
            <ChoiceChips label="Spiritual goals" options={SPIRITUAL_GOALS} value={goals} onChange={setGoals} max={12} />
          </div>
        ) : null}

        {step === 4 ? (
          <div className="space-y-5">
            <StepTitle title="Find your daily rhythm" text="We'll send gentle reminders at these times, in your timezone." />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="readingTime" label="Bible reading time" optional>
                <Input id="readingTime" type="time" value={readingTime} onChange={(e) => setReadingTime(e.target.value)} />
              </Field>
              <Field id="prayerTime" label="Prayer time" optional>
                <Input id="prayerTime" type="time" value={prayerTime} onChange={(e) => setPrayerTime(e.target.value)} />
              </Field>
            </div>
            <Field id="timezone" label="Timezone">
              <TimezoneSelect id="timezone" value={timezone} onChange={setTimezone} />
            </Field>
          </div>
        ) : null}

        {step === 5 ? (
          <div className="space-y-5">
            <StepTitle title="Notifications" text="Choose what you'd like to hear about. You can change this any time." />
            <ul className="divide-y divide-border rounded-xl border border-border">
              {NOTIFICATION_CATEGORIES.filter((c) => c.value !== "system").map((c) => {
                const on = !disabled.includes(c.value);
                return (
                  <li key={c.value} className="flex items-center justify-between gap-4 px-4 py-3">
                    <label htmlFor={`n-${c.value}`} className="min-w-0 cursor-pointer">
                      <span className="block text-sm font-medium">{c.label}</span>
                      <span className="block text-[0.8rem] text-muted-foreground">{c.description}</span>
                    </label>
                    <Switch
                      id={`n-${c.value}`}
                      checked={on}
                      onCheckedChange={(checked) =>
                        setDisabled((d) => (checked ? d.filter((x) => x !== c.value) : [...d, c.value]))
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {step === 6 ? (
          <div className="space-y-5">
            <StepTitle title="Your small group" text="Growth happens best together." />
            <div className="space-y-4 text-[0.95rem] leading-relaxed text-muted-foreground">
              <p>
                When you finish, we&apos;ll place you in a small group, keeping groups balanced in size. Each week a
                member takes a turn leading the Bible study, so everyone gets the chance to grow as a leader. You can always
                step back from a week that doesn&apos;t suit you.
              </p>
              <p className="flex gap-3 rounded-xl bg-earth-soft p-4 text-sm text-charcoal">
                <Lock className="mt-0.5 size-4 shrink-0 text-earth" aria-hidden="true" />
                Your journal and private prayers stay private. They are never visible to your group, its leaders or administrators.
              </p>
            </div>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-3 pt-2">
          <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || pending}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back
          </Button>
          <div className="flex gap-2">
            {step >= 2 && step <= 5 ? (
              <Button
                variant="outline"
                onClick={() => {
                  if (step === 4) {
                    setReadingTime("");
                    setPrayerTime("");
                  }
                  setError(null);
                  setStep((s) => s + 1);
                }}
                disabled={pending}
              >
                Skip
              </Button>
            ) : null}
            <Button onClick={next} disabled={pending}>
              {last ? (pending ? "Finishing…" : "Finish") : step === 0 ? "Let's begin" : "Continue"}
              {!last ? <ArrowRight className="size-4" aria-hidden="true" /> : null}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

function StepTitle({ title, text }: { title: string; text: string }) {
  return (
    <div className="space-y-1.5">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-muted-foreground">{text}</p>
    </div>
  );
}

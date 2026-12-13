import type { Metadata } from "next";
import Link from "next/link";
import { BellOff, CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { serverEnv } from "@/lib/env.server";
import { categoryLabel } from "@/lib/notifications/content";
import { verifyUnsubscribe } from "@/lib/notifications/tokens";
import { confirmUnsubscribe } from "./actions";

export const metadata: Metadata = { title: "Email preferences" };

function one(value: string | string[] | undefined) {
  return typeof value === "string" ? value.slice(0, 200) : "";
}

export default async function UnsubscribePage({ searchParams }: PageProps<"/unsubscribe">) {
  const params = await searchParams;
  const user = one(params.u);
  const category = one(params.c);
  const token = one(params.t);
  const label = categoryLabel(category);

  const settings = (
    <p className="text-sm text-muted-foreground">
      You can change every notification in{" "}
      <Link href="/profile?tab=notifications" className="font-medium text-forest underline-offset-4 hover:underline">
        your notification settings
      </Link>
      .
    </p>
  );

  if (params.done) {
    return (
      <Notice icon={<BellOff className="size-6" aria-hidden="true" />} title="You're unsubscribed">
        <p className="text-muted-foreground">
          We won&apos;t email you about <span className="font-medium text-foreground">{label.toLowerCase()}</span> any more. It will still
          appear inside the app.
        </p>
        {settings}
      </Notice>
    );
  }

  if (params.error || !verifyUnsubscribe(serverEnv.workerSecret, user, category, token)) {
    return (
      <Notice icon={<CircleAlert className="size-6" aria-hidden="true" />} title="This link doesn't work">
        <p className="text-muted-foreground">
          {params.error === "failed"
            ? "We couldn't update your preferences just now. Please try again in a moment."
            : "The unsubscribe link is incomplete or has been changed."}
        </p>
        {settings}
      </Notice>
    );
  }

  return (
    <Notice icon={<BellOff className="size-6" aria-hidden="true" />} title={`Stop ${label.toLowerCase()} emails?`}>
      <p className="text-muted-foreground">You&apos;ll still see these notifications inside the app.</p>
      <form action={confirmUnsubscribe} className="space-y-3">
        <input type="hidden" name="u" value={user} />
        <input type="hidden" name="c" value={category} />
        <input type="hidden" name="t" value={token} />
        <Button type="submit" size="lg" className="w-full">
          Unsubscribe
        </Button>
      </form>
      {settings}
    </Notice>
  );
}

function Notice({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-6 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-sage-soft text-forest">{icon}</span>
      <h1 className="text-3xl font-semibold">{title}</h1>
      {children}
    </div>
  );
}

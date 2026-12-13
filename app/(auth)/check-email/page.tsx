import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { ResendButton } from "./resend-button";

export const metadata: Metadata = { title: "Confirm your email" };

export default async function CheckEmailPage({ searchParams }: PageProps<"/check-email">) {
  const params = await searchParams;
  const email = typeof params.email === "string" ? params.email.slice(0, 254) : "";
  return (
    <div className="space-y-8 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-sage-soft text-forest">
        <MailCheck className="size-6" aria-hidden="true" />
      </span>
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">Confirm your email</h1>
        <p className="text-muted-foreground">
          We sent a confirmation link{email ? <> to <span className="font-medium text-foreground">{email}</span></> : null}. Open it on this
          device to finish setting up your account.
        </p>
      </div>
      {email ? <ResendButton email={email} /> : null}
      <p className="text-sm text-muted-foreground">
        Wrong address?{" "}
        <Link href="/register" className="font-medium text-forest underline-offset-4 hover:underline">
          Start again
        </Link>
      </p>
    </div>
  );
}

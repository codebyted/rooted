import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const NOTICES: Record<string, { tone: "error" | "info"; text: string }> = {
  link: { tone: "error", text: "That link is invalid or has expired. Please sign in or request a new link." },
  suspended: { tone: "error", text: "This account is suspended. Please contact your community administrator." },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const errorKey = typeof params.error === "string" ? params.error : undefined;
  const notice = errorKey ? NOTICES[errorKey] : params.deleted ? { tone: "info" as const, text: "Your account and data have been deleted. Thank you for growing with us." } : params.reset ? { tone: "info" as const, text: "Password updated. Please sign in with your new password." } : undefined;

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">Welcome back</h1>
        <p className="text-muted-foreground">Sign in to continue your journey.</p>
      </div>
      {notice ? (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={
            notice.tone === "error"
              ? "rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"
              : "rounded-xl border border-sage/40 bg-sage-soft px-4 py-3 text-sm text-forest"
          }
        >
          {notice.text}
        </p>
      ) : null}
      <LoginForm next={next} />
      <p className="text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link href="/register" className="font-medium text-forest underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}

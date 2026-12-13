import { Component, type ReactNode } from "react";
import Link from "next/link";
import { Compass, TriangleAlert, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

export function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      description="That page doesn't exist in this app."
      action={<Button asChild><Link href="/home">Go home</Link></Button>}
    />
  );
}

export function CommunityLaterPage() {
  return (
    <EmptyState
      icon={Users}
      title="Groups are coming with sync"
      description="This version of Rooted keeps everything on your phone and works without internet. Groups, shared prayer and posts need a connection between phones, which comes in a later version."
      action={<Button asChild><Link href="/home">Back to home</Link></Button>}
    />
  );
}

/** Shows a calm message instead of a blank screen if a page fails to render. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { failed: boolean; key: string }> {
  state = { failed: false, key: this.props.resetKey };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: { resetKey: string }, state: { failed: boolean; key: string }) {
    return props.resetKey !== state.key ? { failed: false, key: props.resetKey } : null;
  }

  componentDidCatch(error: unknown) {
    console.error("[offline] page failed", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <EmptyState
        icon={TriangleAlert}
        title="Something went wrong"
        description="This page couldn't be shown. Your saved data is safe on this phone."
        action={<Button onClick={() => window.location.reload()}>Try again</Button>}
      />
    );
  }
}

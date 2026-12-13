"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { clearReadNotifications, deleteNotification, markAllNotificationsRead, markNotificationRead } from "@/app/actions/progress";
import { cn } from "@/lib/utils";

export interface NotificationView {
  id: string;
  title: string;
  body: string;
  link: string | null;
  when: string;
  read: boolean;
  categoryLabel: string;
}

export function NotificationList({ items }: { items: NotificationView[] }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, startTransition] = useTransition();
  const refreshBell = () => queryClient.invalidateQueries({ queryKey: ["notifications", "unread"] });
  const unread = items.filter((i) => !i.read).length;

  const open = (n: NotificationView) =>
    startTransition(async () => {
      if (!n.read) {
        await markNotificationRead(n.id);
        refreshBell();
      }
      if (n.link && n.link.startsWith("/") && !n.link.startsWith("//")) router.push(n.link);
    });

  if (items.length === 0) {
    return <EmptyState icon={Bell} title="You're all caught up" description="Reminders, group news and encouragement will appear here." />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={pending || unread === 0}
          onClick={() =>
            startTransition(async () => {
              const result = await markAllNotificationsRead();
              if (result.ok) toast.success(result.message);
              refreshBell();
            })
          }
        >
          <CheckCheck className="size-4" aria-hidden="true" />Mark all read
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={pending || unread === items.length}
          onClick={() =>
            startTransition(async () => {
              const result = await clearReadNotifications();
              if (result.ok) toast.success(result.message);
            })
          }
        >
          <Trash2 className="size-4" aria-hidden="true" />Clear read
        </Button>
      </div>
      <ul className="surface divide-y divide-border">
        {items.map((n) => (
          <li key={n.id} className={cn("flex items-start gap-3 p-4", !n.read && "bg-sage-soft/40")}>
            <span className={cn("mt-2 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-earth")} aria-hidden="true" />
            <button type="button" onClick={() => open(n)} className="min-w-0 flex-1 text-left">
              <p className="flex flex-wrap items-center gap-x-2 text-sm">
                <span className={cn(!n.read && "font-semibold")}>{n.title}</span>
                {!n.read ? <span className="sr-only">(unread)</span> : null}
              </p>
              {n.body ? <p className="mt-0.5 text-sm text-muted-foreground">{n.body}</p> : null}
              <p className="mt-1 text-xs text-muted-foreground">{n.categoryLabel} · {n.when}</p>
            </button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Delete notification: ${n.title}`}
              onClick={() =>
                startTransition(async () => {
                  await deleteNotification(n.id);
                  refreshBell();
                })
              }
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

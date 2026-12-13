"use client";

import { useState, useTransition } from "react";
import { Megaphone, Pin, PinOff, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { createAnnouncement, deleteAnnouncement, setAnnouncementPinned } from "@/app/actions/community";

export interface AnnouncementView {
  id: string;
  title: string;
  body: string;
  isPinned: boolean;
  when: string;
  authorName: string;
}

export function Announcements({ groupId, items, canManage }: { groupId: string; items: AnnouncementView[]; canManage: boolean }) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);

  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) =>
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) toast.error(result.error ?? "Something went wrong.");
      else {
        if (result.message) toast.success(result.message);
        after?.();
      }
    });

  if (!canManage && items.length === 0) return null;

  return (
    <section aria-labelledby="announcements-heading" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 id="announcements-heading" className="text-lg font-semibold">Announcements</h2>
        {canManage ? (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm"><Plus className="size-4" aria-hidden="true" />Announce</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>New announcement</DialogTitle>
                <DialogDescription>Every member of your group will be notified.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="ann-title">Title</Label>
                  <Input id="ann-title" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ann-body">Message</Label>
                  <Textarea id="ann-body" value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="ann-pin">Pin to the top</Label>
                  <Switch id="ann-pin" checked={pinned} onCheckedChange={setPinned} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button
                  disabled={pending || !title.trim() || !body.trim()}
                  onClick={() =>
                    run(() => createAnnouncement(groupId, { title, body, isPinned: pinned }), () => {
                      setOpen(false);
                      setTitle("");
                      setBody("");
                      setPinned(false);
                    })
                  }
                >
                  Share
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        ) : null}
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No announcements yet.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((a) => (
            <li key={a.id} className="flex gap-3 rounded-2xl border border-earth/20 bg-earth-soft/60 p-4">
              <Megaphone className="mt-0.5 size-4 shrink-0 text-earth" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-medium">
                  {a.title}
                  {a.isPinned ? <Pin className="size-3.5 text-earth" aria-label="Pinned" /> : null}
                </p>
                <p className="mt-0.5 text-sm whitespace-pre-line text-foreground/85">{a.body}</p>
                <p className="mt-1 text-xs text-muted-foreground">{a.authorName} · {a.when}</p>
              </div>
              {canManage ? (
                <div className="flex flex-col gap-1">
                  <Button variant="ghost" size="icon-sm" aria-label={a.isPinned ? "Unpin" : "Pin"} onClick={() => run(() => setAnnouncementPinned(a.id, !a.isPinned))}>
                    {a.isPinned ? <PinOff className="size-4" aria-hidden="true" /> : <Pin className="size-4" aria-hidden="true" />}
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Delete announcement" onClick={() => run(() => deleteAnnouncement(a.id))}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Archive, CircleCheck, EllipsisVertical, EyeOff, Flag, HandHeart, Lock, MessageCircle, Pencil, RotateCcw, Send, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { UserAvatar } from "@/components/shared/user-avatar";
import { PrayerFormDialog } from "@/components/prayer/prayer-form-dialog";
import { ReportDialog } from "@/components/community/report-dialog";
import { addEncouragement, deleteEncouragement, deletePrayerRequest, markPrayerAnswered, setPrayerStatus, togglePraying } from "@/app/actions/prayer";
import { moderateContent } from "@/app/actions/community";
import { prayerCategoryLabel, type PrayerCategory } from "@/lib/constants";
import type { ActionResult } from "@/lib/actions";

export interface PrayerView {
  id: string;
  title: string;
  details: string;
  category: string;
  visibility: "private" | "group";
  status: "active" | "answered" | "archived";
  remind: boolean;
  isHidden: boolean;
  answerReflection: string;
  createdLabel: string;
  answeredLabel: string | null;
  author: { name: string; avatarUrl: string | null };
  isMine: boolean;
  prayingCount: number;
  iAmPraying: boolean;
  encouragements: { id: string; authorName: string; avatarUrl: string | null; message: string; mine: boolean; when: string }[];
}

export function PrayerCard({ prayer, canModerate, hasGroup }: { prayer: PrayerView; canModerate: boolean; hasGroup: boolean }) {
  const [pending, startTransition] = useTransition();
  const [praying, setPraying] = useOptimistic({ on: prayer.iAmPraying, count: prayer.prayingCount });
  const [showThread, setShowThread] = useState(false);
  const [message, setMessage] = useState("");
  const [answerOpen, setAnswerOpen] = useState(false);
  const [reflection, setReflection] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const run = (fn: () => Promise<ActionResult<unknown>>, after?: () => void) =>
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) toast.error(result.error);
      else {
        if (result.message) toast.success(result.message);
        after?.();
      }
    });

  const shared = prayer.visibility === "group";

  return (
    <article className="surface space-y-4 p-5">
      <header className="flex items-start gap-3">
        <UserAvatar name={prayer.author.name} src={prayer.author.avatarUrl} />
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            <span className="font-medium">{prayer.isMine ? "You" : prayer.author.name}</span>
            <span className="text-muted-foreground"> · {prayer.createdLabel}</span>
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Badge variant="secondary">{prayerCategoryLabel(prayer.category)}</Badge>
            <Badge variant="outline" className="gap-1">
              {shared ? <Users className="size-3" aria-hidden="true" /> : <Lock className="size-3" aria-hidden="true" />}
              {shared ? "Group" : "Private"}
            </Badge>
            {prayer.status === "answered" ? <Badge className="gap-1 bg-success text-ivory"><CircleCheck className="size-3" aria-hidden="true" />Answered</Badge> : null}
            {prayer.status === "archived" ? <Badge variant="outline">Archived</Badge> : null}
            {prayer.isHidden ? <Badge variant="destructive">Hidden by a leader</Badge> : null}
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Prayer request options">
              <EllipsisVertical className="size-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {prayer.isMine ? (
              <>
                <PrayerFormDialog
                  requestId={prayer.id}
                  hasGroup={hasGroup}
                  initial={{ title: prayer.title, details: prayer.details, category: prayer.category as PrayerCategory, visibility: prayer.visibility, remind: prayer.remind }}
                  trigger={<DropdownMenuItem onSelect={(e) => e.preventDefault()}><Pencil className="size-4" aria-hidden="true" />Edit</DropdownMenuItem>}
                />
                {prayer.status === "active" ? (
                  <DropdownMenuItem onSelect={() => setAnswerOpen(true)}><CircleCheck className="size-4" aria-hidden="true" />Mark answered</DropdownMenuItem>
                ) : null}
                {prayer.status === "active" ? (
                  <DropdownMenuItem onSelect={() => run(() => setPrayerStatus(prayer.id, "archived"))}><Archive className="size-4" aria-hidden="true" />Archive</DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onSelect={() => run(() => setPrayerStatus(prayer.id, "active"))}><RotateCcw className="size-4" aria-hidden="true" />Pray again</DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}><Trash2 className="size-4" aria-hidden="true" />Delete</DropdownMenuItem>
              </>
            ) : (
              <DropdownMenuItem onSelect={() => setReportOpen(true)}><Flag className="size-4" aria-hidden="true" />Report</DropdownMenuItem>
            )}
            {canModerate && shared ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => run(() => moderateContent("prayer_request", prayer.id, !prayer.isHidden, "Hidden by a group leader"))}>
                  <EyeOff className="size-4" aria-hidden="true" />{prayer.isHidden ? "Restore for group" : "Hide from group"}
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div className="space-y-1.5">
        <h3 className="font-heading text-lg font-semibold">{prayer.title}</h3>
        {prayer.details ? <p className="text-sm leading-relaxed whitespace-pre-line text-foreground/85">{prayer.details}</p> : null}
      </div>

      {prayer.status === "answered" ? (
        <div className="rounded-xl bg-sage-soft p-4 text-sm">
          <p className="font-medium text-forest">Answered{prayer.answeredLabel ? ` · ${prayer.answeredLabel}` : ""}</p>
          {prayer.answerReflection ? <p className="mt-1 whitespace-pre-line">{prayer.answerReflection}</p> : null}
        </div>
      ) : null}

      {shared ? (
        <footer className="space-y-3 border-t border-border pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {!prayer.isMine && prayer.status !== "archived" && !prayer.isHidden ? (
              <Button
                variant={praying.on ? "default" : "outline"}
                size="sm"
                aria-pressed={praying.on}
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    setPraying({ on: !praying.on, count: praying.count + (praying.on ? -1 : 1) });
                    const result = await togglePraying(prayer.id);
                    if (!result.ok) toast.error(result.error);
                  })
                }
              >
                <HandHeart className="size-4" aria-hidden="true" />
                {praying.on ? "Praying" : "I'll pray"}
              </Button>
            ) : null}
            <span className="text-sm text-muted-foreground">
              {praying.count > 0 ? `${praying.count} ${praying.count === 1 ? "person is" : "people are"} praying` : "Be the first to pray"}
            </span>
            <Button variant="ghost" size="sm" className="ml-auto" aria-expanded={showThread} onClick={() => setShowThread((s) => !s)}>
              <MessageCircle className="size-4" aria-hidden="true" />
              {prayer.encouragements.length || ""} {prayer.encouragements.length === 1 ? "encouragement" : "encouragements"}
            </Button>
          </div>
          {showThread ? (
            <div className="space-y-3">
              {prayer.encouragements.map((e) => (
                <div key={e.id} className="flex gap-2.5">
                  <UserAvatar name={e.authorName} src={e.avatarUrl} className="size-7" />
                  <div className="min-w-0 flex-1 rounded-xl bg-muted/60 px-3 py-2">
                    <p className="text-xs"><span className="font-medium">{e.mine ? "You" : e.authorName}</span> <span className="text-muted-foreground">· {e.when}</span></p>
                    <p className="text-sm whitespace-pre-line">{e.message}</p>
                  </div>
                  {e.mine ? (
                    <Button variant="ghost" size="icon-sm" aria-label="Remove encouragement" onClick={() => run(() => deleteEncouragement(e.id))}>
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
              ))}
              {!prayer.isHidden && prayer.status !== "archived" ? (
                <form
                  className="flex gap-2"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    run(() => addEncouragement(prayer.id, { message }), () => setMessage(""));
                  }}
                >
                  <label htmlFor={`enc-${prayer.id}`} className="sr-only">Write an encouragement</label>
                  <Textarea id={`enc-${prayer.id}`} className="min-h-11 py-2.5" rows={1} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Share a word of encouragement or a verse…" />
                  <Button type="submit" size="icon" aria-label="Send encouragement" disabled={pending || !message.trim()}>
                    <Send className="size-4" aria-hidden="true" />
                  </Button>
                </form>
              ) : null}
            </div>
          ) : null}
        </footer>
      ) : null}

      <Dialog open={answerOpen} onOpenChange={setAnswerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>How did God answer?</DialogTitle>
            <DialogDescription>Recording answered prayer builds faith, for you and{shared ? " your group" : " your future self"}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor={`answer-${prayer.id}`}>Reflection (optional)</Label>
            <Textarea id={`answer-${prayer.id}`} maxLength={4000} value={reflection} onChange={(e) => setReflection(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAnswerOpen(false)}>Cancel</Button>
            <Button disabled={pending} onClick={() => run(() => markPrayerAnswered(prayer.id, { reflection }), () => setAnswerOpen(false))}>Mark answered</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {prayer.isMine ? (
        <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this prayer request?</AlertDialogTitle>
              <AlertDialogDescription>
                It will be removed for good, along with any encouragement others left. To keep it without seeing it every day, archive it instead.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => run(() => deletePrayerRequest(prayer.id))}>Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
      {!prayer.isMine ? <ReportDialog target="prayer_request" targetId={prayer.id} open={reportOpen} onOpenChange={setReportOpen} /> : null}
    </article>
  );
}

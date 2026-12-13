"use client";

import { useState, useTransition } from "react";
import { Settings } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { updateGroupDetails } from "@/app/actions/community";
import { ISO_WEEKDAYS } from "@/lib/dates";

export function GroupDetailsDialog({
  groupId,
  initial,
}: {
  groupId: string;
  initial: { description: string; meetingDay: number | null; meetingTime: string; location: string };
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [description, setDescription] = useState(initial.description);
  const [meetingDay, setMeetingDay] = useState(String(initial.meetingDay ?? 3));
  const [meetingTime, setMeetingTime] = useState(initial.meetingTime || "19:00");
  const [location, setLocation] = useState(initial.location);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm"><Settings className="size-4" aria-hidden="true" />Group details</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Group details</DialogTitle>
          <DialogDescription>Members see this on the community page and get a reminder before each meeting.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="g-desc">Description</Label>
            <Textarea id="g-desc" value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="g-day">Meeting day</Label>
              <Select value={meetingDay} onValueChange={setMeetingDay}>
                <SelectTrigger id="g-day" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ISO_WEEKDAYS.map((d, i) => <SelectItem key={d} value={String(i + 1)}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="g-time">Time</Label>
              <Input id="g-time" type="time" value={meetingTime} onChange={(e) => setMeetingTime(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="g-loc">Location or link</Label>
            <Input id="g-loc" value={location} maxLength={200} onChange={(e) => setLocation(e.target.value)} placeholder="Room 3, or a video call link" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await updateGroupDetails(groupId, { description, meetingDay, meetingTime, location });
                if (result.ok) {
                  toast.success(result.message);
                  setOpen(false);
                } else toast.error(result.error);
              })
            }
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

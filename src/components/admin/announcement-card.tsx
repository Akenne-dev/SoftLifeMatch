"use client";

import { Loader2, Megaphone } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation } from "urql";
import { Button } from "@/components/ui/button";
import { Card, Field, Input, Textarea } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { AdminSendAnnouncementMutation } from "@/graphql/documents/trust";

/** Admins only: a notification to every active member. */
export function AnnouncementCard() {
  const [state, send] = useMutation(AdminSendAnnouncementMutation);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  return (
    <Card className="p-5">
      <p className="font-display font-bold text-ink">Send an announcement</p>
      <p className="mt-1 text-sm text-ink-muted">Every active member gets it in their notifications.</p>
      <form
        className="mt-3 space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await send({ title, body });
          if (res.error) return toast.error(errorMessage(res.error));
          toast.success(`Sent to ${res.data!.adminSendAnnouncement} members`);
          setTitle("");
          setBody("");
        }}
      >
        <Field label="Title">{(p) => <Input {...p} required minLength={3} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
        <Field label="Message">{(p) => <Textarea {...p} required minLength={3} maxLength={500} rows={3} value={body} onChange={(e) => setBody(e.target.value)} />}</Field>
        <Button type="submit" variant="accent" disabled={state.fetching}>
          {state.fetching ? <Loader2 className="animate-spin" /> : <Megaphone />} Send
        </Button>
      </form>
    </Card>
  );
}

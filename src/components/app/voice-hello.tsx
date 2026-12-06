"use client";

import { Loader2, Mic, Square, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useClient, useMutation } from "urql";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { RemoveVoiceIntroMutation, SaveVoiceIntroMutation } from "@/graphql/documents/extras";
import { uploadFile } from "@/lib/upload";

const MAX_SECONDS = 10;

/** Your 10-second "hello" on your profile. Hearing someone say hi says more than a photo. */
export function VoiceHelloCard({ url, onChanged }: { url?: string | null; onChanged: () => void }) {
  const client = useClient();
  const [, save] = useMutation(SaveVoiceIntroMutation);
  const [, remove] = useMutation(RemoveVoiceIntroMutation);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
    recorder.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : MediaRecorder.isTypeSupported("audio/mp4") ? "audio/mp4" : "";
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timer.current) clearInterval(timer.current);
        setRecording(false);
        const mime = rec.mimeType.startsWith("audio/mp4") ? "audio/mp4" : "audio/webm";
        const file = new File(chunks, `hello.${mime === "audio/mp4" ? "m4a" : "webm"}`, { type: mime });
        setBusy(true);
        try {
          const token = await uploadFile(client, file, "VOICE_INTRO");
          const res = await save({ uploadToken: token });
          if (res.error) throw new Error(errorMessage(res.error));
          toast.success("Your voice hello is saved 🎙️");
          onChanged();
        } catch (e) {
          toast.error((e as Error).message);
        } finally {
          setBusy(false);
        }
      };
      recorder.current = rec;
      rec.start();
      setSeconds(0);
      setRecording(true);
      let elapsed = 0;
      timer.current = setInterval(() => {
        elapsed += 1;
        setSeconds(elapsed);
        if (elapsed >= MAX_SECONDS && rec.state === "recording") rec.stop();
      }, 1000);
    } catch {
      toast.error("We couldn't use your microphone. Allow microphone access and try again.");
    }
  }

  return (
    <Card>
      <CardHeader title="Voice hello" description="Record a 10-second hello. People can play it on your profile." />
      <CardBody className="space-y-3">
        {url ? <audio controls src={url} className="w-full" preload="none" /> : <p className="text-sm text-ink-muted">You haven&apos;t recorded one yet.</p>}
        <div className="flex flex-wrap items-center gap-2">
          {recording ? (
            <Button variant="accent" onClick={() => recorder.current?.stop()}>
              <Square /> Stop ({MAX_SECONDS - seconds}s left)
            </Button>
          ) : (
            <Button variant="soft" onClick={start} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Mic />} {url ? "Record again" : "Record hello"}
            </Button>
          )}
          {url && !recording ? (
            <Button
              variant="ghost"
              onClick={async () => {
                const res = await remove({});
                if (res.error) toast.error(errorMessage(res.error));
                else onChanged();
              }}
            >
              <Trash2 /> Remove
            </Button>
          ) : null}
        </div>
      </CardBody>
    </Card>
  );
}

/** Someone else's voice hello. */
export function VoiceHelloPlayer({ url, name }: { url: string; name: string }) {
  return (
    <div className="rounded-2xl bg-accent-soft p-3">
      <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-ink">
        <Mic className="size-4" aria-hidden /> Hear {name} say hello
      </p>
      <audio controls src={url} className="w-full" preload="none" />
    </div>
  );
}

"use client";

import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useClient, useMutation } from "urql";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/graphql/client";
import { RemoveActivityImageMutation, SetActivityImageMutation } from "@/graphql/documents/events";
import { uploadFile } from "@/lib/upload";

/** For the host (or staff): change or remove the cover picture of an activity straight away. */
export function ActivityCoverEditor({ activityId, hasImage, onChanged }: { activityId: string; hasImage: boolean; onChanged: () => void }) {
  const client = useClient();
  const [, setImage] = useMutation(SetActivityImageMutation);
  const [, removeImage] = useMutation(RemoveActivityImageMutation);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function choose(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      const token = await uploadFile(client, file, "ACTIVITY_IMAGE");
      const res = await setImage({ activityId, uploadToken: token });
      if (res.error) throw new Error(errorMessage(res.error));
      toast.success("Cover picture saved");
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void choose(e.target.files?.[0])} />
      <Button size="sm" variant="soft" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />} {hasImage ? "Change cover picture" : "Add a cover picture"}
      </Button>
      {hasImage ? (
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={async () => {
            const res = await removeImage({ activityId });
            if (res.error) toast.error(errorMessage(res.error));
            else onChanged();
          }}
        >
          <Trash2 /> Remove
        </Button>
      ) : null}
    </div>
  );
}

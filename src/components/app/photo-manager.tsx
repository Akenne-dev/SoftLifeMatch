"use client";

import { Camera, ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useClient, useMutation } from "urql";
import { Button } from "@/components/ui/button";
import { ProfileArt } from "@/components/ui/profile-art";
import { errorMessage } from "@/graphql/client";
import { RemoveProfilePhotoMutation, ReorderProfilePhotosMutation, UploadProfilePhotoMutation } from "@/graphql/documents/engage";
import { uploadFile } from "@/lib/upload";

const MAX_PHOTOS = 6;
// A first photo adds a new kind of item to results that had none, so say what changed.
const TOUCHES = { additionalTypenames: ["Profile", "Viewer", "Photo"] };

type Photo = { id: string; url: string | null; avatarSeed: string };

/** The profile picture (the first photo) and the other photos, with upload and removal. */
export function PhotoManager({ photos, name, seed, onChanged }: { photos: Photo[]; name: string; seed: string; onChanged: () => void }) {
  const client = useClient();
  const [, upload] = useMutation(UploadProfilePhotoMutation);
  const [, remove] = useMutation(RemoveProfilePhotoMutation);
  const [, reorder] = useMutation(ReorderProfilePhotosMutation);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const asMain = useRef(true);
  const main = photos[0];

  function choose(makeMain: boolean) {
    asMain.current = makeMain;
    input.current?.click();
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    try {
      await task();
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function makeMain(id: string, ids = photos.map((p) => p.id)) {
    const res = await reorder({ photoIds: [id, ...ids.filter((x) => x !== id)] }, TOUCHES);
    if (res.error) throw new Error(errorMessage(res.error));
  }

  /** Uploads in the order chosen. With the profile picture button, the first one becomes it. */
  function onFiles(files: File[]) {
    const room = MAX_PHOTOS - photos.length;
    const chosen = files.slice(0, room);
    if (files.length > room) toast.info(`You can have up to ${MAX_PHOTOS} photos, so only the first ${room} will be added.`);
    void run(async () => {
      const added: string[] = [];
      for (const [i, file] of chosen.entries()) {
        if (chosen.length > 1) setProgress(`Uploading ${i + 1} of ${chosen.length}…`);
        // One bad file shouldn't stop the others.
        try {
          const token = await uploadFile(client, file, "PROFILE_PHOTO");
          const res = await upload({ uploadToken: token }, TOUCHES);
          if (res.error) throw new Error(errorMessage(res.error));
          added.push(res.data!.uploadProfilePhoto.id);
        } catch (e) {
          toast.error(chosen.length > 1 ? `${file.name}: ${(e as Error).message}` : (e as Error).message);
        }
      }
      setProgress(null);
      const [first] = added;
      if (!first) return;
      if (asMain.current && photos.length > 0) await makeMain(first, [...photos.map((p) => p.id), ...added]);
      toast.success(added.length > 1 ? `${added.length} photos saved` : asMain.current ? "Profile picture saved" : "Photo added");
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-5">
        <ProfileArt seed={main?.avatarSeed ?? seed} name={name} photoUrl={main?.url} width={128} className="size-32 text-3xl" rounded="rounded-full" />
        <div className="space-y-2">
          <p className="font-display font-bold text-ink">Profile picture</p>
          <p className="max-w-xs text-sm text-ink-muted">{main ? "This is the picture people see first." : "You haven't added one yet. People are far more likely to reply when they can see you."}</p>
          <Button variant="accent" onClick={() => choose(true)} disabled={busy || photos.length >= MAX_PHOTOS}>
            {busy ? <Loader2 className="animate-spin" /> : <Camera />} {main ? "Change profile picture" : "Upload profile picture"}
          </Button>
          <p role="status" className="text-xs text-ink-muted">
            {progress ?? (photos.length >= MAX_PHOTOS ? `You have ${MAX_PHOTOS} photos. Remove one to upload another.` : `${photos.length} of ${MAX_PHOTOS} photos. You can choose several at once.`)}
          </p>
        </div>
      </div>

      {main ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {photos.map((ph, i) => (
            <div key={ph.id} className="space-y-1.5">
              <ProfileArt seed={ph.avatarSeed} name={name} photoUrl={ph.url} width={160} className="aspect-[3/4] w-full text-lg" />
              <div className="flex items-center justify-between gap-1">
                {i === 0 ? (
                  <span className="text-xs font-bold text-accent-ink">Profile picture</span>
                ) : (
                  <Button size="sm" variant="ghost" className="h-8 px-2 text-xs" disabled={busy} onClick={() => void run(() => makeMain(ph.id))}>
                    <Star /> Use first
                  </Button>
                )}
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="text-danger"
                  aria-label="Remove photo"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      const res = await remove({ photoId: ph.id }, TOUCHES);
                      if (res.error) throw new Error(errorMessage(res.error));
                    })
                  }
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
          ))}
          {photos.length < MAX_PHOTOS ? (
            <button type="button" onClick={() => choose(false)} disabled={busy} className="grid aspect-[3/4] place-content-center justify-items-center gap-1 rounded-[var(--radius-card)] border-2 border-dashed border-ink/20 text-sm font-semibold text-ink-muted transition hover:border-accent hover:text-accent-ink">
              <ImagePlus className="size-6" /> Add photos
            </button>
          ) : null}
        </div>
      ) : null}

      <input
        ref={input}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        aria-label="Choose photos"
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </div>
  );
}

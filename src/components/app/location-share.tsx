"use client";

import { MapPin } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Switch } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ClearMyLocationMutation, LocationSharingQuery, SetMyLocationMutation } from "@/graphql/documents/account";

/** Asks the browser where the device is. Rejects with a short, friendly reason. */
function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("This device can't share its location."));
    navigator.geolocation.getCurrentPosition(resolve, (e) => reject(new Error(e.code === e.PERMISSION_DENIED ? "Location is blocked. Allow it for this site in your browser or phone settings, then try again." : "We couldn't find your location. Please try again.")), {
      enableHighAccuracy: false,
      timeout: 15_000,
      maximumAge: 10 * 60_000,
    });
  });
}

/** One switch: "Show people close to me". Saves only an approximate spot, about 1 km wide. */
export function LocationShare({ className }: { className?: string }) {
  const [{ data, fetching }, refetch] = useQuery({ query: LocationSharingQuery, requestPolicy: "cache-and-network" });
  const [, save] = useMutation(SetMyLocationMutation);
  const [, clear] = useMutation(ClearMyLocationMutation);
  const [busy, setBusy] = useState(false);
  const on = data?.locationSharing ?? false;

  async function change(next: boolean) {
    setBusy(true);
    try {
      if (next) {
        const { coords } = await currentPosition();
        const res = await save({ latitude: coords.latitude, longitude: coords.longitude });
        if (res.error) throw new Error(errorMessage(res.error));
        toast.success("Done. People close to you will see you sooner.");
      } else {
        const res = await clear({});
        if (res.error) throw new Error(errorMessage(res.error));
        toast.success("Location removed.");
      }
      refetch({ requestPolicy: "network-only" });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      <Switch
        checked={on}
        disabled={busy || (fetching && !data)}
        onCheckedChange={(v) => void change(v)}
        label={
          <span className="flex items-center gap-2">
            <MapPin className="size-4 text-accent-ink" /> Show people close to me
          </span>
        }
        description="Let people near you find you faster, and see the people nearest to you first. We save only an approximate spot (about 1 km wide), never your exact location, and it is never shown to anyone. You can turn it off any time."
      />
    </div>
  );
}

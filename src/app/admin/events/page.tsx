"use client";

import { Eye, EyeOff, Loader2, MapPin, Plus, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { PageHeader } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardBody, CardHeader, EmptyState, ErrorNotice, Field, Input, NativeSelect, Skeleton, Textarea } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import {
  AdminAddEventCityMutation,
  AdminCreateExternalEventMutation,
  AdminEventsPageQuery,
  AdminRunEventSyncMutation,
  AdminSetEventCityActiveMutation,
  AdminSetEventHiddenMutation,
} from "@/graphql/documents/events";
import { formatDateTime, timeAgo } from "@/lib/utils";

const EMPTY = { title: "", description: "", categoryId: "", imageUrl: "", date: "", time: "18:00", city: "", state: "", venueName: "", free: false, price: "", eventUrl: "", ticketUrl: "", organiserName: "" };

export default function AdminEventsPage() {
  // Admin pages sit outside the member app, so the role comes with the page's own query.
  const [{ data, fetching, error }, refetch] = useQuery({ query: AdminEventsPageQuery, requestPolicy: "cache-and-network" });
  const isAdmin = data?.me?.role === "ADMIN";
  const [createState, create] = useMutation(AdminCreateExternalEventMutation);
  const [, setHidden] = useMutation(AdminSetEventHiddenMutation);
  const [syncState, runSync] = useMutation(AdminRunEventSyncMutation);
  const [, addCity] = useMutation(AdminAddEventCityMutation);
  const [, setCityActive] = useMutation(AdminSetEventCityActiveMutation);
  const [form, setForm] = useState(EMPTY);
  const [cityName, setCityName] = useState("");
  const [cityState, setCityState] = useState("");
  const reload = () => refetch({ requestPolicy: "network-only" });

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={reload} />;
  if (fetching && !data) return <Skeleton className="h-96" />;
  if (!data) return null;
  const status = data.adminEventSyncStatus;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const startsAt = form.date ? new Date(`${form.date}T${form.time}`).toISOString() : "";
    const res = await create({
      input: {
        title: form.title,
        description: form.description || null,
        categoryId: form.categoryId || null,
        imageUrl: form.imageUrl || null,
        startsAt,
        city: form.city,
        state: form.state || null,
        venueName: form.venueName || null,
        isFree: form.free,
        priceNaira: !form.free && form.price ? Number(form.price) : null,
        eventUrl: form.eventUrl || null,
        ticketUrl: form.ticketUrl || null,
        organiserName: form.organiserName || null,
      },
    });
    if (res.error) return toast.error(errorMessage(res.error));
    toast.success("Event added");
    setForm(EMPTY);
    reload();
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Admin" title="Public events" description="Events from event providers, or added by hand. Members see them in Activities. Hide anything misleading." />

      <Card>
        <CardHeader title="Where events come from" description={`${status.total} listed · ${status.hidden} hidden · ${status.addedByStaff} added by staff`} />
        <CardBody className="space-y-3">
          {status.providers.length ? (
            status.providers.map((p) => (
              <div key={p.name} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/10 p-3 text-sm">
                <div>
                  <p className="font-semibold text-ink">
                    {p.label} <Badge tone={p.configured ? "mint" : "warning"}>{p.configured ? "Connected" : "Not connected"}</Badge>
                  </p>
                  <p className="text-xs text-ink-muted">
                    {p.configured ? (p.lastRunAt ? `Last sync ${/^\d/.test(timeAgo(p.lastRunAt)) ? `${timeAgo(p.lastRunAt)} ago` : timeAgo(p.lastRunAt)}: ${p.lastOk ? `${p.lastUpserted ?? 0} updated` : `failed (${p.lastError ?? "unknown error"})`}` : "Not synced yet.") : p.help}
                  </p>
                </div>
              </div>
            ))
          ) : (
            <p className="rounded-2xl bg-canvas p-3 text-sm text-ink-muted">
              No event provider is connected yet. Events are added by hand below until one is. See <code>docs/EVENTS.md</code> for how a provider is connected.
            </p>
          )}
          {isAdmin && status.providers.some((p) => p.configured) ? (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <Button variant="soft" disabled={syncState.fetching} onClick={async () => { const r = await runSync({ everyState: false }); if (r.error) toast.error(errorMessage(r.error)); else { toast.success(`${r.data?.adminRunEventSync ?? 0} events updated`); reload(); } }}>
                  {syncState.fetching ? <Loader2 className="animate-spin" /> : <RefreshCw />} Sync today&apos;s cities
                </Button>
                <Button
                  variant="accent"
                  disabled={syncState.fetching}
                  onClick={async () => {
                    if (!window.confirm("Search every state now? This uses about 46 of your 250 free monthly searches, and can take up to a few minutes.")) return;
                    const r = await runSync({ everyState: true });
                    if (r.error) toast.error(errorMessage(r.error));
                    else { toast.success(`${r.data?.adminRunEventSync ?? 0} events updated across every state`); reload(); }
                  }}
                >
                  {syncState.fetching ? <Loader2 className="animate-spin" /> : <MapPin />} Load every state now
                </Button>
              </div>
              <p className="text-xs text-ink-muted">Every day the app refreshes 5 cities in turn on Google Events (Lagos, Ibadan and Abuja each time) and one big city on Eventbrite, so every state is covered within about a week. &ldquo;Load every state now&rdquo; fills all of them at once: use it about once a month on the free plan.</p>
            </div>
          ) : null}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Add an event" description="Use the organiser's own details. Only link to the organiser's own page or ticket page." />
        <CardBody>
          <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Title" className="sm:col-span-2">{(p) => <Input {...p} required maxLength={140} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />}</Field>
            <Field label="Description" className="sm:col-span-2">{(p) => <Textarea {...p} rows={3} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}</Field>
            <Field label="Date">{(p) => <Input {...p} type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />}</Field>
            <Field label="Start time">{(p) => <Input {...p} type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />}</Field>
            <Field label="City">{(p) => <Input {...p} required list="event-cities" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />}</Field>
            <datalist id="event-cities">{data.adminEventCities.map((c) => <option key={c.slug} value={c.name} />)}</datalist>
            <Field label="State (optional)">{(p) => <Input {...p} value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />}</Field>
            <Field label="Venue">{(p) => <Input {...p} maxLength={120} value={form.venueName} onChange={(e) => setForm({ ...form, venueName: e.target.value })} />}</Field>
            <Field label="Category">
              {(p) => (
                <NativeSelect {...p} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                  <option value="">Choose…</option>
                  {data.activityCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </NativeSelect>
              )}
            </Field>
            <Field label="Organiser">{(p) => <Input {...p} maxLength={120} value={form.organiserName} onChange={(e) => setForm({ ...form, organiserName: e.target.value })} />}</Field>
            <Field label="Lowest ticket price (₦)">{(p) => <Input {...p} type="number" min={0} disabled={form.free} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />}</Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold text-ink">
              <input type="checkbox" checked={form.free} onChange={(e) => setForm({ ...form, free: e.target.checked })} /> Free entry
            </label>
            <Field label="Event page link (https://)" className="sm:col-span-2">{(p) => <Input {...p} type="url" value={form.eventUrl} onChange={(e) => setForm({ ...form, eventUrl: e.target.value })} />}</Field>
            <Field label="Ticket link (https://)" className="sm:col-span-2">{(p) => <Input {...p} type="url" value={form.ticketUrl} onChange={(e) => setForm({ ...form, ticketUrl: e.target.value })} />}</Field>
            <Field label="Flyer image link (https://)" className="sm:col-span-2">{(p) => <Input {...p} type="url" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />}</Field>
            <div className="sm:col-span-2">
              <Button type="submit" variant="accent" disabled={createState.fetching}>
                {createState.fetching ? <Loader2 className="animate-spin" /> : <Plus />} Add event
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Listings" description="Hide an event to remove it from members' view. It stays here, and the action is recorded." />
        <CardBody>
          {data.adminExternalEvents.nodes.length ? (
            <ul className="divide-y divide-ink/8">
              {data.adminExternalEvents.nodes.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{e.title}</p>
                    <p className="text-xs text-ink-muted">
                      {formatDateTime(e.startsAt)} · {e.city} · {e.sourceLabel} {e.hidden ? "· hidden" : ""} {e.status === "CANCELLED" ? "· cancelled" : ""}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={e.hidden ? "soft" : "outline"}
                    onClick={async () => {
                      const reason = e.hidden ? undefined : (window.prompt("Why is it being hidden? (optional)") ?? undefined);
                      const res = await setHidden({ id: e.id, hidden: !e.hidden, reason });
                      if (res.error) toast.error(errorMessage(res.error));
                      else reload();
                    }}
                  >
                    {e.hidden ? <Eye /> : <EyeOff />} {e.hidden ? "Show" : "Hide"}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<MapPin />} title="No events yet" body="Add the first one above." />
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Cities" description="Where members can browse events. Add more cities any time." />
        <CardBody className="space-y-3">
          <ul className="flex flex-wrap gap-2">
            {data.adminEventCities.map((c) => (
              <li key={c.slug}>
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={async () => {
                    const res = await setCityActive({ slug: c.slug, active: !c.active });
                    if (res.error) toast.error(errorMessage(res.error));
                    else reload();
                  }}
                  className={`rounded-full border px-3 py-1 text-sm font-semibold ${c.active ? "border-accent-strong bg-accent-soft text-ink" : "border-ink/15 text-ink-muted line-through"}`}
                >
                  {c.name}
                  {c.state ? `, ${c.state}` : ""}
                </button>
              </li>
            ))}
          </ul>
          {isAdmin ? (
            <div className="flex flex-wrap items-end gap-2">
              <Field label="New city">{(p) => <Input {...p} value={cityName} onChange={(e) => setCityName(e.target.value)} />}</Field>
              <Field label="State">{(p) => <Input {...p} value={cityState} onChange={(e) => setCityState(e.target.value)} />}</Field>
              <Button
                variant="soft"
                onClick={async () => {
                  const res = await addCity({ name: cityName, state: cityState || null });
                  if (res.error) toast.error(errorMessage(res.error));
                  else {
                    setCityName("");
                    setCityState("");
                    reload();
                  }
                }}
              >
                <Plus /> Add city
              </Button>
            </div>
          ) : null}
        </CardBody>
      </Card>
    </div>
  );
}

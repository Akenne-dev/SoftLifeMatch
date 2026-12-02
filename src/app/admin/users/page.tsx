"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { Badge, Card, Dialog, DialogContent, ErrorNotice, Field, Input, NativeSelect, Skeleton, Textarea } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { AdminDeleteUserMutation, AdminUsersQuery, BanUserMutation, RestoreUserMutation, SetUserRoleMutation, SuspendUserMutation } from "@/graphql/documents/trust";
import type { AccountStatus, UserRole } from "@/graphql/generated/graphql";
import { msUntil, timeAgo } from "@/lib/utils";

/** Someone seen in the last few minutes counts as online. */
function Seen({ at }: { at: string | null | undefined }) {
  if (!at) return <span className="text-ink-muted">Never</span>;
  const minutes = -msUntil(at) / 60_000;
  if (minutes <= 6)
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-success">
        <span className="size-2 rounded-full bg-success" aria-hidden /> Online now
      </span>
    );
  const label = timeAgo(at);
  return <span className="text-ink-muted">{/^\d+[mhd]$/.test(label) ? `${label} ago` : label === "just now" ? label : `Last seen ${label}`}</span>;
}

type Action = { kind: "suspend" | "ban" | "restore" | "role" | "delete"; userId: string; name: string };

export default function AdminUsersPage() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<AccountStatus | "">("");
  const [{ data, fetching, error }, refetch] = useQuery({ query: AdminUsersQuery, variables: { search: query || null, status: status || null } });
  const [, suspend] = useMutation(SuspendUserMutation);
  const [, ban] = useMutation(BanUserMutation);
  const [, restore] = useMutation(RestoreUserMutation);
  const [, setRole] = useMutation(SetUserRoleMutation);
  const [, deleteUser] = useMutation(AdminDeleteUserMutation);
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [days, setDays] = useState("7");
  const [role, setRoleValue] = useState<UserRole>("MODERATOR");
  const isAdmin = data?.me?.role === "ADMIN";

  async function submit() {
    if (!action) return;
    const res =
      action.kind === "suspend"
        ? await suspend({ userId: action.userId, days: Number(days), reason })
        : action.kind === "ban"
          ? await ban({ userId: action.userId, reason })
          : action.kind === "restore"
            ? await restore({ userId: action.userId, reason })
            : action.kind === "delete"
              ? await deleteUser({ userId: action.userId, reason }, { additionalTypenames: ["AdminUserSummary"] })
              : await setRole({ userId: action.userId, role, reason });
    if (res.error) toast.error(errorMessage(res.error));
    else {
      toast.success("Done. Recorded in the audit log.");
      setAction(null);
      setReason("");
      refetch({ requestPolicy: "network-only" });
    }
  }

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-extrabold text-ink">Users</h1>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(search);
        }}
      >
        <Input aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={isAdmin ? "Name or email" : "Name"} className="h-10 max-w-xs" />
        <NativeSelect aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as AccountStatus | "")} className="h-10 w-44">
          <option value="">Any status</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="BANNED">Banned</option>
          <option value="PENDING_DELETION">Pending deletion</option>
        </NativeSelect>
        <Button type="submit" variant="primary" size="sm" className="h-10">
          <Search /> Search
        </Button>
      </form>
      {!isAdmin ? <p className="text-sm text-ink-muted">Emails are masked for moderators. Bans and role changes are admin-only.</p> : null}
      {fetching && !data ? (
        <Skeleton className="h-96" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-ink/8 text-left text-ink-muted">
                <th className="px-4 py-3 font-semibold">Member</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Reports</th>
                <th className="px-4 py-3 font-semibold">Last active</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data?.adminUsers.nodes.map((u) => (
                <tr key={u.id} className="border-b border-ink/6 text-ink">
                  <td className="px-4 py-3">
                    <p className="font-semibold">
                      {u.displayName} {u.photoVerified ? <Badge tone="verified">verified</Badge> : null}
                    </p>
                    <p className="text-xs text-ink-muted">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={u.status === "ACTIVE" ? "mint" : u.status === "BANNED" ? "danger" : "warning"}>{u.status.toLowerCase().replace("_", " ")}</Badge>
                    {u.statusReason ? <p className="mt-1 max-w-48 truncate text-xs text-ink-muted">{u.statusReason}</p> : null}
                    {u.photoStrikes ? <p className="mt-1 text-xs font-semibold text-danger">{u.photoStrikes} of 3 photo strikes</p> : null}
                  </td>
                  <td className="px-4 py-3">{u.role.toLowerCase()}</td>
                  <td className="px-4 py-3 tabular-nums">{u.reportsAgainst}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Seen at={u.lastActiveAt} />
                  </td>
                  <td className="px-4 py-3">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {u.status === "ACTIVE" ? (
                        <Button size="sm" variant="outline" onClick={() => setAction({ kind: "suspend", userId: u.id, name: u.displayName })}>
                          Suspend
                        </Button>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => setAction({ kind: "restore", userId: u.id, name: u.displayName })}>
                          Restore
                        </Button>
                      )}
                      {isAdmin && u.status !== "BANNED" ? (
                        <Button size="sm" variant="ghost" className="text-danger" onClick={() => setAction({ kind: "ban", userId: u.id, name: u.displayName })}>
                          Ban
                        </Button>
                      ) : null}
                      {isAdmin ? (
                        <Button size="sm" variant="ghost" onClick={() => setAction({ kind: "role", userId: u.id, name: u.displayName })}>
                          Role
                        </Button>
                      ) : null}
                      {isAdmin && u.id !== data?.me?.id ? (
                        <Button size="sm" variant="ghost" className="text-danger" onClick={() => setAction({ kind: "delete", userId: u.id, name: u.displayName })}>
                          Delete
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Dialog open={Boolean(action)} onOpenChange={(o) => !o && setAction(null)}>
        <DialogContent title={action ? `${action.kind === "role" ? "Change role for" : action.kind[0]!.toUpperCase() + action.kind.slice(1)} ${action.name}` : ""} description={action?.kind === "delete" ? "This permanently deletes the account, its photos and messages. It cannot be undone. A reason is required." : "A reason is required and recorded in the audit log."}>
          <div className="space-y-3">
            {action?.kind === "suspend" ? <Field label="Days">{(p) => <Input {...p} type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} />}</Field> : null}
            {action?.kind === "role" ? (
              <Field label="Role">
                {(p) => (
                  <NativeSelect {...p} value={role} onChange={(e) => setRoleValue(e.target.value as UserRole)}>
                    <option value="USER">User</option>
                    <option value="MODERATOR">Moderator</option>
                    <option value="ADMIN">Admin</option>
                  </NativeSelect>
                )}
              </Field>
            ) : null}
            <Field label="Reason">{(p) => <Textarea {...p} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
            <Button variant={action?.kind === "restore" || action?.kind === "role" ? "primary" : "danger"} className="w-full" disabled={reason.trim().length < 3} onClick={submit}>
              Confirm
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

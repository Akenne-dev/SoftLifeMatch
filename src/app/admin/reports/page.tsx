"use client";

import { Flag, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { Badge, Card, Dialog, DialogContent, EmptyState, ErrorNotice, Field, Input, NativeSelect, Skeleton, Tabs, TabsList, TabsTrigger, Textarea } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ModerationQueueQuery, ReviewReportMutation } from "@/graphql/documents/trust";
import type { ReportDecision, ReportStatus } from "@/graphql/generated/graphql";
import { REPORT_REASONS } from "@/lib/constants";
import { timeAgo } from "@/lib/utils";

const DECISIONS: { value: ReportDecision; label: string; help: string }[] = [
  { value: "DISMISS", label: "Dismiss", help: "No violation found." },
  { value: "REMOVE_CONTENT", label: "Remove content", help: "Remove the reported content." },
  { value: "WARN", label: "Warn & remove", help: "Remove content and send the member a warning." },
  { value: "SUSPEND", label: "Suspend account", help: "Temporarily restrict the account (moderators: up to 30 days)." },
  { value: "BAN", label: "Ban account (admin)", help: "Permanently ban. Admins only." },
];

export default function ReportsPage() {
  const [status, setStatus] = useState<ReportStatus>("OPEN");
  const [{ data, fetching, error }, refetch] = useQuery({ query: ModerationQueueQuery, variables: { status } });
  const [reviewState, review] = useMutation(ReviewReportMutation);
  const [selected, setSelected] = useState<string | null>(null);
  const [decision, setDecision] = useState<ReportDecision>("DISMISS");
  const [note, setNote] = useState("");
  const [days, setDays] = useState("7");

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  const reports = data?.moderationQueue.nodes ?? [];
  const current = reports.find((r) => r.id === selected);

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-extrabold text-plum">Reports</h1>
      <Tabs value={status} onValueChange={(v) => setStatus(v as ReportStatus)}>
        <TabsList>
          <TabsTrigger value="OPEN">Open</TabsTrigger>
          <TabsTrigger value="ACTIONED">Actioned</TabsTrigger>
          <TabsTrigger value="DISMISSED">Dismissed</TabsTrigger>
        </TabsList>
      </Tabs>
      {fetching && !data ? (
        <Skeleton className="h-64" />
      ) : reports.length === 0 ? (
        <EmptyState icon={<Flag />} title="Queue is clear" body="No reports with this status." />
      ) : (
        <ul className="space-y-3">
          {reports.map((r) => (
            <Card key={r.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="danger">{REPORT_REASONS.find((x) => x.value === r.reason)?.label ?? r.reason}</Badge>
                    <Badge>{r.targetKind.toLowerCase()}</Badge>
                    {r.priorReportsAgainstTarget > 0 ? <Badge tone="warning">{r.priorReportsAgainstTarget} other reports on this account</Badge> : null}
                    <span className="text-xs text-plum-muted">{timeAgo(r.createdAt)} ago</span>
                  </div>
                  <p className="mt-2 text-sm text-plum">
                    <strong>Reported:</strong> {r.targetUser ? `${r.targetUser.displayName} (${r.targetUser.email})${r.targetUser.isDemo ? " · demo" : ""} · ${r.targetUser.status.toLowerCase()}` : "unknown account"}
                  </p>
                  <p className="text-sm text-plum-muted">
                    <strong>By:</strong> {r.reporter ? r.reporter.displayName : "deleted account"}
                  </p>
                  {r.contentPreview ? <blockquote className="mt-2 rounded-xl border-l-4 border-danger/40 bg-cream px-3 py-2 text-sm text-plum">{r.contentPreview}</blockquote> : null}
                  {r.details ? <p className="mt-2 text-sm text-plum">“{r.details}”</p> : null}
                  {r.resolutionNote ? <p className="mt-2 text-xs text-plum-muted">Resolution: {r.resolutionNote}</p> : null}
                </div>
                {r.status === "OPEN" || r.status === "IN_REVIEW" ? (
                  <Button
                    variant="accent"
                    onClick={() => {
                      setSelected(r.id);
                      setDecision("DISMISS");
                      setNote("");
                    }}
                  >
                    Review
                  </Button>
                ) : null}
              </div>
            </Card>
          ))}
        </ul>
      )}
      {data?.moderationQueue.pageInfo.hasNextPage ? <p className="text-center text-sm text-plum-muted">More reports available. Resolve these first.</p> : null}

      <Dialog open={Boolean(current)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent title="Review report" description="Every decision is recorded with your note in the audit log.">
          <div className="space-y-4">
            <Field label="Decision">
              {(p) => (
                <NativeSelect {...p} value={decision} onChange={(e) => setDecision(e.target.value as ReportDecision)}>
                  {DECISIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <p className="text-sm text-plum-muted">{DECISIONS.find((d) => d.value === decision)?.help}</p>
            {decision === "SUSPEND" ? <Field label="Suspend for (days)">{(p) => <Input {...p} type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} />}</Field> : null}
            <Field label="Note (required)">{(p) => <Textarea {...p} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What you found and why you chose this action" />}</Field>
            <Button
              variant={decision === "DISMISS" ? "primary" : "danger"}
              className="w-full"
              disabled={note.trim().length < 3 || reviewState.fetching}
              onClick={async () => {
                if (!current) return;
                const res = await review({ reportId: current.id, decision, note, suspendDays: decision === "SUSPEND" ? Number(days) : null });
                if (res.error) toast.error(errorMessage(res.error));
                else {
                  toast.success("Report resolved");
                  setSelected(null);
                  refetch({ requestPolicy: "network-only" });
                }
              }}
            >
              {reviewState.fetching ? <Loader2 className="animate-spin" /> : null} Confirm decision
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

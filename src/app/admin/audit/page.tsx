"use client";

import { ScrollText } from "lucide-react";
import { useState } from "react";
import { useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { AuditLogsQuery } from "@/graphql/documents/trust";

export default function AuditPage() {
  const [after, setAfter] = useState<string | null>(null);
  const [{ data, fetching, error }, refetch] = useQuery({ query: AuditLogsQuery, variables: { after } });
  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  const logs = data?.auditLogs.nodes ?? [];
  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-extrabold text-plum">Audit log</h1>
      <p className="text-plum-muted">Sensitive actions across the platform. IP addresses are stored only as salted hashes.</p>
      {fetching && !data ? (
        <Skeleton className="h-96" />
      ) : logs.length === 0 ? (
        <EmptyState icon={<ScrollText />} title="No entries yet" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-plum/8 text-left text-plum-muted">
                <th className="px-4 py-3 font-semibold">When</th>
                <th className="px-4 py-3 font-semibold">Actor</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Target</th>
                <th className="px-4 py-3 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-plum/6 align-top text-plum">
                  <td className="whitespace-nowrap px-4 py-2.5">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-2.5">{l.actor ? `${l.actor.displayName} (${l.actor.role.toLowerCase()})` : "system"}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{l.action}</td>
                  <td className="px-4 py-2.5 text-xs">{l.targetType ? `${l.targetType}:${l.targetId?.slice(0, 8)}` : "—"}</td>
                  <td className="max-w-xs truncate px-4 py-2.5 font-mono text-xs text-plum-muted">{l.metadata === "{}" ? "" : l.metadata}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {data?.auditLogs.pageInfo.hasNextPage ? (
        <Button variant="outline" onClick={() => setAfter(data.auditLogs.pageInfo.endCursor ?? null)}>
          Older entries
        </Button>
      ) : null}
    </div>
  );
}

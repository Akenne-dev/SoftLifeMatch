"use client";

import { useParams } from "next/navigation";
import { useQuery } from "urql";
import { ActivityForm } from "@/components/app/activity-form";
import { ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ActivityDetailQuery } from "@/graphql/documents/connect";

export default function EditActivityPage() {
  const { id } = useParams<{ id: string }>();
  const [{ data, fetching, error }] = useQuery({ query: ActivityDetailQuery, variables: { id } });
  if (error) return <ErrorNotice message={errorMessage(error)} />;
  if (fetching && !data) return <Skeleton className="h-[60vh]" />;
  const a = data?.activity;
  if (!a?.isHost) return <ErrorNotice message="Only the host can edit this activity." />;
  return <ActivityForm key={a.id} activity={{ ...a, categoryId: a.category.id }} />;
}

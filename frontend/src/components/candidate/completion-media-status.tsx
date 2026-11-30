"use client";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";

/** Recording delivery is separate from the confirmed interview submission. Read-only. */
export function CompletionMediaStatus({ sessionId }: { sessionId: string }) {
  const query = useQuery({
    queryKey: ["recordings", sessionId],
    queryFn: ({ signal }) =>
      apiRequest<{ recordings: { status: string; segmentIndex?: number }[] }>("/recordings", { query: { sessionId }, signal }),
    retry: false,
  });

  if (query.isPending) return <p role="status" className="mt-4 text-sm text-fg-muted">Interview submitted. Checking separate recording status…</p>;
  if (query.isError) {
    return (
      <p role="status" className="mt-4 text-sm text-fg-muted">
        Your interview is submitted. Recording status could not be checked.{" "}
        <button className="underline" onClick={() => void query.refetch()}>
          Retry recording status
        </button>
      </p>
    );
  }
  const rows = query.data.data.recordings.filter((r) => !["DELETED", "CANCELLED"].includes(r.status));
  if (!rows.length) {
    return <p role="status" className="mt-4 text-sm text-fg-muted">No recording is retained. Your submitted answers remain available for review.</p>;
  }
  const pending = rows.some((row) => !["UPLOADED", "INTERRUPTED_RECOVERED"].includes(row.status));
  const recoveredCount = rows.filter((row) => row.status === "INTERRUPTED_RECOVERED").length;
  const totalCount = rows.length;

  return (
    <p role="status" className="mt-4 text-sm text-fg-muted">
      {pending
        ? "Your answers are submitted. One or more recording segments are incomplete; contact the recruitment team if you need help."
        : recoveredCount > 0
          ? `${totalCount} recording segment${totalCount === 1 ? "" : "s"} saved separately (${recoveredCount} interrupted segment${recoveredCount === 1 ? "" : "s"} recovered safely). Your submitted answers remain available for review.`
          : `${totalCount} recording segment${totalCount === 1 ? "" : "s"} uploaded and confirmed separately from your submitted answers.`}
    </p>
  );
}

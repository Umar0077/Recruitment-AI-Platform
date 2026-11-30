"use client";
import { useEffect, useState } from "react";
import { AlertTriangle, ShieldAlert, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, Checkbox, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/overlays";
import { api } from "@/lib/api/endpoints";
import type { UserDeletionPreview } from "@/lib/api/types";
import { errorText } from "@/components/api/query-state";
import { useDeleteUser, useRequestUserDeletion } from "@/lib/data/queries";

export function UserDeletionDialog({
  userId,
  open,
  onOpenChange,
  onCompleted,
}: {
  userId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted?: () => void;
}) {
  const [preview, setPreview] = useState<UserDeletionPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [reason, setReason] = useState("");

  const del = useDeleteUser();
  const reqDel = useRequestUserDeletion();

  useEffect(() => {
    if (!open || !userId) return;
    let active = true;
    setLoading(true);
    setLoadError("");
    setConfirmed(false);
    setReason("");
    del.reset();
    reqDel.reset();
    api.users
      .deletionPreview(userId)
      .then((res) => {
        if (active) setPreview(res);
      })
      .catch((err) => {
        if (active) setLoadError(errorText(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, userId]);

  const busy = del.isPending || reqDel.isPending;

  const handleConfirmDelete = () => {
    if (!userId || !confirmed || busy) return;
    del.mutate(
      { userId, reason: reason.trim() || undefined },
      {
        onSuccess: (res) => {
          toast.success(
            res.strategy === "anonymize_retain_history"
              ? "Account deleted and personal identifiers anonymized while retaining interview history."
              : "Account permanently deleted.",
          );
          onOpenChange(false);
          onCompleted?.();
        },
      },
    );
  };

  const handleRequestDeletion = () => {
    if (!userId || busy) return;
    reqDel.mutate(
      { userId, reason: reason.trim() || undefined },
      {
        onSuccess: () => {
          toast.success("Deletion request sent to Super Admin for review.");
          onOpenChange(false);
          onCompleted?.();
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent
        title="Delete User Account"
        description="Review associated recruitment records and cross-system effects before continuing."
        size="md"
      >
        {loading ? (
          <div className="space-y-2 py-4">
            <div className="skeleton h-12 rounded-xl" />
            <div className="skeleton h-20 rounded-xl" />
          </div>
        ) : loadError ? (
          <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-200">
            {loadError}
          </p>
        ) : preview ? (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-subtle bg-overlay/[0.02] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-fg">{preview.user.displayName ?? preview.candidate?.fullName ?? "Unnamed user"}</p>
                  <p className="text-xs text-fg-muted">{preview.user.email ?? "No email"}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {preview.user.roles.map((r) => (
                    <Badge key={r} tone="neutral" dot={false}>
                      {r}
                    </Badge>
                  ))}
                  <Badge tone={preview.user.isFirebaseBacked ? "blue" : "neutral"} dot={false}>
                    {preview.user.isFirebaseBacked ? "Firebase Auth" : preview.user.isAdminCredential ? "Local Admin" : "Pending Invite"}
                  </Badge>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-subtle pt-3 text-xs sm:grid-cols-4">
                <div><dt className="text-fg-muted">Applications</dt><dd className="font-semibold">{preview.counts.applications}</dd></div>
                <div><dt className="text-fg-muted">Interviews</dt><dd className="font-semibold">{preview.counts.interviews} ({preview.counts.completedInterviews} done)</dd></div>
                <div><dt className="text-fg-muted">Answers</dt><dd className="font-semibold">{preview.counts.answers}</dd></div>
                <div><dt className="text-fg-muted">Recordings</dt><dd className="font-semibold">{preview.counts.recordings}</dd></div>
              </dl>
            </div>

            {preview.blockers.length > 0 && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-200">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p className="font-semibold">Account cannot be deleted:</p>
                  <ul className="mt-1 list-disc pl-4">
                    {preview.blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-amber-400/30 bg-amber-400/[0.08] p-3 text-xs text-amber-900 dark:text-amber-100">
              <p className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="size-4 shrink-0" />
                {preview.strategy === "anonymize_retain_history"
                  ? "Retention Policy: Anonymize Login & Keep Historical Records"
                  : "Disposable Account: Complete Removal"}
              </p>
              <ul className="mt-2 space-y-1 pl-5 list-disc">
                <li>
                  <strong>Permanently removed:</strong>{" "}
                  {preview.user.isFirebaseBacked ? "Firebase Authentication user, " : ""}login access, sessions, and personal contact info (email, phone, location).
                </li>
                <li>
                  <strong>Retained:</strong>{" "}
                  {preview.strategy === "anonymize_retain_history"
                    ? "Completed interviews, submitted answers, HR reviews, assessment audits, recording metadata, and audit logs (de-identified)."
                    : "Operational audit log entry confirming removal."}
                </li>
              </ul>
            </div>

            {(preview.canDirectDelete || preview.canRequestDeletion) && (
              <div>
                <label htmlFor="delete-reason" className="block text-xs font-medium text-fg-secondary">
                  Reason (stored in audit log)
                </label>
                <Textarea
                  id="delete-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={300}
                  rows={2}
                  placeholder="Optional reason for removal or request"
                  className="mt-1 min-h-[60px] text-xs"
                />
              </div>
            )}

            {preview.canDirectDelete && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/[0.05] p-3 text-xs">
                <Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(v === true)} className="mt-0.5" />
                <span>
                  I confirm permanent {preview.user.isFirebaseBacked ? "Firebase Authentication & " : ""}account removal. This action cannot be undone.
                </span>
              </label>
            )}

            {(del.isError || reqDel.isError) && (
              <p role="alert" className="text-xs text-red-700 dark:text-red-200">
                {errorText(del.error ?? reqDel.error)}
              </p>
            )}
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="secondary" disabled={busy} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {preview?.canDirectDelete ? (
            <Button variant="danger" disabled={!confirmed} loading={del.isPending} onClick={handleConfirmDelete}>
              <Trash2 className="size-4" />
              Confirm Permanent Deletion
            </Button>
          ) : preview?.canRequestDeletion ? (
            <Button variant="danger" loading={reqDel.isPending} onClick={handleRequestDeletion}>
              Request Deletion (Admin Review)
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

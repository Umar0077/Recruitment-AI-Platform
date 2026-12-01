"use client";
import Link from "@/components/navigation/link";
import { useRef, useState } from "react";
import { PasswordInput } from "@/components/ui/password-input";
import { useRouter } from "@/components/navigation/provider";
import { useAuth } from "@/lib/auth/auth-provider";
import { useAccessGate } from "@/lib/auth/use-access-gate";
import { apiRequest } from "@/lib/api/client";
import { isApiMode } from "@/lib/config/environment";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/primitives";
import { PoweredByConnectivo } from "@/components/ui/powered-by";

import { validateAdminPassword } from "@/lib/auth/admin-password";
type FieldKey = "currentPassword" | "newPassword" | "confirm";

const FIELDS: { label: string; name: FieldKey; autoComplete: string }[] = [
  { label: "Current Password", name: "currentPassword", autoComplete: "current-password" },
  { label: "New Password", name: "newPassword", autoComplete: "new-password" },
  { label: "Confirm New Password", name: "confirm", autoComplete: "new-password" },
];

export default function AdminSecurity() {
  const ready = useAccessGate("admin"), auth = useAuth(), router = useRouter(), lock = useRef(false);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");


  if (!ready) return <p role="status" className="p-10">Loading account security…</p>;


  return (
    <main className="mx-auto max-w-xl px-5 py-14">
      <GlassCard className="p-8">
        <h1 className="text-3xl font-bold">Account Security</h1>
        <p className="mt-3 text-fg-muted">
          {auth.profile?.mustChangePassword
            ? "Change your temporary password before opening the administrator workspace."
            : "Update your password or sign out all active sessions."}
        </p>
        <p className="mt-4 text-sm text-fg-muted">
          Use 8–128 characters with at least 1 uppercase letter (A–Z), 1 number (0–9), and 1 special character. A lowercase letter is also required. All sessions will be signed out after a successful change.
        </p>
        <form
          className="mt-6 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (lock.current || !isApiMode) return;
            const form = e.currentTarget;
            const data = new FormData(form);
            const currentPassword = String(data.get("currentPassword") ?? "");
            const newPassword = String(data.get("newPassword") ?? "");
            const confirm = String(data.get("confirm") ?? "");
            const policyError = validateAdminPassword(newPassword);
            if (policyError) {
              setMessage(policyError);
              return;
            }
            if (newPassword !== confirm) {
              setMessage("New passwords do not match.");
              return;
            }
            lock.current = true;
            setBusy(true);
            setMessage("");
            try {
              await apiRequest("/admin-auth/change-password", {
                admin: true,
                method: "POST",
                body: { currentPassword, newPassword },
              });
              form.reset();
              setMessage("Password changed successfully. Sign in with your new password.");
              await auth.refresh();
              router.replace("/admin/login?passwordChanged=1");
            } catch (err) {
              setMessage(err instanceof Error ? err.message : "Password change failed.");
            } finally {
              lock.current = false;
              setBusy(false);
            }
          }}
        >
          {FIELDS.map(({ label, name, autoComplete }) => {
            return (
              <div key={name} className="block text-sm">
                <label htmlFor={`security-${name}`} className="block text-sm font-medium text-fg">
                  {label}
                </label>
                <div className="relative mt-2">
                  <PasswordInput id={`security-${name}`} aria-label={label} name={name} required maxLength={128} minLength={name==="currentPassword"?1:8} autoComplete={autoComplete}/>

                </div>
              </div>
            );
          })}
          {message && (
            <p role="status" className="text-sm text-fg-secondary">
              {message}
            </p>
          )}
          <Button type="submit" loading={busy} disabled={!isApiMode}>
            Change Password
          </Button>
        </form>
        {!auth.profile?.mustChangePassword && (
          <div className="mt-5 flex items-center gap-4">
            <Button
              variant="secondary"
              disabled={!isApiMode || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await apiRequest("/admin-auth/revoke-sessions", { admin: true, method: "POST" });
                  await auth.refresh();
                  router.replace("/admin/login");
                } catch {
                  setMessage("Could not revoke sessions. Please retry.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Sign Out All Sessions
            </Button>
            <Link href="/admin" className="text-sm text-fg-secondary hover:text-fg">
              Back to workspace
            </Link>
          </div>
        )}
        {!isApiMode && <p className="mt-4 text-xs text-fg-muted">Demo mode does not change real credentials.</p>}
        <div className="mt-8">
          <PoweredByConnectivo />
        </div>
      </GlassCard>
    </main>
  );
}

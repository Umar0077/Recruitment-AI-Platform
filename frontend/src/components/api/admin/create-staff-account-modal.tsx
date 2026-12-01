"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent } from "@/components/ui/overlays";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { apiRequest } from "@/lib/api/client";
import { passwordRequirements, validateAdminPassword } from "@/lib/auth/admin-password";

export function CreateStaffAccountModal({ open, onOpenChange }: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
}) {
  const qc = useQueryClient();
  const submitting = useRef(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const close = () => {
    if (submitting.current) return;
    setPassword(""); setConfirm(""); setError(""); onOpenChange(false);
  };
  const inputClass = "w-full rounded-xl border border-subtle bg-transparent p-3";

  return <Dialog open={open} onOpenChange={value => { if (!value) close(); }}>
    <DialogContent title="Create Staff Account" description="Create an internal account for authorized recruitment team members.">
      <form className="space-y-4" onSubmit={async e => {
        e.preventDefault();
        if (submitting.current || validateAdminPassword(password) || password !== confirm) return;
        const data = Object.fromEntries(new FormData(e.currentTarget));
        submitting.current = true; setBusy(true); setError("");
        try {
          await apiRequest("/admin-auth/accounts", { method: "POST", admin: true, body: { ...data, password } });
          setPassword(""); setConfirm("");
          await qc.invalidateQueries();
          toast.success("Staff account created.");
          onOpenChange(false);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Account creation failed.");
        } finally {
          submitting.current = false; setBusy(false);
        }
      }}>
        <label className="block">Full Name<input name="fullName" required minLength={2} maxLength={120} className={inputClass} /></label>
        <label className="block">Work Email<input name="email" type="email" required maxLength={254} className={inputClass} /></label>
        <label className="block">Staff Role<select name="role" className="w-full rounded-xl border border-subtle bg-surface p-3">
          <option value="RECRUITER">Recruiter</option>
          <option value="HR_MANAGER">HR Manager</option>
          <option value="REVIEWER">Reviewer</option>
        </select></label>
        <label className="block">Password<PasswordInput aria-label="Password" value={password} onChange={e => setPassword(e.target.value)} required maxLength={128} autoComplete="new-password" /></label>
        <ul className="text-xs" aria-label="Password requirements">
          {passwordRequirements.map(rule => <li key={rule.pattern}>{new RegExp(rule.pattern, "s").test(password) ? "Met: " : "Required: "}{rule.message}</li>)}
        </ul>
        <label className="block">Confirm Password<PasswordInput aria-label="Confirm Password" value={confirm} onChange={e => setConfirm(e.target.value)} required maxLength={128} autoComplete="new-password" /></label>
        {confirm && confirm !== password && <p role="alert">Passwords must match.</p>}
        {error && <p role="alert">{error}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" disabled={busy} onClick={close}>Cancel</Button>
          <Button type="submit" disabled={busy || !!validateAdminPassword(password) || password !== confirm} loading={busy}>Create Account</Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}

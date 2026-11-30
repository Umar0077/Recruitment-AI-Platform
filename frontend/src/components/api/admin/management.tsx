"use client";
import { useUserProfile } from "@/lib/auth/user-profile";
/** API mode: full user & role management, interview setup (published question sets), and settings. */
import Link from "@/components/navigation/link";
import { useState } from "react";
import { BookOpenCheck, Eye, Lock, Pencil, ShieldCheck, Trash2, UserCog, UserPlus, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, CandidateAvatar, CardHeader, Checkbox, Field, GlassCard, Input, Label, Pill, SearchInput, SkeletonTable, Switch } from "@/components/ui/primitives";
import { ConfirmationDialog, Dialog, DialogContent, DialogFooter, Select, Tabs, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { ThemeSegmented } from "@/components/ui/theme-toggle";
import { ApiErrorPanel, errorText } from "@/components/api/query-state";
import { Pager, useDebounced } from "./common";
import { UserDeletionDialog } from "./user-deletion-dialog";
import {
  useCreateUser,
  useJobRoles,
  useQuestionSets,
  useStaffAssignees,
  useUpdateUser,
  useUpdateUserProfile,
  useUserDetail,
  useUsers,
} from "@/lib/data/queries";
import { useAuth } from "@/lib/auth/auth-provider";
import { useDemoStore } from "@/lib/demo/store";
import { TRACK_LABEL } from "@/lib/api/labels";
import type { CandidateTrack, RoleCode, StaffUser } from "@/lib/api/types";
import { formatDate, formatDateTime, timeAgo } from "@/lib/utils";

const ROLE_LABEL: Record<RoleCode, string> = {
  SUPER_ADMIN: "Super Admin",
  HR_MANAGER: "HR Manager",
  RECRUITER: "Recruiter",
  REVIEWER: "Reviewer",
  CANDIDATE: "Candidate",
};
const STAFF_ROLES: RoleCode[] = ["SUPER_ADMIN", "HR_MANAGER", "RECRUITER", "REVIEWER"];

// ───────────────────────── Team & User Management ─────────────────────────

export function ApiTeam() {
  const { profile } = useAuth();
  const canManage = !!profile?.permissions.includes("users:manage");

  const [view, setView] = useState<"all" | "staff" | "candidates">("all");
  const [search, setSearch] = useState("");
  const term = useDebounced(search.trim());
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(12);

  const roleParam: RoleCode | undefined = view === "candidates" ? "CANDIDATE" : undefined;
  const users = useUsers(
    {
      page,
      limit,
      search: term || undefined,
      role: roleParam,
      status: statusFilter === "all" ? undefined : (statusFilter as StaffUser["status"]),
    },
    canManage,
  );
  const rolesQuery = useJobRoles();
  const assigneesQuery = useStaffAssignees(canManage);
  const update = useUpdateUser();
  const create = useCreateUser();
  const updateProfile = useUpdateUserProfile();

  const [createOpen, setCreateOpen] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const viewingDetail = useUserDetail(viewingId ?? undefined);
  const [editingProfile, setEditingProfile] = useState<StaffUser | null>(null);
  const [editingRoles, setEditingRoles] = useState<StaffUser | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<RoleCode[]>([]);
  const [toggling, setToggling] = useState<StaffUser | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Create user form state
  const [cName, setCName] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cRole, setCRole] = useState<RoleCode>("CANDIDATE");
  const [cPassword, setCPassword] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cLocation, setCLocation] = useState("");
  const [cTrack, setCTrack] = useState<CandidateTrack>("CSR_FRESHER");
  const [cJobRoleId, setCJobRoleId] = useState("");
  const [cAssigneeId, setCAssigneeId] = useState("unassigned");
  const [cFirebase, setCFirebase] = useState(true);
  const [cCreateApp, setCCreateApp] = useState(true);

  // Edit profile form state
  const [eName, setEName] = useState("");
  const [eEmail, setEEmail] = useState("");
  const [ePhone, setEPhone] = useState("");
  const [eLocation, setELocation] = useState("");

  if (!canManage) {
    return (
      <div>
        <PageHeader title="Users & HR Team" description="Users, roles, and access." />
        <GlassCard>
          <EmptyState
            icon={<Lock />}
            title="Super Admin access required"
            description="Only Super Admins can view and manage all organization user accounts and roles. Recruiters can create and manage assigned candidates from the Candidates view."
          />
        </GlassCard>
      </div>
    );
  }

  const all = users.data?.items ?? [];
  const rows = view === "staff" ? all.filter((u) => u.roles.some((r) => r !== "CANDIDATE")) : all;

  const matchingRoles = (rolesQuery.data ?? []).filter((r) => r.track === cTrack);
  const activeJobRoleId = matchingRoles.some((r) => r.id === cJobRoleId) ? cJobRoleId : (matchingRoles[0]?.id ?? "");

  const resetCreateForm = () => {
    setCName("");
    setCEmail("");
    setCRole("CANDIDATE");
    setCPassword("");
    setCPhone("");
    setCLocation("");
    setCTrack("CSR_FRESHER");
    setCJobRoleId("");
    setCAssigneeId("unassigned");
    setCFirebase(true);
    setCCreateApp(true);
    create.reset();
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (create.isPending) return;
    create.mutate(
      {
        displayName: cName.trim(),
        email: cEmail.trim(),
        role: cRole,
        ...(cPassword ? { password: cPassword } : {}),
        ...(cRole === "CANDIDATE"
          ? {
              category: cTrack,
              ...(cPhone.trim() ? { phone: cPhone.trim() } : {}),
              ...(cLocation.trim() ? { location: cLocation.trim() } : {}),
              createFirebaseUser: cFirebase,
              createApplication: cCreateApp,
              ...(cCreateApp && activeJobRoleId ? { jobRoleId: activeJobRoleId } : {}),
              ...(cCreateApp && cAssigneeId !== "unassigned" ? { assignedRecruiterId: cAssigneeId } : {}),
            }
          : {}),
      },
      {
        onSuccess: (created) => {
          toast.success("User created in PostgreSQL.", {
            description: `${created.displayName ?? created.email} (${created.isFirebaseBacked ? "Firebase + PostgreSQL" : created.isAdminCredential ? "Local Staff Account" : "Invited"})`,
          });
          setCreateOpen(false);
          resetCreateForm();
        },
        onError: (err) => toast.error("User creation failed.", { description: errorText(err) }),
      },
    );
  };

  const saveRoles = () =>
    editingRoles &&
    update.mutate(
      { userId: editingRoles.id, roles: selectedRoles.length ? selectedRoles : ["CANDIDATE"] },
      {
        onSuccess: () => {
          toast.success("Roles updated.", { description: `${editingRoles.displayName ?? editingRoles.email}: ${selectedRoles.map((r) => ROLE_LABEL[r]).join(", ")}` });
          setEditingRoles(null);
        },
      },
    );

  const openEditProfile = (u: StaffUser) => {
    setEditingProfile(u);
    setEName(u.displayName ?? u.candidate?.fullName ?? "");
    setEEmail(u.email ?? "");
    setEPhone(u.candidate?.phone ?? "");
    setELocation(u.candidate?.location ?? "");
    updateProfile.reset();
  };

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProfile || updateProfile.isPending) return;
    updateProfile.mutate(
      {
        userId: editingProfile.id,
        body: {
          displayName: eName.trim(),
          email: eEmail.trim(),
          ...(editingProfile.candidate ? { phone: ePhone.trim(), location: eLocation.trim() } : {}),
        },
      },
      {
        onSuccess: () => {
          toast.success("User profile saved.");
          setEditingProfile(null);
        },
        onError: (err) => toast.error("Failed to save profile.", { description: errorText(err) }),
      },
    );
  };

  return (
    <div>
      <PageHeader
        title="Users & HR Team"
        description="Create candidate or staff accounts, synchronize Firebase Authentication, manage roles, deactivate access, or execute policy-safe deletion."
        actions={
          <Button
            onClick={() => {
              resetCreateForm();
              setCreateOpen(true);
            }}
          >
            <UserPlus />
            Create User
          </Button>
        }
      />

      <GlassCard className="overflow-hidden">
        <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <Tabs value={view} onValueChange={(v) => { setView(v as "all" | "staff" | "candidates"); setPage(1); }}>
            <TabsList className="border-b-0">
              <TabsTrigger value="all">All users</TabsTrigger>
              <TabsTrigger value="candidates">Candidates</TabsTrigger>
              <TabsTrigger value="staff">Staff</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex flex-col gap-2 sm:flex-row">
            <SearchInput
              className="sm:w-64"
              placeholder="Search name or email…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              aria-label="Search users"
            />
            <Select
              label="Status"
              className="sm:w-36"
              value={statusFilter}
              onValueChange={(v) => { setStatusFilter(v); setPage(1); }}
              options={[
                { value: "all", label: "All statuses" },
                { value: "ACTIVE", label: "Active" },
                { value: "INVITED", label: "Invited" },
                { value: "DISABLED", label: "Disabled" },
              ]}
            />
          </div>
        </div>
        <div className="border-t border-subtle" />

        {users.isError ? (
          <ApiErrorPanel error={users.error} onRetry={() => void users.refetch()} />
        ) : users.isPending ? (
          <SkeletonTable rows={6} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<UsersRound />} title="No matching accounts" description="Create a user or adjust your search and filters." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="data-table w-full">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Auth</th>
                    <th>Roles</th>
                    <th>Status</th>
                    <th>Candidate / Activity</th>
                    <th>Last sign-in</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((u) => {
                    const isSelf = u.id === profile?.id;
                    const isSuperAdmin = u.roles.includes("SUPER_ADMIN");
                    const appCount = u.candidate?.applications?.length ?? 0;
                    return (
                      <tr key={u.id}>
                        <td>
                          <span className="flex items-center gap-3">
                            <CandidateAvatar name={u.displayName ?? u.email ?? "User"} size="sm" />
                            <span className="min-w-0">
                              <span className="block max-w-[220px] truncate font-medium">
                                {u.displayName ?? "—"}
                                {isSelf && <span className="ml-1.5 text-xs text-fg-muted">(you)</span>}
                              </span>
                              <span className="block max-w-[220px] truncate text-xs text-fg-muted">{u.email ?? "—"}</span>
                            </span>
                          </span>
                        </td>
                        <td>
                          <Badge tone={u.isFirebaseBacked ? "blue" : "neutral"} dot={false}>
                            {u.isFirebaseBacked ? "Firebase" : u.isAdminCredential ? "Admin Password" : "Invited"}
                          </Badge>
                        </td>
                        <td>
                          <span className="flex flex-wrap gap-1">
                            {u.roles.map((r) => (
                              <Pill key={r}>{ROLE_LABEL[r]}</Pill>
                            ))}
                          </span>
                        </td>
                        <td>
                          <Badge tone={u.status === "ACTIVE" ? "success" : u.status === "DISABLED" ? "danger" : "warning"}>
                            {u.status === "ACTIVE" ? "Active" : u.status === "DISABLED" ? "Disabled" : "Invited"}
                          </Badge>
                        </td>
                        <td className="text-xs text-fg-secondary">
                          {u.candidate ? `${appCount} app${appCount === 1 ? "" : "s"} · ${TRACK_LABEL[u.candidate.category ?? "CSR_FRESHER"]}` : "Staff account"}
                        </td>
                        <td className="whitespace-nowrap text-fg-muted">{u.lastLoginAt ? timeAgo(u.lastLoginAt) : "Never"}</td>
                        <td>
                          <div className="flex flex-wrap justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={() => setViewingId(u.id)} aria-label={`View ${u.displayName ?? u.email}`}>
                              <Eye className="size-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => openEditProfile(u)} aria-label={`Edit ${u.displayName ?? u.email}`}>
                              <Pencil className="size-3.5" />
                            </Button>
                            {!u.isAdminCredential && (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={u.roles.includes("CANDIDATE") && !!u.candidate}
                                title={u.candidate ? "Linked candidate records cannot hold staff roles" : "Edit roles"}
                                onClick={() => {
                                  setEditingRoles(u);
                                  setSelectedRoles(u.roles.filter((r) => r !== "CANDIDATE"));
                                  update.reset();
                                }}
                              >
                                <UserCog className="size-3.5" />
                                Roles
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={isSelf || isSuperAdmin}
                              onClick={() => setToggling(u)}
                            >
                              {u.status === "DISABLED" ? "Activate" : "Deactivate"}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={isSelf || isSuperAdmin}
                              onClick={() => setDeletingId(u.id)}
                              aria-label={`Delete ${u.displayName ?? u.email}`}
                            >
                              <Trash2 className="size-3.5 text-red-500" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager meta={users.data?.meta} page={page} setPage={setPage} limit={limit} setLimit={setLimit} fetching={users.isFetching} />
          </>
        )}
      </GlassCard>

      {/* Create User Modal */}
      <Dialog open={createOpen} onOpenChange={(o) => !create.isPending && setCreateOpen(o)}>
        <DialogContent
          title="Create User Account"
          description="Persist a new Candidate (with optional Firebase Authentication & initial application) or local HR staff account."
          size="md"
        >
          <form id="create-user-form" onSubmit={handleCreateUser} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="cu-name">Full name</Label>
                <Input id="cu-name" required minLength={2} maxLength={120} value={cName} onChange={(e) => setCName(e.target.value)} placeholder="e.g., Ayesha Khan" />
              </div>
              <div>
                <Label htmlFor="cu-email">Email</Label>
                <Input id="cu-email" type="email" required maxLength={200} value={cEmail} onChange={(e) => setCEmail(e.target.value)} placeholder="candidate@example.com" />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Account Role"
                value={cRole}
                onValueChange={(v) => setCRole(v as RoleCode)}
                options={[
                  { value: "CANDIDATE", label: "Candidate (Firebase / Portal)" },
                  { value: "RECRUITER", label: "Recruiter (Local Staff Auth)" },
                  { value: "HR_MANAGER", label: "HR Manager (Local Staff Auth)" },
                  { value: "REVIEWER", label: "Reviewer (Local Staff Auth)" },
                ]}
              />
              <div>
                <Label htmlFor="cu-pass">{cRole === "CANDIDATE" ? "Portal password (optional, 8+ chars)" : "Temporary password (required, 14+ chars)"}</Label>
                <Input
                  id="cu-pass"
                  type="password"
                  required={cRole !== "CANDIDATE"}
                  minLength={cRole === "CANDIDATE" ? 8 : 14}
                  maxLength={128}
                  value={cPassword}
                  onChange={(e) => setCPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder={cRole === "CANDIDATE" ? "Leave empty for Google/link sign-in" : "Upper, lower, digit, symbol (14+ chars)"}
                />
              </div>
            </div>

            {cRole === "CANDIDATE" && (
              <div className="space-y-3 rounded-xl border border-subtle bg-overlay/[0.02] p-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="cu-phone">Phone (optional)</Label>
                    <Input id="cu-phone" maxLength={30} value={cPhone} onChange={(e) => setCPhone(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="cu-loc">Location (optional)</Label>
                    <Input id="cu-loc" maxLength={120} value={cLocation} onChange={(e) => setCLocation(e.target.value)} />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-sm">
                  <Checkbox checked={cFirebase} onCheckedChange={(v) => setCFirebase(v === true)} />
                  Provision Firebase Authentication identity immediately
                </label>

                <label className="flex items-center gap-2.5 text-sm">
                  <Checkbox checked={cCreateApp} onCheckedChange={(v) => setCCreateApp(v === true)} />
                  Create initial Job Application record in Pipeline
                </label>

                {cCreateApp && (
                  <div className="grid gap-3 pt-1 sm:grid-cols-3">
                    <Select
                      label="Candidate Track"
                      value={cTrack}
                      onValueChange={(v) => { setCTrack(v as CandidateTrack); setCJobRoleId(""); }}
                      options={[
                        { value: "CSR_FRESHER", label: "CSR Fresher" },
                        { value: "EXPERIENCED_FE_CLOSER", label: "Experienced FE Closer" },
                      ]}
                    />
                    <Select
                      label="Job Role"
                      value={activeJobRoleId}
                      onValueChange={setCJobRoleId}
                      options={matchingRoles.map((r) => ({ value: r.id, label: r.title }))}
                    />
                    <Select
                      label="Assign Recruiter"
                      value={cAssigneeId}
                      onValueChange={setCAssigneeId}
                      options={[
                        { value: "unassigned", label: "Unassigned" },
                        ...(assigneesQuery.data ?? []).map((s) => ({
                          value: s.id,
                          label: s.displayName ?? s.email ?? s.id.slice(0, 8),
                        })),
                      ]}
                    />
                  </div>
                )}
              </div>
            )}

            {create.isError && (
              <p role="alert" className="text-sm text-red-700 dark:text-red-200">
                {errorText(create.error)}
              </p>
            )}
          </form>
          <DialogFooter>
            <Button variant="secondary" disabled={create.isPending} onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-user-form" loading={create.isPending}>
              Create &amp; Persist User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View User Detail Modal */}
      <Dialog open={!!viewingId} onOpenChange={(o) => !o && setViewingId(null)}>
        <DialogContent title="User Profile & Recruitment Associations" description="Live data loaded from PostgreSQL." size="md">
          {viewingDetail.isPending ? (
            <SkeletonTable rows={3} />
          ) : viewingDetail.isError ? (
            <ApiErrorPanel error={viewingDetail.error} onRetry={() => void viewingDetail.refetch()} />
          ) : viewingDetail.data ? (
            <div className="space-y-4 text-sm">
              <dl className="grid gap-3 rounded-xl border border-subtle p-4 sm:grid-cols-2">
                <Field label="Name" value={viewingDetail.data.displayName ?? "—"} />
                <Field label="Email" value={viewingDetail.data.email ?? "—"} />
                <Field label="Roles" value={viewingDetail.data.roles.map((r) => ROLE_LABEL[r]).join(", ")} />
                <Field label="Status" value={viewingDetail.data.status} />
                <Field label="Authentication" value={viewingDetail.data.isFirebaseBacked ? "Firebase Authentication" : viewingDetail.data.isAdminCredential ? "Local Admin Credential" : "Pending Invite"} />
                <Field label="Last Sign-In" value={viewingDetail.data.lastLoginAt ? formatDateTime(viewingDetail.data.lastLoginAt) : "Never"} />
              </dl>

              {viewingDetail.data.candidate && (
                <div className="space-y-2 rounded-xl border border-subtle p-4">
                  <p className="font-semibold">Candidate Applications ({(viewingDetail.data.applications as unknown[])?.length ?? 0})</p>
                  {((viewingDetail.data.applications ?? []) as { id: string; status: string; jobRole: { title: string }; assignedRecruiter?: { displayName: string | null } | null; interviews: { id: string; status: string; _count: { answers: number; recordings: number } }[] }[]).map((app) => (
                    <div key={app.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-subtle bg-overlay/[0.02] p-3 text-xs">
                      <div>
                        <p className="font-medium text-fg">{app.jobRole.title} · {app.status.replaceAll("_", " ")}</p>
                        <p className="text-fg-muted">
                          Recruiter: {app.assignedRecruiter?.displayName ?? "Unassigned"} · Interviews: {app.interviews.length}
                          {app.interviews[0] ? ` (${app.interviews[0].status}, ${app.interviews[0]._count.answers} answers, ${app.interviews[0]._count.recordings} recordings)` : ""}
                        </p>
                      </div>
                      <Button size="sm" variant="secondary" asChild>
                        <Link href={`/admin/candidates/${app.id}`} onClick={() => setViewingId(null)}>
                          Open Application
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}
          <DialogFooter>
            <Button onClick={() => setViewingId(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Profile Modal */}
      <Dialog open={!!editingProfile} onOpenChange={(o) => !updateProfile.isPending && !o && setEditingProfile(null)}>
        <DialogContent title="Edit User Profile" description="Updates PostgreSQL user and linked candidate profile details." size="sm">
          <form id="edit-user-profile-form" onSubmit={saveProfile} className="space-y-3">
            <div>
              <Label htmlFor="eu-name">Display name</Label>
              <Input id="eu-name" required minLength={2} maxLength={120} value={eName} onChange={(e) => setEName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="eu-email">Email</Label>
              <Input id="eu-email" type="email" required maxLength={200} value={eEmail} onChange={(e) => setEEmail(e.target.value)} />
            </div>
            {editingProfile?.candidate && (
              <>
                <div>
                  <Label htmlFor="eu-phone">Phone</Label>
                  <Input id="eu-phone" maxLength={30} value={ePhone} onChange={(e) => setEPhone(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="eu-loc">Location</Label>
                  <Input id="eu-loc" maxLength={120} value={eLocation} onChange={(e) => setELocation(e.target.value)} />
                </div>
              </>
            )}
            {updateProfile.isError && <p role="alert" className="text-sm text-red-700 dark:text-red-200">{errorText(updateProfile.error)}</p>}
          </form>
          <DialogFooter>
            <Button variant="secondary" disabled={updateProfile.isPending} onClick={() => setEditingProfile(null)}>Cancel</Button>
            <Button type="submit" form="edit-user-profile-form" loading={updateProfile.isPending}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Roles Modal */}
      <Dialog open={!!editingRoles} onOpenChange={(o) => !update.isPending && !o && setEditingRoles(null)}>
        <DialogContent title="Staff roles" description={editingRoles ? `${editingRoles.displayName ?? editingRoles.email ?? ""} — choose the roles this person should have.` : ""} size="sm">
          <ul className="space-y-2">
            {STAFF_ROLES.map((r) => (
              <li key={r}>
                <label className="flex items-center gap-3 rounded-lg border border-subtle p-3 text-sm">
                  <Checkbox checked={selectedRoles.includes(r)} onCheckedChange={(c) => setSelectedRoles((cur) => (c ? [...cur, r] : cur.filter((x) => x !== r)))} />
                  {ROLE_LABEL[r]}
                </label>
              </li>
            ))}
          </ul>
          {selectedRoles.length === 0 && <p className="mt-3 text-xs text-fg-muted">With no staff role, the account becomes a candidate account with no workspace access.</p>}
          {update.isError && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-200">{errorText(update.error)}</p>}
          <DialogFooter>
            <Button variant="secondary" disabled={update.isPending} onClick={() => setEditingRoles(null)}>Cancel</Button>
            <Button loading={update.isPending} onClick={saveRoles}>Save Roles</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Deactivate / Activate Confirmation */}
      <ConfirmationDialog
        open={!!toggling}
        onOpenChange={(o) => !o && setToggling(null)}
        tone={toggling?.status === "DISABLED" ? "default" : "danger"}
        title={toggling?.status === "DISABLED" ? "Activate account?" : "Deactivate account?"}
        description={
          toggling?.status === "DISABLED"
            ? "The person will be able to sign in again with their existing roles."
            : "The account will be disabled in PostgreSQL and Firebase Authentication (if Firebase-backed). Historical records stay intact."
        }
        confirmLabel={toggling?.status === "DISABLED" ? "Activate" : "Deactivate"}
        onConfirm={() =>
          toggling &&
          update.mutate(
            { userId: toggling.id, status: toggling.status === "DISABLED" ? "ACTIVE" : "DISABLED" },
            {
              onSuccess: () => toast.success("Account status updated."),
              onError: (e) => toast.error("Couldn't update the account.", { description: errorText(e) }),
            },
          )
        }
      />

      {/* Explicit Policy-Safe User Deletion Dialog */}
      <UserDeletionDialog userId={deletingId} open={!!deletingId} onOpenChange={(o) => !o && setDeletingId(null)} />
    </div>
  );
}

// ───────────────────────── Interview setup ─────────────────────────

export function ApiInterviewSetup() {
  const sets = useQuestionSets();
  const [code, setCode] = useState<string | null>(null);
  if (sets.isPending) return <div><PageHeader title="Jobs & Interview Setup" /><GlassCard><SkeletonTable rows={5} /></GlassCard></div>;
  if (sets.isError) return <div><PageHeader title="Jobs & Interview Setup" /><ApiErrorPanel error={sets.error} onRetry={() => void sets.refetch()} /></div>;
  const list = sets.data;
  const current = list.find((s) => s.code === code) ?? list[0];
  return (
    <div>
      <PageHeader title="Jobs & Interview Setup" description="Official HR question sets. Interviews always use the active published version; published versions never change." />
      {!current ? <GlassCard><EmptyState icon={<BookOpenCheck />} title="No question sets" description="Run the database seed to load the official HR question sets." /></GlassCard> : (
        <>
          <Tabs value={current.code} onValueChange={setCode}>
            <TabsList>{list.map((s) => <TabsTrigger key={s.code} value={s.code}>{s.title}</TabsTrigger>)}</TabsList>
          </Tabs>
          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <GlassCard className="p-6">
              <CardHeader title={current.activeVersion ? `Active version ${current.activeVersion.versionCode}` : "No published version"} description={current.activeVersion?.source ?? undefined} action={<Pill>{TRACK_LABEL[current.track]}</Pill>} />
              {current.activeVersion ? (
                <ol className="mt-5 space-y-3">
                  {current.activeVersion.questions.map((q) => (
                    <li key={q.id} className="rounded-xl border border-subtle bg-overlay/[0.02] p-4">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-display font-semibold text-brand-cyan">Question {q.position} — {q.category}</span>
                        <span className="font-mono text-fg-disabled">{q.code}</span>
                        <span className="ml-auto text-fg-muted">{q.responseSeconds}s to answer</span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-fg">{q.text}</p>
                    </li>
                  ))}
                </ol>
              ) : <p className="mt-4 text-sm text-fg-muted">Publish a version before issuing interviews for this role.</p>}
            </GlassCard>
            <GlassCard className="p-5">
              <CardHeader title="Versions" />
              <ul className="mt-4 space-y-2">
                {current.versions.map((v) => (
                  <li key={v.versionCode} className="flex items-center justify-between gap-2 rounded-lg border border-subtle p-3 text-sm">
                    <span className="font-mono text-xs">{v.versionCode}</span>
                    <span className="flex items-center gap-2">
                      <Badge tone={v.status === "PUBLISHED" ? "success" : v.status === "DRAFT" ? "warning" : "neutral"}>{v.status === "PUBLISHED" ? "Published" : v.status === "DRAFT" ? "Draft" : "Retired"}</Badge>
                      <span className="text-xs text-fg-muted">{v.publishedAt ? formatDate(v.publishedAt) : ""}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs leading-relaxed text-fg-muted">New versions are created as drafts and published by an HR Manager through the API (<span className="font-mono">/question-sets</span>); a draft editor in this screen is not built yet. Issued interviews keep the version they started with.</p>
            </GlassCard>
          </div>
        </>
      )}
    </div>
  );
}

// ───────────────────────── Settings ─────────────────────────

/** Only real, local preferences. Organisation settings have no server endpoint yet, so they are not offered. */
export function ApiSettings() {
  const { profile } = useAuth();
  const account = useUserProfile("admin");
  const settings = useDemoStore((s) => s.settings);
  const updateSettings = useDemoStore((s) => s.updateSettings);
  return (
    <div>
      <PageHeader title="Settings" description="Your account and display preferences." />
      <div className="grid gap-6 xl:grid-cols-2">
        <GlassCard className="p-6">
          <CardHeader title="Profile" icon={<ShieldCheck />} />
          <dl className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field label="Name" value={account.fullName || "—"} />
            <Field label="Email" value={profile?.email ?? "—"} />
            <Field label="Roles" value={profile?.roles.map((r) => ROLE_LABEL[r]).join(", ") ?? "—"} />
            <Field label="Sign-in" value="Administrator password" />
          </dl>
          <p className="mt-4 text-xs text-fg-muted">Roles are assigned by a Super Admin. Your verified account details are shown above.</p>
        </GlassCard>
        <GlassCard className="p-6">
          <CardHeader title="Display" description="Saved in this browser only." />
          <div className="mt-5 space-y-5">
            <div><p className="mb-2 text-sm font-medium">Theme</p><ThemeSegmented /></div>
            <label className="flex items-center justify-between gap-4 text-sm"><span>Reduce motion</span><Switch checked={settings.reduceMotion} onCheckedChange={(v) => updateSettings({ reduceMotion: v })} /></label>
            <label className="flex items-center justify-between gap-4 text-sm"><span>Compact tables</span><Switch checked={settings.compactTables} onCheckedChange={(v) => updateSettings({ compactTables: v })} /></label>
          </div>
        </GlassCard>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {[
          { title: "Account Security", description: "Change your password or sign out other sessions.", href: "/admin/settings/security" },
          { title: "Interview Configuration", description: "Review published questions and role settings.", href: "/admin/interview-setup", permission: "question_sets:read" },
          { title: "Assessment Configuration", description: "Manage reference rubrics and approval before analysis.", href: "/admin/assessments/rubrics", permission: "question_sets:manage" },
          { title: "System Administration", description: "Manage staff accounts and their access.", href: "/admin/settings/accounts", permission: "users:manage" },
        ]
          .filter((item) => !item.permission || profile?.permissions.includes(item.permission))
          .map((item) => (
            <GlassCard key={item.href} className="p-5">
              <h2 className="font-semibold">{item.title}</h2>
              <p className="mt-2 text-sm text-fg-muted">{item.description}</p>
              <Button className="mt-4" variant="secondary" asChild>
                <Link href={item.href}>Open {item.title}</Link>
              </Button>
            </GlassCard>
          ))}
      </div>
    </div>
  );
}

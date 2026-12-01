"use client";
import { PasswordInput } from "@/components/ui/password-input";
import { UserDeletionDialog } from "./user-deletion-dialog";
import { DeletionOperations } from "./deletion-operations";
/** API mode: candidate/application list with creation modal, server-side search, recruiter filter, sorting and pagination. */
import Link from "@/components/navigation/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/components/navigation/provider";
import { ArrowDown, ArrowUp, Eye, Film, FilterX, RefreshCw, SlidersHorizontal, UserPlus, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, CandidateAvatar, Checkbox, GlassCard, Input, Label, SearchInput, SkeletonTable } from "@/components/ui/primitives";
import { Dialog, DialogContent, DialogFooter, Drawer, Select } from "@/components/ui/overlays";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { ApiErrorPanel, errorText } from "@/components/api/query-state";
import { ApiInterviewBadge, ApiRecruitmentBadge, Pager, useDebounced } from "./common";
import { useApplications, useCreateCandidate, useJobRoles, useStaffAssignees } from "@/lib/data/queries";
import { useAuth } from "@/lib/auth/auth-provider";
import { INTERVIEW_STATUS, TRACK_LABEL, fromUiStatus } from "@/lib/api/labels";
import type { CandidateTrack, InterviewStatus, RecruitmentStatus } from "@/lib/api/types";
import { RECRUITMENT_STATUSES } from "@/lib/demo/statuses";
import { cn, formatDate, timeAgo } from "@/lib/utils";

const DATE_OPTS = [
  { value: "all", label: "Any date" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];
type SortKey = "submittedAt" | "statusChangedAt";

function CreateCandidateModal({
  open,
  onOpenChange,
  roles,
  assignees,
  canAssign,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  roles: { id: string; title: string; track: CandidateTrack }[];
  assignees: { id: string; displayName: string | null; email: string | null }[];
  canAssign: boolean;
}) {
  const create = useCreateCandidate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [jobRoleId, setJobRoleId] = useState(roles[0]?.id ?? "");
  const [category, setCategory] = useState<CandidateTrack>(roles[0]?.track ?? "CSR_FRESHER");
  const [assignedRecruiterId, setAssignedRecruiterId] = useState<string>("auto");
  const [createPortalAccount, setCreatePortalAccount] = useState(true);
  const [password, setPassword] = useState("");

  const effectiveRoleId = jobRoleId || roles[0]?.id || "";
  const valid = fullName.trim().length >= 2 && !!effectiveRoleId && (!createPortalAccount || email.trim().includes("@")) && (!password || password.length >= 10);

  const resetForm = () => {
    setFullName("");
    setEmail("");
    setPhone("");
    setLocation("");
    setJobRoleId(roles[0]?.id ?? "");
    setCategory(roles[0]?.track ?? "FRESHER");
    setAssignedRecruiterId("auto");
    setCreatePortalAccount(true);
    setPassword("");
    create.reset();
  };

  const submit = () => {
    if (!valid || create.isPending) return;
    create.mutate(
      {
        fullName: fullName.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        location: location.trim() || undefined,
        category,
        jobRoleId: effectiveRoleId,
        assignedRecruiterId: canAssign && assignedRecruiterId !== "auto" ? assignedRecruiterId : undefined,
        createPortalAccount,
        password: createPortalAccount && password.trim() ? password.trim() : undefined,
      },
      {
        onSuccess: (res) => {
          toast.success(`${res.fullName} added and persisted to PostgreSQL.`);
          resetForm();
          onOpenChange(false);
        },
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) resetForm();
        onOpenChange(o);
      }}
    >
      <DialogContent
        title="Add Candidate & Application"
        description="Creates a persisted candidate profile and initial application in PostgreSQL, optionally synchronized with Firebase Authentication."
        size="lg"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="cand-name">Full name</Label>
            <Input id="cand-name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ayesha Khan" />
          </div>
          <div>
            <Label htmlFor="cand-email">Email {createPortalAccount ? "(required for portal)" : "(optional)"}</Label>
            <Input id="cand-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="candidate@example.com" />
          </div>
          <div>
            <Label htmlFor="cand-phone">Phone</Label>
            <Input id="cand-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+92 300 0000000" />
          </div>
          <div>
            <Label htmlFor="cand-location">Location</Label>
            <Input id="cand-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Lahore, PK" />
          </div>
          <Select
            label="Job role"
            value={effectiveRoleId}
            onValueChange={(v) => {
              setJobRoleId(v);
              const matched = roles.find((r) => r.id === v);
              if (matched) setCategory(matched.track);
            }}
            options={roles.map((r) => ({ value: r.id, label: r.title }))}
          />
          <Select
            label="Track"
            value={category}
            onValueChange={(v) => setCategory(v as CandidateTrack)}
            options={[
              { value: "CSR_FRESHER", label: TRACK_LABEL.CSR_FRESHER },
              { value: "EXPERIENCED_FE_CLOSER", label: TRACK_LABEL.EXPERIENCED_FE_CLOSER },
            ]}
          />
          {canAssign && (
            <Select
              label="Assign recruiter"
              value={assignedRecruiterId}
              onValueChange={setAssignedRecruiterId}
              options={[
                { value: "auto", label: "Unassigned" },
                ...assignees.map((u) => ({ value: u.id, label: u.displayName ?? u.email ?? u.id })),
              ]}
            />
          )}
        </div>

        <div className="mt-4 space-y-3 rounded-xl border border-subtle bg-overlay/[0.02] p-3.5">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-fg">
            <Checkbox checked={createPortalAccount} onCheckedChange={(v) => setCreatePortalAccount(!!v)} />
            Create synced Firebase Candidate Portal account
          </label>
          {createPortalAccount && (
            <div>
              <Label htmlFor="cand-pw">Temporary password (optional — min 10 chars, otherwise random initial credential)</Label>
              <PasswordInput id="cand-pw" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Leave blank for random credential" />
            </div>
          )}
        </div>

        {create.isError && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-200">{errorText(create.error)}</p>}
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={!valid} loading={create.isPending}>Create Candidate</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ApiCandidatesList() {
  const router = useRouter();
  const params = useSearchParams();
  const { profile } = useAuth();
  const canCreate = !!profile?.permissions.includes("candidates:write");
  const isManager = !!profile?.roles.some((r) => r === "SUPER_ADMIN" || r === "HR_MANAGER");
  const roles = useJobRoles();
  const assignees = useStaffAssignees(!!profile?.isStaff);

  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [recruiter, setRecruiter] = useState("all");
  const [stage, setStage] = useState(() => {
    const s = params.get("stage");
    return s && RECRUITMENT_STATUSES.some((x) => x.id === s) ? fromUiStatus(s as never) : "all";
  });
  const [ivStatus, setIvStatus] = useState("all");
  const [dateRange, setDateRange] = useState("all");
  const [sortBy, setSortBy] = useState<SortKey>("statusChangedAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(12);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [deletingUser, setDeletingUser] = useState<string|null>(null);
  const canDelete = !!profile?.permissions.includes("candidates:delete");
  const term = useDebounced(search.trim());

  const from = useMemo(() => (dateRange === "all" ? undefined : new Date(Date.now() - Number(dateRange) * 86400000).toISOString()), [dateRange]);
  const q = {
    page,
    limit,
    search: term || undefined,
    jobRoleId: role === "all" ? undefined : role,
    assignedRecruiterId: isManager && recruiter !== "all" ? recruiter : undefined,
    status: stage === "all" ? undefined : (stage as RecruitmentStatus),
    interviewStatus: ivStatus === "all" ? undefined : (ivStatus as InterviewStatus),
    from,
    sortBy,
    sortDir,
  };
  const list = useApplications(q);
  const rows = list.data?.items ?? [];
  const activeFilters = [role !== "all", isManager && recruiter !== "all", stage !== "all", ivStatus !== "all", dateRange !== "all", !!term].filter(Boolean).length;
  const reset = (fn: () => void) => { fn(); setPage(1); };
  const clear = () => reset(() => { setRole("all"); setRecruiter("all"); setStage("all"); setIvStatus("all"); setDateRange("all"); setSearch(""); });
  const sortHeader = (key: SortKey, label: string) => (
    <button
      className="inline-flex items-center gap-1.5 hover:text-fg"
      onClick={() => reset(() => { if (sortBy === key) setSortDir(sortDir === "asc" ? "desc" : "asc"); else { setSortBy(key); setSortDir("desc"); } })}
      aria-label={`Sort by ${label}`}
    >
      {label}
      {sortBy === key && (sortDir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
    </button>
  );

  const filterControls = (
    <>
      <Select label="Applied role" value={role} onValueChange={(v) => reset(() => setRole(v))} options={[{ value: "all", label: "All roles" }, ...(roles.data ?? []).map((r) => ({ value: r.id, label: r.title }))]} />
      <Select label="Interview status" value={ivStatus} onValueChange={(v) => reset(() => setIvStatus(v))} options={[{ value: "all", label: "Any interview status" }, ...Object.entries(INTERVIEW_STATUS).map(([k, v]) => ({ value: k, label: v.label }))]} />
      <Select label="Recruitment stage" value={stage} onValueChange={(v) => reset(() => setStage(v))} options={[{ value: "all", label: "All stages" }, ...RECRUITMENT_STATUSES.map((s) => ({ value: fromUiStatus(s.id), label: s.label }))]} />
      {isManager && (
        <Select
          label="Recruiter"
          value={recruiter}
          onValueChange={(v) => reset(() => setRecruiter(v))}
          options={[{ value: "all", label: "All recruiters" }, ...(assignees.data ?? []).map((u) => ({ value: u.id, label: u.displayName ?? u.email ?? u.id }))]}
        />
      )}
      <Select label="Application date" value={dateRange} onValueChange={(v) => reset(() => setDateRange(v))} options={DATE_OPTS} />
    </>
  );

  return (
    <div>
      <DeletionOperations />
      <PageHeader
        title="Candidates"
        description="Review and manage applicants throughout their recruitment journey."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void list.refetch()} loading={list.isFetching}>
              <RefreshCw className="size-4" />
              Refresh
            </Button>
            {canCreate && (
              <Button onClick={() => setCreateOpen(true)} disabled={!(roles.data?.length)}>
                <UserPlus className="size-4" />
                Add Candidate
              </Button>
            )}
          </div>
        }
      />
      <GlassCard className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-subtle p-4">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput className="min-w-0 flex-1 sm:max-w-sm" placeholder="Search name, email or ID…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search candidates" />
            <Button variant="secondary" className="lg:hidden" onClick={() => setFiltersOpen(true)}>
              <SlidersHorizontal />Filters{activeFilters > 0 && <span className="rounded-full bg-brand px-1.5 text-[11px] text-white">{activeFilters}</span>}
            </Button>
            <div className={cn("hidden flex-1 gap-2 lg:grid", isManager ? "grid-cols-5" : "grid-cols-4")}>{filterControls}</div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
            <span aria-live="polite">{list.data ? `${list.data.meta.total ?? 0} matching applications` : "Loading…"}</span>
            {activeFilters > 0 && <Button variant="ghost" size="sm" onClick={clear}><FilterX />Clear filters ({activeFilters})</Button>}
          </div>
        </div>

        {list.isError ? (
          <ApiErrorPanel error={list.error} onRetry={() => void list.refetch()} />
        ) : list.isPending ? (
          <SkeletonTable rows={8} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<UsersRound />}
            title="No candidates found"
            description={activeFilters ? "No applications match your search and filters." : "No applications have been received yet."}
            action={
              activeFilters ? (
                <Button variant="secondary" onClick={clear}><FilterX />Clear filters</Button>
              ) : canCreate && roles.data?.length ? (
                <Button onClick={() => setCreateOpen(true)}><UserPlus />Add Candidate</Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className={cn("relative hidden max-h-[calc(100dvh-340px)] min-h-[420px] overflow-auto md:block", list.isFetching && "opacity-80")}>
              <table className="data-table w-full">
                <thead className="sticky top-0 z-10 bg-ink-900/95 backdrop-blur">
                  <tr>
                    <th>Candidate</th>
                    <th>Applied role</th>
                    <th>Assigned to</th>
                    <th>{sortHeader("submittedAt", "Applied")}</th>
                    <th>Interview &amp; media</th>
                    <th>Recruitment stage</th>
                    <th>Account</th>
                    <th>{sortHeader("statusChangedAt", "Last updated")}</th>
                    {canDelete && <th>Account actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((a) => {
                    const iv = a.interviews[0];
                    const recCount = iv?.recordings?.filter((r) => ["UPLOADED", "INTERRUPTED_RECOVERED"].includes(r.status)).length ?? 0;
                    const portalStatus = a.candidate.user?.status;
                    return (
                      <tr key={a.id} className="cursor-pointer" onClick={() => router.push(`/admin/candidates/${a.id}`)}>
                        <td>
                          <span className="flex items-center gap-3">
                            <CandidateAvatar name={a.candidate.fullName} size="sm" />
                            <span className="min-w-0">
                              <Link href={`/admin/candidates/${a.id}`} onClick={(e) => e.stopPropagation()} className="block max-w-[240px] truncate font-medium hover:text-brand-cyan">{a.candidate.fullName}</Link>
                              <span className="block max-w-[240px] truncate text-xs text-fg-muted">{a.candidate.email ?? "—"}</span>
                            </span>
                            {a.candidate.isSample && <Badge tone="neutral" dot={false}>Sample</Badge>}
                          </span>
                        </td>
                        <td><span className="block">{a.jobRole.title}</span><span className="text-xs text-fg-muted">{TRACK_LABEL[a.jobRole.track]}</span></td>
                        <td className="text-xs text-fg-secondary">{a.assignedRecruiter?.displayName ?? a.assignedRecruiter?.email ?? <span className="text-fg-disabled">Unassigned</span>}</td>
                        <td className="whitespace-nowrap">{formatDate(a.submittedAt)}</td>
                        <td>
                          {iv ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <ApiInterviewBadge status={iv.status} />
                              {recCount > 0 && (
                                <Badge tone="cyan" dot={false}><Film className="mr-1 inline size-3" />{recCount}</Badge>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-fg-muted">Not invited</span>
                          )}
                        </td>
                        <td><ApiRecruitmentBadge status={a.status} /></td>
                        <td>
                          {portalStatus ? (
                            <Badge tone={portalStatus === "ACTIVE" ? "success" : portalStatus === "INVITED" ? "warning" : "neutral"} dot={false}>{portalStatus}</Badge>
                          ) : (
                            <span className="text-xs text-fg-disabled">Profile only</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap text-fg-muted">{timeAgo(a.statusChangedAt)}</td>
                        {canDelete && <td>{a.candidate.userId && !a.candidate.user?.deletedAt && <Button variant="danger" size="sm" onClick={e=>{e.stopPropagation();setDeletingUser(a.candidate.userId!);}}>Delete User</Button>}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-[rgba(148,163,184,0.12)] md:hidden">
              {rows.map((a) => (
                <li key={a.id}>
                  <Link href={`/admin/candidates/${a.id}`} className="block px-4 py-4">
                    <span className="flex items-center gap-3">
                      <CandidateAvatar name={a.candidate.fullName} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{a.candidate.fullName}</span>
                        <span className="block truncate text-xs text-fg-muted">{a.jobRole.title} · {a.assignedRecruiter?.displayName ?? "Unassigned"}</span>
                      </span>
                      <Eye className="size-4 text-fg-disabled" aria-hidden />
                    </span>
                    <span className="mt-3 flex flex-wrap items-center gap-2">
                      <ApiRecruitmentBadge status={a.status} />
                      {a.interviews[0] && <ApiInterviewBadge status={a.interviews[0].status} />}
                      <span className="text-xs text-fg-muted">Updated {timeAgo(a.statusChangedAt)}</span>
                    </span>
                  </Link>
                  {canDelete && a.candidate.userId && !a.candidate.user?.deletedAt && <Button variant="danger" size="sm" className="mb-3 ml-4" onClick={()=>setDeletingUser(a.candidate.userId!)}>Delete User</Button>}
                </li>
              ))}
            </ul>
            <Pager meta={list.data?.meta} page={page} setPage={setPage} limit={limit} setLimit={setLimit} fetching={list.isFetching} />
          </>
        )}
      </GlassCard>
      <UserDeletionDialog userId={deletingUser} open={!!deletingUser} onOpenChange={open=>{if(!open)setDeletingUser(null)}} />
      <Drawer open={filtersOpen} onOpenChange={setFiltersOpen} title="Filters" description="Narrow the candidate list">
        <div className="space-y-3 p-5">
          {filterControls}
          <div className="grid grid-cols-2 gap-2 pt-3">
            <Button variant="secondary" onClick={clear}>Clear</Button>
            <Button onClick={() => setFiltersOpen(false)}>Show results</Button>
          </div>
        </div>
      </Drawer>
      {canCreate && roles.data?.length ? (
        <CreateCandidateModal
          open={createOpen}
          onOpenChange={setCreateOpen}
          roles={roles.data}
          assignees={assignees.data ?? []}
          canAssign={isManager}
        />
      ) : null}
    </div>
  );
}

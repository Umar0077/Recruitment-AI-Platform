"use client";
/**
 * API-mode data hooks. Every screen reads server state through these (never its own fetch),
 * so caching, deduplication and invalidation behave the same everywhere.
 * The backend stays authoritative: mutations only report success after the server confirms.
 */
import { useEffect } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api, type ApplicationQuery, type InterviewQuery, type PipelineFilterQuery } from "@/lib/api/endpoints";
import type { CandidateTrack, HrReviewStatus, RecruitmentStatus, RoleCode, SaveAnswerInput, StaffUser } from "@/lib/api/types";
import { useAuth } from "@/lib/auth/auth-provider";

export const qk = {
  portal: ["portal"] as const,
  interview: (id: string) => ["interview", id] as const,
  progress: (id: string) => ["interview", id, "progress"] as const,
  interviews: (q: InterviewQuery) => ["interviews", q] as const,
  applications: (q: ApplicationQuery) => ["applications", q] as const,
  application: (id: string) => ["application", id] as const,
  timeline: (id: string) => ["application", id, "timeline"] as const,
  assessments: (interviewId: string) => ["assessments", interviewId] as const,
  assessment: (id: string) => ["assessment", id] as const,
  pipeline: (q: PipelineFilterQuery = {}) => ["pipeline", q] as const,
  overview: (q: object) => ["analytics", "overview", q] as const,
  activity: (weeks: number) => ["analytics", "activity", weeks] as const,
  notifications: ["notifications"] as const,
  users: (q: object = {}) => ["users", q] as const,
  userDetail: (id: string) => ["users", "detail", id] as const,
  assignees: ["users", "assignees"] as const,
  questionSets: ["question-sets"] as const,
  jobRoles: ["job-roles"] as const,
};

/** Queries run only once the signed-in profile is known (prevents unauthenticated requests on load). */
function useReady() {
  const { status, profile } = useAuth();
  return status === "signedIn" && !!profile;
}

// ───────────────────────── Candidate ─────────────────────────

export function usePortal() {
  const ready = useReady();
  return useQuery({ queryKey: qk.portal, queryFn: ({ signal }) => api.portal.me({ signal }), enabled: ready });
}

/** The candidate's current interview: the newest one, preferring an open/unsubmitted session. */
export function useMyInterview() {
  const portal = usePortal();
  const apps = portal.data?.applications ?? [];
  const all = apps.flatMap((a) => a.interviews.map((i) => ({ application: a, interview: i })));
  const open = all.find((x) => ["PENDING", "IN_PROGRESS", "INTERRUPTED", "COMPLETED"].includes(x.interview.status));
  return { ...portal, candidate: portal.data?.candidate ?? null, current: open ?? all[0] ?? null, count: all.length };
}

export function useProgress(interviewId?: string) {
  const ready = useReady();
  return useQuery({ queryKey: qk.progress(interviewId ?? ""), queryFn: ({ signal }) => api.interviews.progress(interviewId!, { signal }), enabled: ready && !!interviewId, staleTime: 0 });
}

export function useInterviewDetail(interviewId?: string) {
  const ready = useReady();
  return useQuery({ refetchInterval: 15000, queryKey: qk.interview(interviewId ?? ""), queryFn: ({ signal }) => api.interviews.get(interviewId!, { signal }), enabled: ready && !!interviewId });
}

function refreshCandidate(qc: QueryClient, interviewId: string) {
  void qc.invalidateQueries({ queryKey: qk.portal });
  // Progress was just returned authoritatively by the mutation. Do not refetch its transcripts again.
  void qc.invalidateQueries({ queryKey: qk.interview(interviewId), exact: true });
}

export function useStartInterview(interviewId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ consent, resume }: { consent: boolean; resume?: boolean }) => (resume ? api.interviews.resume(interviewId!) : api.interviews.start(interviewId!, consent)),
    onSuccess: (p) => {
      qc.setQueryData(qk.progress(p.interviewId), p);
      refreshCandidate(qc, p.interviewId);
    },
  });
}

export function useSaveAnswer(interviewId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, input }: { code: string; input: SaveAnswerInput }) => api.interviews.saveAnswer(interviewId, code, input),
    onSuccess: (r) => {
      qc.setQueryData(qk.progress(interviewId), r.progress);
      refreshCandidate(qc, interviewId);
    },
  });
}

export function useInterruptInterview(interviewId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.interviews.interrupt(interviewId!),
    onSuccess: (p) => {
      qc.setQueryData(qk.progress(p.interviewId), p);
      refreshCandidate(qc, p.interviewId);
    },
  });
}

export function useSubmitInterview(interviewId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.interviews.submit(interviewId!),
    onSuccess: (r) => {
      qc.setQueryData(qk.progress(r.progress.interviewId), r.progress);
      refreshCandidate(qc, r.progress.interviewId);
    },
  });
}

// ───────────────────────── Staff ─────────────────────────

export function useApplications(q: ApplicationQuery) {
  const ready = useReady();
  return useQuery({ refetchInterval: 15000, queryKey: qk.applications(q), queryFn: ({ signal }) => api.applications.list(q, { signal }), enabled: ready, placeholderData: keepPreviousData });
}
export function useApplication(id?: string) {
  const ready = useReady();
  return useQuery({ refetchInterval: 15000, queryKey: qk.application(id ?? ""), queryFn: ({ signal }) => api.applications.get(id!, { signal }), enabled: ready && !!id });
}
export function useTimeline(id?: string) {
  const ready = useReady();
  return useQuery({ queryKey: qk.timeline(id ?? ""), queryFn: ({ signal }) => api.applications.timeline(id!, { signal }), enabled: ready && !!id });
}
export function useInterviews(q: InterviewQuery, enabled = true) {
  const ready = useReady();
  return useQuery({ refetchInterval: 15000, queryKey: qk.interviews(q), queryFn: ({ signal }) => api.interviews.list(q, { signal }), enabled: ready && enabled, placeholderData: keepPreviousData });
}
export function useAssessments(interviewId?: string) {
  const ready = useReady();
  return useQuery({ refetchInterval: 15000, queryKey: qk.assessments(interviewId ?? ""), queryFn: ({ signal }) => api.assessments.forInterview(interviewId!, { signal }), enabled: ready && !!interviewId });
}
export function useAssessment(reportId?: string) {
  const ready = useReady();
  return useQuery({ queryKey: qk.assessment(reportId ?? ""), queryFn: ({ signal }) => api.assessments.get(reportId!, { signal }), enabled: ready && !!reportId, refetchInterval: query => ["PENDING", "PROCESSING"].includes(query.state.data?.status ?? "") ? 15000 : false });
}
export function useRetryAssessment(interviewId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reportId: string) => api.assessments.retry(reportId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["assessments"] });
      void qc.invalidateQueries({ queryKey: ["assessment"] });
      if (interviewId) void qc.invalidateQueries({ queryKey: qk.assessments(interviewId) });
    },
  });
}
export function useTriggerAssessment(interviewId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => api.assessments.assessSession(sessionId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["assessments"] });
      void qc.invalidateQueries({ queryKey: ["assessment"] });
      void qc.invalidateQueries({ queryKey: ["interviews"] });
      if (interviewId) void qc.invalidateQueries({ queryKey: qk.assessments(interviewId) });
    },
  });
}
export function usePipelineCounts(q: PipelineFilterQuery = {}) {
  const ready = useReady();
  return useQuery({ refetchInterval: 15000, queryKey: qk.pipeline(q), queryFn: ({ signal }) => api.recruitment.pipeline(q, { signal }), enabled: ready });
}
export function useOverview(q: { from?: string; to?: string } = {}, enabled = true) {
  const ready = useReady();
  return useQuery({ queryKey: qk.overview(q), queryFn: ({ signal }) => api.analytics.overview(q, { signal }), enabled: ready && enabled, placeholderData: keepPreviousData });
}
export function useDashboardSummary(enabled = true) {
  const ready = useReady();
  return useQuery({ queryKey: ["analytics", "summary"], queryFn: ({ signal }) => api.analytics.summary({ signal }), enabled: ready && enabled });
}
export function useActivity(weeks: number) {
  const ready = useReady();
  return useQuery({ queryKey: qk.activity(weeks), queryFn: ({ signal }) => api.analytics.activity(weeks, { signal }), enabled: ready, placeholderData: keepPreviousData });
}
export function useNotifications() {
  const ready = useReady();
  const staff = useAuth().isStaff;
  // No push channel exists yet: refresh when the window regains focus and every 2 minutes while open.
  return useQuery({ queryKey: qk.notifications, queryFn: ({ signal }) => api.notifications.list({ limit: 20 }, { signal }), enabled: ready && staff, refetchInterval: 120_000 });
}
export function useUsers(
  arg: boolean | { page?: number; limit?: number; search?: string; role?: RoleCode; status?: StaffUser["status"]; includeDeleted?: boolean; staffOnly?: boolean } = {},
  enabledArg = true,
) {
  const ready = useReady();
  const isBool = typeof arg === "boolean";
  const q = isBool ? { limit: 100 } : arg;
  const enabled = isBool ? arg : enabledArg;
  return useQuery({ queryKey: qk.users(q), queryFn: ({ signal }) => api.users.list(q, { signal }), enabled: ready && enabled, placeholderData: keepPreviousData });
}
export function useUserDetail(userId?: string) {
  const ready = useReady();
  return useQuery({ queryKey: qk.userDetail(userId ?? ""), queryFn: ({ signal }) => api.users.detail(userId!, { signal }), enabled: ready && !!userId });
}
export function useStaffAssignees(enabled = true) {
  const ready = useReady();
  return useQuery({ queryKey: qk.assignees, queryFn: ({ signal }) => api.users.assignees({ signal }), enabled: ready && enabled, staleTime: 60_000 });
}
export function useQuestionSets() {
  const ready = useReady();
  return useQuery({ queryKey: qk.questionSets, queryFn: ({ signal }) => api.questionSets.list({ signal }), enabled: ready });
}
export function useJobRoles() {
  const ready = useReady();
  return useQuery({ queryKey: qk.jobRoles, queryFn: ({ signal }) => api.jobRoles.list({ signal }), enabled: ready, staleTime: 5 * 60_000 });
}

/** After any HR mutation: refresh every view that shows recruitment state, so screens stay consistent. */
function refreshRecruitment(qc: QueryClient, applicationId?: string) {
  for (const key of [["candidates"], ["user-deletions"], ["applications"], ["interviews"], ["interview"], ["assessments"], ["assessment"], ["pipeline"], ["analytics"], ["notifications"], ["users"], ["admin-accounts"]]) {
    void qc.invalidateQueries({ queryKey: key });
  }
  if (applicationId) void qc.invalidateQueries({ queryKey: qk.application(applicationId) });
}

export function useUpdateStatus(applicationId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ status, note, remark }: { status: RecruitmentStatus; note?: string; remark?: string }) => api.applications.updateStatus(applicationId!, status, { note, remark }),
    onSuccess: () => refreshRecruitment(qc, applicationId),
  });
}
export function useAddRemark(applicationId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.applications.addRemark(applicationId!, body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: qk.application(applicationId ?? "") }),
  });
}
export function useUpdateReview(applicationId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ reviewId, status, remarks }: { reviewId: string; status: HrReviewStatus; remarks?: string }) => api.reviews.update(reviewId, status, remarks),
    onSuccess: () => refreshRecruitment(qc, applicationId),
  });
}
export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | "all") => (id === "all" ? api.notifications.markAllRead() : api.notifications.markRead(id)),
    onSuccess: () => void qc.invalidateQueries({ queryKey: qk.notifications }),
  });
}

/** Server-side search used by the command palette (only runs for 2+ characters). */
export function useApplicationSearch(term: string) {
  const ready = useReady();
  const q: ApplicationQuery = { search: term, limit: 6, sortBy: "statusChangedAt" };
  return useQuery({ queryKey: qk.applications(q), queryFn: ({ signal }) => api.applications.list(q, { signal }), enabled: ready && term.length >= 2, staleTime: 15_000 });
}

/** Status change where the application is chosen per call (pipeline drag & drop). */
export function useMoveApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ applicationId, status, note }: { applicationId: string; status: RecruitmentStatus; note?: string }) => api.applications.updateStatus(applicationId, status, { note }),
    onSuccess: (_r, v) => refreshRecruitment(qc, v.applicationId),
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { userId: string; roles?: RoleCode[]; status?: StaffUser["status"] }) =>
      v.roles ? api.users.setRoles(v.userId, v.roles) : api.users.setStatus(v.userId, v.status!),
    onSuccess: () => refreshRecruitment(qc),
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.users.create,
    onSuccess: () => refreshRecruitment(qc),
  });
}

export function useUpdateUserProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, body }: { userId: string; body: { displayName?: string; email?: string; phone?: string; location?: string; category?: CandidateTrack } }) =>
      api.users.updateProfile(userId, body),
    onSuccess: () => refreshRecruitment(qc),
  });
}

export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, previewToken, password }: { userId: string; previewToken: string; password?: string }) => api.users.remove(userId, { confirm: true, confirmation: "DELETE", previewToken, password }),
    onSuccess: () => refreshRecruitment(qc),
  });
}

export function useRequestUserDeletion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, reason }: { userId: string; reason?: string }) => api.users.requestDeletion(userId, reason),
    onSuccess: () => refreshRecruitment(qc),
  });
}

export function useCreateCandidate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.candidates.create,
    onSuccess: () => refreshRecruitment(qc),
  });
}

export function useAssignApplication(applicationId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, recruiterId }: { id?: string; recruiterId: string | null }) => api.applications.assign(id ?? applicationId!, recruiterId),
    onSuccess: (_r, v) => refreshRecruitment(qc, v.id ?? applicationId),
  });
}

export function useSetCandidateAccountStatus(applicationId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ candidateId, status }: { candidateId: string; status: "ACTIVE" | "DISABLED" }) => api.candidates.setAccountStatus(candidateId, status),
    onSuccess: () => refreshRecruitment(qc, applicationId),
  });
}

export function useDeleteCandidateAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ candidateId, previewToken, reason }: { candidateId: string; previewToken: string; reason?: string }) => api.candidates.deleteAccount(candidateId, { confirm: true, confirmation: "DELETE", previewToken, reason }),
    onSuccess: () => refreshRecruitment(qc),
  });
}

export function useInviteInterview(applicationId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.interviews.invite(applicationId!),
    onSuccess: () => refreshRecruitment(qc, applicationId),
  });
}

/** Sidebar badge: open HR reviews (same definition as the dashboard), staff only. */
export function useOpenReviewCount() {
  const { status, profile } = useAuth();
  const enabled = status === "signedIn" && !!profile?.isStaff;
  const q: InterviewQuery = { reviewOpen: true, limit: 1 };
  const r = useQuery({ queryKey: qk.interviews(q), queryFn: ({ signal }) => api.interviews.list(q, { signal }), enabled });
  return r.data?.meta.total ?? 0;
}

/** Consent is always loaded from PostgreSQL, including after refresh or another tab's withdrawal. */
export function useServerConsent(interviewId?: string) {
  const ready = useReady();
  const result = useQuery({ queryKey: ["interview-consent", interviewId], queryFn: ({ signal }) => api.interviews.getConsent(interviewId!, { signal }), enabled: ready && !!interviewId, staleTime: 0, refetchInterval: 10000 });
  const { refetch } = result;
  useEffect(() => { const refresh = () => { if (interviewId) void refetch(); }; window.addEventListener("interview-consent-changed", refresh); return () => window.removeEventListener("interview-consent-changed", refresh); }, [interviewId, refetch]);
  return result;
}

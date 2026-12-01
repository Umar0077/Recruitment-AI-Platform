/** One typed function per backend endpoint used by the frontend (paths and payloads match interviewos-backend). */
import { apiRequest } from "./client";
import type {
  Activity,
  AnalyticsOverview,
  ApplicationDetail,
  ApplicationSummary,
  AssessmentDetail,
  AssessmentSummary,
  AssignableStaff,
  CandidateTrack,
  HrReview,
  HrReviewStatus,
  InterviewConsentRecord,
  InterviewDetailFull,
  InterviewListRow,
  InterviewProgressFull,
  InterviewStatus,
  JobRoleSummary,
  Me,
  NotificationItem,
  Page,
  PipelineStage,
  Portal,
  QuestionSet,
  RecruitmentStatus,
  Remark,
  RoleCode,
  SaveAnswerInput,
  StaffUser,
  Timeline,
  UserDeletionPreview,
  UserDeletionOperation,
} from "./types";

const data = async <T>(p: Promise<{ data: T }>) => (await p).data;
const page = async <T>(p: Promise<{ data: T[]; meta: Page<T>["meta"] }>): Promise<Page<T>> => {
  const r = await p;
  return { items: r.data, meta: r.meta };
};
const id = (v: string) => encodeURIComponent(v);
type Opt = { signal?: AbortSignal };

export interface ApplicationQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: RecruitmentStatus;
  category?: CandidateTrack;
  jobRoleId?: string;
  assignedRecruiterId?: string;
  interviewStatus?: InterviewStatus;
  from?: string;
  to?: string;
  archived?: boolean;
  sortBy?: "submittedAt" | "statusChangedAt" | "createdAt";
  sortDir?: "asc" | "desc";
}
export interface PipelineFilterQuery {
  category?: CandidateTrack;
  jobRoleId?: string;
  assignedRecruiterId?: string;
  interviewStatus?: InterviewStatus;
  search?: string;
}
export interface InterviewQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: InterviewStatus;
  reviewStatus?: HrReviewStatus;
  reviewOpen?: boolean;
  jobRoleId?: string;
  applicationId?: string;
  from?: string;
  to?: string;
  archived?: boolean;
  sortBy?: "createdAt" | "invitedAt" | "completedAt" | "submittedAt" | "expiresAt";
  sortDir?: "asc" | "desc";
}

export const api = {
  auth: {
    me: () => data(apiRequest<Me>("/auth/me")),
  },

  /** Candidate portal (own records only). */
  portal: {
    me: (o: Opt = {}) => data(apiRequest<Portal>("/candidates/me", o)),
  },

  interviews: {
    get: (interviewId: string, o: Opt = {}) => data(apiRequest<InterviewDetailFull>(`/interviews/${id(interviewId)}`, o)),
    progress: (interviewId: string, o: Opt = {}) => data(apiRequest<InterviewProgressFull>(`/interviews/${id(interviewId)}/progress`, o)),
    getConsent: (interviewId: string, o: Opt = {}) => data(apiRequest<InterviewConsentRecord | null>(`/interviews/${id(interviewId)}/consent`, o)),
    recordConsent: (
      interviewId: string,
      input: {
        interviewConsent: boolean;
        cameraConsent: boolean;
        microphoneConsent: boolean;
        screenConsent: boolean;
        monitoringConsent?: boolean;
        systemAudioConsent?: boolean;
        policyReference: string;
        consentVersion: string;
      },
    ) => data(apiRequest<InterviewConsentRecord>(`/interviews/${id(interviewId)}/consent`, { method: "POST", body: input })),
    withdrawConsent: (interviewId: string, input: { reason?: string; requestAlternative?: boolean } = {}) =>
      data(apiRequest<{ withdrawnAt: string; requestAlternative: boolean }>(`/interviews/${id(interviewId)}/consent/withdraw`, { method: "POST", body: input })),
    start: (interviewId: string, consent: boolean) => data(apiRequest<InterviewProgressFull>(`/interviews/${id(interviewId)}/start`, { method: "POST", body: { consent } })),
    resume: (interviewId: string) => data(apiRequest<InterviewProgressFull>(`/interviews/${id(interviewId)}/resume`, { method: "POST" })),
    interrupt: (interviewId: string) => data(apiRequest<InterviewProgressFull>(`/interviews/${id(interviewId)}/interrupt`, { method: "POST" })),
    saveAnswer: (interviewId: string, questionCode: string, input: SaveAnswerInput) =>
      data(apiRequest<{ saved: boolean; idempotentReplay: boolean; progress: InterviewProgressFull }>(`/interviews/${id(interviewId)}/answers/${id(questionCode)}`, { method: "PUT", body: input })),
    submit: (interviewId: string) =>
      data(apiRequest<{ submitted: boolean; alreadySubmitted: boolean; progress: InterviewProgressFull }>(`/interviews/${id(interviewId)}/submit`, { method: "POST" })),
    list: (q: InterviewQuery = {}, o: Opt = {}) => page(apiRequest<InterviewListRow[]>("/interviews", { query: { ...q }, ...o })),
    invite: (applicationId: string) => data(apiRequest<InterviewDetailFull>("/interviews", { method: "POST", body: { applicationId } })),
  },

  applications: {
    list: (q: ApplicationQuery = {}, o: Opt = {}) => page(apiRequest<ApplicationSummary[]>("/applications", { query: { ...q }, ...o })),
    get: (applicationId: string, o: Opt = {}) => data(apiRequest<ApplicationDetail>(`/applications/${id(applicationId)}`, o)),
    timeline: (applicationId: string, o: Opt = {}) => data(apiRequest<Timeline>(`/applications/${id(applicationId)}/timeline`, o)),
    updateStatus: (applicationId: string, status: RecruitmentStatus, extra: { note?: string; remark?: string } = {}) =>
      data(apiRequest<{ id: string; status: RecruitmentStatus; statusLabel: string; allowedTransitions: RecruitmentStatus[] }>(`/applications/${id(applicationId)}/status`, { method: "PATCH", body: { status, ...extra } })),
    assign: (applicationId: string, recruiterId: string | null) =>
      data(apiRequest<{ id: string; assignedRecruiterId: string | null }>(`/applications/${id(applicationId)}/assignee`, { method: "PATCH", body: { recruiterId } })),
    addRemark: (applicationId: string, body: string) => data(apiRequest<Remark>(`/applications/${id(applicationId)}/remarks`, { method: "POST", body: { body } })),
  },

  candidates: {
    create: (body: {
      fullName: string;
      email?: string;
      phone?: string;
      category: CandidateTrack;
      location?: string;
      jobRoleId: string;
      assignedRecruiterId?: string;
      createPortalAccount?: boolean;
      password?: string;
    }) => data(apiRequest<{ id: string; fullName: string; applications: { id: string }[] }>("/candidates", { method: "POST", body })),
    setAccountStatus: (candidateId: string, status: "ACTIVE" | "DISABLED") =>
      data(apiRequest<StaffUser>(`/candidates/${id(candidateId)}/account-status`, { method: "PATCH", body: { status } })),
    deletionPreview: (candidateId: string) =>
      data(apiRequest<UserDeletionPreview>(`/candidates/${id(candidateId)}/deletion-preview`)),
    deleteAccount: (candidateId: string, body: { confirm: true; confirmation: string; previewToken: string; reason?: string }) =>
      data(apiRequest<UserDeletionOperation>(`/candidates/${id(candidateId)}`, { method: "DELETE", body })),
  },

  reviews: {
    update: (reviewId: string, status: HrReviewStatus, remarks?: string) => data(apiRequest<HrReview>(`/hr-reviews/${id(reviewId)}`, { method: "PATCH", body: { status, ...(remarks ? { remarks } : {}) } })),
  },

  assessments: {
    forInterview: (interviewId: string, o: Opt = {}) => data(apiRequest<{ notice: string; reports: AssessmentSummary[] }>("/assessments", { query: { interviewId }, ...o })),
    get: (reportId: string, o: Opt = {}) => data(apiRequest<AssessmentDetail>(`/assessments/${id(reportId)}`, o)),
    retry: (reportId: string) => data(apiRequest<AssessmentDetail>(`/ai/reports/${id(reportId)}/retry`, { method: "POST" })),
    assessSession: (sessionId: string) => data(apiRequest<AssessmentDetail>(`/ai/interviews/${id(sessionId)}/assess`, { method: "POST" })),
  },

  recruitment: {
    pipeline: (q: PipelineFilterQuery = {}, o: Opt = {}) => data(apiRequest<{ total: number; stages: PipelineStage[] }>("/recruitment/pipeline", { query: { ...q }, ...o })),
  },

  analytics: {
    summary: (o: Opt = {}) =>
      data(
        apiRequest<{
          includeSample: boolean;
          candidates: { total: number; selected: number };
          applications?: { total: number };
          interviews: { completed: number; active?: number; pending?: number };
          reviews: { pending: number };
          recordings?: { available: number };
          users?: { total: number };
        }>("/analytics/summary", o),
      ),
    overview: (q: { from?: string; to?: string } = {}, o: Opt = {}) => data(apiRequest<AnalyticsOverview>("/analytics/overview", { query: q, ...o })),
    activity: (weeks = 12, o: Opt = {}) => data(apiRequest<Activity>("/analytics/activity", { query: { weeks }, ...o })),
  },

  notifications: {
    list: (q: { page?: number; limit?: number; unreadOnly?: boolean } = {}, o: Opt = {}) => page(apiRequest<NotificationItem[]>("/notifications", { query: q, ...o })),
    markRead: (notificationId: string) => data(apiRequest(`/notifications/${id(notificationId)}/read`, { method: "PATCH" })),
    markAllRead: () => data(apiRequest<{ updated: number }>("/notifications/read-all", { method: "POST" })),
  },

  users: {
    assignees: (o: Opt = {}) => data(apiRequest<AssignableStaff[]>("/users/assignees", o)),
    list: (q: { page?: number; limit?: number; search?: string; role?: RoleCode; status?: StaffUser["status"]; includeDeleted?: boolean; staffOnly?: boolean } = {}, o: Opt = {}) =>
      page(apiRequest<StaffUser[]>("/users", { query: { ...q }, ...o })),
    detail: (userId: string, o: Opt = {}) => data(apiRequest<StaffUser & { applications?: unknown[]; historySummary?: UserDeletionPreview["counts"] | null }>(`/users/${id(userId)}`, o)),
    create: (body: {
      displayName: string;
      email: string;
      role: RoleCode;
      password?: string;
      category?: CandidateTrack;
      phone?: string;
      location?: string;
      jobRoleId?: string;
      assignedRecruiterId?: string;
      createFirebaseUser?: boolean;
      createApplication?: boolean;
    }) => data(apiRequest<StaffUser>("/users", { method: "POST", body })),
    updateProfile: (userId: string, body: { displayName?: string; email?: string; phone?: string; location?: string; category?: CandidateTrack }) =>
      data(apiRequest<StaffUser>(`/users/${id(userId)}`, { method: "PATCH", body })),
    setRoles: (userId: string, roles: RoleCode[]) => data(apiRequest<StaffUser>(`/users/${id(userId)}/roles`, { method: "PATCH", body: { roles } })),
    setStatus: (userId: string, status: StaffUser["status"]) => data(apiRequest<StaffUser>(`/users/${id(userId)}/status`, { method: "PATCH", body: { status } })),
    deletionPreview: (userId: string) => data(apiRequest<UserDeletionPreview>(`/users/${id(userId)}/deletion-preview`)),
    deletionStatus: (operationId: string) => data(apiRequest<UserDeletionOperation>(`/user-deletions/${id(operationId)}`, { admin: true })),
    deletionJobs: () => data(apiRequest<UserDeletionOperation[]>("/user-deletions", { admin: true })),
    retryDeletion: (operationId: string) => data(apiRequest<UserDeletionOperation>(`/user-deletions/${id(operationId)}/retry`, { method: "POST", admin: true })),
    requestDeletion: (userId: string, reason?: string) =>
      data(apiRequest<{ requested: boolean }>(`/users/${id(userId)}/deletion-request`, { method: "POST", body: { reason } })),
    remove: (userId: string, body: { confirm: true; confirmation: string; previewToken: string; password?: string; reason?: string }) =>
      data(apiRequest<UserDeletionOperation>(`/users/${id(userId)}`, { method: "DELETE", body, admin: true })),
  },

  questionSets: {
    list: (o: Opt = {}) => data(apiRequest<QuestionSet[]>("/question-sets", o)),
  },

  jobRoles: {
    list: (o: Opt = {}) => data(apiRequest<JobRoleSummary[]>("/job-roles", o)),
  },
};

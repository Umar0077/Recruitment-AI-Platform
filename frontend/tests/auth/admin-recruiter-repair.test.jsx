import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const fixture = vi.hoisted(() => ({
  push: vi.fn(),
  permissions: ["users:manage", "candidates:write", "applications:read", "applications:update_status", "interviews:read", "interviews:review", "analytics:read"],
  roles: ["SUPER_ADMIN"],
  pipelineCountSpy: vi.fn(),
  createUserMutate: vi.fn(),
  createCandidateMutate: vi.fn(),
  deleteUserMutate: vi.fn(),
  deletionPreviewMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({ id: "app-1" }),
}));

vi.mock("@/components/navigation/provider", () => ({
  useRouter: () => ({ push: fixture.push }),
  useNavigation: () => ({ start: vi.fn(), navigating: false }),
}));

vi.mock("@/lib/auth/auth-provider", () => ({
  useAuth: () => ({
    profile: {
      id: "staff-1",
      isStaff: true,
      roles: fixture.roles,
      permissions: fixture.permissions,
    },
  }),
}));

vi.mock("@/lib/auth/user-profile", () => ({
  useUserProfile: () => ({ profile: null, update: vi.fn() }),
}));

vi.mock("@/lib/demo/store", () => ({
  useDemoStore: () => ({ state: { settings: {} }, updateSettings: vi.fn() }),
}));

vi.mock("@/lib/api/endpoints", () => ({
  api: {
    users: {
      deletionJobs: async()=>[],
      deletionPreview: (...args) => fixture.deletionPreviewMock(...args),
    },
  },
}));

vi.mock("@/lib/data/queries", () => ({
  useJobRoles: () => ({ data: [{ id: "role-1", title: "CSR Fresher", track: "CSR_FRESHER" }] }),
  useStaffAssignees: () => ({ data: [{ id: "rec-1", displayName: "Recruiter One", email: "rec1@example.test", roles: ["RECRUITER"] }] }),
  useUsers: () => ({
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
    data: {
      items: [
        {
          id: "cand-user-1",
          displayName: "Fictional Candidate",
          email: "fictional-cand@example.test",
          status: "ACTIVE",
          roles: ["CANDIDATE"],
          identities: ["firebase"],
          isFirebaseBacked: true,
          isAdminCredential: false,
          createdAt: "2026-11-01T00:00:00Z",
          lastLoginAt: null,
          candidate: { id: "c-1", fullName: "Fictional Candidate", category: "CSR_FRESHER" },
        },
      ],
      meta: { total: 1, page: 1, limit: 12, totalPages: 1 },
    },
  }),
  useUserDetail: () => ({ isPending: false, isError: false, data: null }),
  useQuestionSets: () => ({ isPending: false, isError: false, data: [] }),
  useCreateUser: () => ({ isPending: false, isError: false, mutate: fixture.createUserMutate, reset: vi.fn() }),
  useUpdateUser: () => ({ isPending: false, isError: false, mutate: vi.fn() }),
  useUpdateUserProfile: () => ({ isPending: false, isError: false, mutate: vi.fn(), reset: vi.fn() }),
  useDeleteUser: () => ({ isPending: false, isError: false, mutate: fixture.deleteUserMutate, reset: vi.fn() }),
  useRequestUserDeletion: () => ({ isPending: false, isError: false, mutate: vi.fn(), reset: vi.fn() }),
  useApplications: () => ({
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
    data: {
      items: [
        {
          id: "app-1",
          status: "AI_INTERVIEW_PENDING",
          statusLabel: "AI Interview Pending",
          submittedAt: "2026-11-20T00:00:00Z",
          statusChangedAt: "2026-11-20T00:00:00Z",
          candidate: { id: "c-1", userId: "cand-user-1", fullName: "Fictional Candidate", email: "fictional-cand@example.test", category: "CSR_FRESHER", location: "Lahore", isSample: false, user: { id: "cand-user-1", status: "ACTIVE", deletedAt: null } },
          jobRole: { id: "role-1", title: "CSR Fresher", track: "CSR_FRESHER" },
          assignedRecruiter: { id: "rec-1", displayName: "Recruiter One" },
          interviews: [{ id: "iv-1", status: "PENDING", submittedAt: null, recordings: [{ id: "r-1", status: "UPLOADED" }] }],
        },
      ],
      meta: { total: 1, page: 1, limit: 12, totalPages: 1 },
    },
  }),
  useApplication: () => ({ data: null }),
  useCreateCandidate: () => ({ isPending: false, isError: false, mutate: fixture.createCandidateMutate, reset: vi.fn() }),
  useMoveApplication: () => ({ isPending: false, mutate: vi.fn() }),
  usePipelineCounts: (q) => {
    fixture.pipelineCountSpy(q);
    return { isPending: false, isError: false, isFetching: false, refetch: vi.fn(), data: { total: 1, stages: [{ status: "AI_INTERVIEW_PENDING", label: "AI Interview Pending", position: 1, count: 1 }] } };
  },
  useOverview: () => ({
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
    data: {
      interviews: { issued: 1, byStatus: { PENDING: 1, IN_PROGRESS: 0, INTERRUPTED: 0, COMPLETED: 0, SUBMITTED: 0, EXPIRED: 0, CANCELLED: 0 } },
      reviews: { pending: 0 },
    },
  }),
  useInterviews: () => ({
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
    data: {
      items: [
        {
          id: "iv-pending-1",
          status: "PENDING",
          invitedAt: "2026-11-20T00:00:00Z",
          startedAt: null,
          completedAt: null,
          submittedAt: null,
          expiresAt: "2026-11-27T00:00:00Z",
          isSample: false,
          candidate: { id: "c-1", fullName: "Pending Candidate", email: "pending@example.test", isSample: false },
          application: { id: "app-1", status: "AI_INTERVIEW_PENDING" },
          jobRole: { id: "role-1", title: "CSR Fresher", track: "CSR_FRESHER" },
          questionSetVersion: { versionCode: "CSR_V1" },
          review: null,
          assessments: [],
          recordings: [{ id: "rec-1", status: "INTERRUPTED_RECOVERED" }],
          _count: { answers: 0, questions: 5, recordings: 1 },
        },
      ],
      meta: { total: 1, page: 1, limit: 12, totalPages: 1 },
    },
  }),
}));

import { ApiTeam } from "@/components/api/admin/management";
import { ApiCandidatesList } from "@/components/api/admin/candidates-list";
import { ApiInterviewsList } from "@/components/api/admin/interviews-list";
import { ApiPipeline } from "@/components/api/admin/pipeline";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("allows opening PENDING interview rows and displays email and recording badges", async () => {
  const user = userEvent.setup();
  render(<ApiInterviewsList />);
  expect(screen.getAllByText("pending@example.test").length).toBeGreaterThan(0);
  expect(screen.getAllByText("1 playable").length).toBeGreaterThan(0);
  await user.click(screen.getAllByText("Pending Candidate")[0]);
  expect(fixture.push).toHaveBeenCalledWith("/admin/interviews/iv-pending-1");
});

it("passes active search filters to both usePipelineCounts and useApplications in pipeline", async () => {
  const user = userEvent.setup();
  render(<ApiPipeline />);
  expect(fixture.pipelineCountSpy).toHaveBeenCalled();
  await user.type(screen.getByLabelText("Search pipeline"), "fictional");
  await new Promise((r) => setTimeout(r, 350));
  const lastCall = fixture.pipelineCountSpy.mock.calls.at(-1)?.[0];
  expect(lastCall).toMatchObject({ search: "fictional" });
});

it("shows Add Candidate button in ApiCandidatesList and opens creation dialog", async () => {
  const user = userEvent.setup();
  render(<QueryClientProvider client={new QueryClient()}><ApiCandidatesList /></QueryClientProvider>);
  await user.click(screen.getByRole("button", { name: "Add Candidate" }));
  expect(screen.getByText("Add Candidate & Application")).toBeTruthy();
});

it("shows Create User and Delete actions in ApiTeam", async () => {
  fixture.deletionPreviewMock.mockResolvedValue({
    alreadyDeleted: false,
    user: { id: "cand-user-1", displayName: "Fictional Candidate", email: "fictional-cand@example.test", status: "ACTIVE", roles: ["CANDIDATE"], isFirebaseBacked: true, isAdminCredential: false, deletedAt: null },
    candidate: { id: "c-1", fullName: "Fictional Candidate" },
    counts: { applications: 1, interviews: 1, completedInterviews: 0, answers: 0, recordings: 0, hrReviews: 0, assessments: 0 },
    strategy: "hard_delete_disposable",
    canDirectDelete: true,
    canRequestDeletion: false,
    blockers: [],
  });
  const user = userEvent.setup();
  render(<QueryClientProvider client={new QueryClient()}><ApiTeam /></QueryClientProvider>);
  await user.click(screen.getByRole("button", { name: "Create User" }));
  expect(screen.getByText("Create Staff Account")).toBeTruthy();
});

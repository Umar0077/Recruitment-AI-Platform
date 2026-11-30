import { ConfigService } from "@nestjs/config";
import type { RequestContext } from "../../src/common/http";
import type { AuthUser } from "../../src/common/auth-user";
import { AccessScope } from "../../src/common/access-scope";
import { UsersService } from "../../src/modules/users/users.module";
import { CandidatesService } from "../../src/modules/candidates/candidates.module";
import { AnalyticsController } from "../../src/modules/analytics/analytics.module";
import { PERMISSIONS } from "../../src/common/constants/permissions";

function staffActor(overrides: Partial<AuthUser> = {}): RequestContext {
  return {
    requestId: "req-1",
    user: {
      id: "super-admin-1",
      firebaseUid: "admin-local:super-1",
      email: "admin@example.test",
      displayName: "Super Admin",
      providers: [],
      roles: ["SUPER_ADMIN"],
      permissions: new Set([PERMISSIONS.USERS_MANAGE, PERMISSIONS.CANDIDATES_WRITE, PERMISSIONS.ANALYTICS_READ]),
      candidateId: null,
      ...overrides,
    },
  };
}

describe("Admin & Recruiter repair unit guarantees (no database)", () => {
  it("rolls back created Firebase Auth account if PostgreSQL candidate provisioning fails", async () => {
    const db = {
      user: { findFirst: jest.fn().mockResolvedValue(null), findUnique: jest.fn().mockResolvedValue(null) },
      candidate: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn().mockRejectedValue(new Error("db constraint failed")),
    };
    const firebase = {
      configured: true,
      provisionCandidateUser: jest.fn().mockResolvedValue({ uid: "fb-new-uid-1", emailVerified: false, provider: "password", createdInFirebase: true }),
      rollbackCreatedUser: jest.fn().mockResolvedValue(undefined),
    };
    const service = new UsersService(db as never, { record: jest.fn() } as never, undefined, firebase as never);

    await expect(
      service.create(
        {
          displayName: "Fictional Candidate",
          email: "fictional@example.test",
          role: "CANDIDATE",
        },
        staffActor(),
      ),
    ).rejects.toThrow("db constraint failed");

    expect(firebase.provisionCandidateUser).toHaveBeenCalledTimes(1);
    expect(firebase.rollbackCreatedUser).toHaveBeenCalledWith("fb-new-uid-1");
  });

  it("rejects duplicate active email before provisioning in Firebase Auth", async () => {
    const db = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: "existing-u" }) },
    };
    const firebase = { configured: true, provisionCandidateUser: jest.fn() };
    const service = new UsersService(db as never, { record: jest.fn() } as never, undefined, firebase as never);

    await expect(
      service.create({ displayName: "Dup", email: "dup@example.test", role: "CANDIDATE" }, staffActor()),
    ).rejects.toMatchObject({ status: 409 });
    expect(firebase.provisionCandidateUser).not.toHaveBeenCalled();
  });

  it("syncs Firebase disable state on candidate deactivation while skipping local staff admin accounts", async () => {
    const candRow = {
      id: "cand-u-1",
      firebaseUid: "realFirebaseUid12345",
      email: "cand@example.test",
      emailVerified: true,
      displayName: "Cand",
      status: "ACTIVE",
      lastLoginAt: null,
      deletedAt: null,
      createdAt: new Date(),
      roles: [{ role: { code: "CANDIDATE" } }],
      identities: [{ provider: "password" }],
      candidate: { id: "c-1", fullName: "Cand", phone: null, location: null, category: "CSR_FRESHER", applications: [] },
    };
    const userMock = {
      findUnique: jest.fn().mockResolvedValue(candRow),
      update: jest.fn().mockResolvedValue({ ...candRow, status: "DISABLED" }),
    };
    const credMock = { findUnique: jest.fn().mockResolvedValue(null) };
    const sessionMock = { updateMany: jest.fn() };
    const db = {
      user: userMock,
      adminCredential: credMock,
      adminSession: sessionMock,
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn({ user: userMock, adminCredential: credMock, adminSession: sessionMock })),
    };
    const firebase = {
      configured: true,
      setDisabled: jest.fn().mockResolvedValue({ updated: true }),
    };
    const audit = { record: jest.fn() };
    const service = new UsersService(db as never, audit as never, undefined, firebase as never);

    const res = await service.setStatus("cand-u-1", { status: "DISABLED" }, staffActor());
    expect(res.status).toBe("DISABLED");
    expect(firebase.setDisabled).toHaveBeenCalledWith("realFirebaseUid12345", true);

    // Local staff account (non-adminCredential local identity): NEVER calls Firebase Admin SDK
    const staffRow = {
      ...candRow,
      id: "staff-u-2",
      firebaseUid: "admin-local:uuid-2",
      adminCredential: null,
      roles: [{ role: { code: "RECRUITER" } }],
      candidate: null,
    };
    userMock.findUnique.mockResolvedValue(staffRow);
    userMock.update.mockResolvedValue({ ...staffRow, status: "DISABLED" });
    firebase.setDisabled.mockClear();

    const staffRes = await service.setStatus("staff-u-2", { status: "DISABLED" }, staffActor());
    expect(staffRes.status).toBe("DISABLED");
    expect(firebase.setDisabled).not.toHaveBeenCalled();
  });

  it("blocks recruiters without users:manage or candidates:delete from deleting users directly and prevents self-deletion", async () => {
    const db = {
      user: { findUnique: jest.fn() },
      userRole: { count: jest.fn().mockResolvedValue(1) },
      application: { count: jest.fn().mockResolvedValue(0) },
      interviewSession: { count: jest.fn().mockResolvedValue(0) },
      interviewAnswer: { count: jest.fn().mockResolvedValue(0) },
      interviewRecording: { count: jest.fn().mockResolvedValue(0) },
      hrReview: { count: jest.fn().mockResolvedValue(0) },
      assessmentReport: { count: jest.fn().mockResolvedValue(0) },
      hrRemark: { count: jest.fn().mockResolvedValue(0) },
    };
    const service = new UsersService(db as never, { record: jest.fn() } as never);

    const recruiterCtx = staffActor({
      id: "recruiter-1",
      roles: ["RECRUITER"],
      permissions: new Set([PERMISSIONS.CANDIDATES_WRITE]),
    });
    await expect(service.deleteUser("u-1", { confirm: true }, recruiterCtx)).rejects.toMatchObject({ status: 403 });

    db.user.findUnique.mockResolvedValue({
      id: "super-admin-1",
      firebaseUid: "admin-local:super-1",
      email: "admin@example.test",
      emailVerified: true,
      displayName: "Super Admin",
      status: "ACTIVE",
      lastLoginAt: null,
      deletedAt: null,
      createdAt: new Date(),
      roles: [{ role: { code: "SUPER_ADMIN" } }],
      identities: [],
      candidate: null,
    });
    await expect(service.deleteUser("super-admin-1", { confirm: true }, staffActor())).rejects.toMatchObject({ status: 409 });
  });

  it("anonymizes candidate PII while retaining completed interviews/recordings/answers when deleting historical candidate", async () => {
    const candUser = {
      id: "cand-hist-1",
      firebaseUid: "fbHistUid99999",
      email: "history@example.test",
      emailVerified: true,
      displayName: "History Cand",
      status: "ACTIVE",
      lastLoginAt: null,
      deletedAt: null,
      createdAt: new Date(),
      roles: [{ role: { code: "CANDIDATE" } }],
      identities: [{ provider: "password" }],
      candidate: { id: "cand-id-1", fullName: "History Cand", phone: null, location: null, category: "CSR_FRESHER", applications: [] },
    };
    const tx = {
      adminCredential: { findUnique: jest.fn().mockResolvedValue(null) },
      authIdentity: { deleteMany: jest.fn() },
      notification: { deleteMany: jest.fn() },
      user: { update: jest.fn() },
      candidate: { update: jest.fn() },
      application: { deleteMany: jest.fn() },
    };
    const db = {
      user: { findUnique: jest.fn().mockResolvedValue(candUser) },
      userRole: { count: jest.fn().mockResolvedValue(1) },
      application: { count: jest.fn().mockResolvedValue(1) },
      interviewSession: {
        count: jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(1),
      },
      interviewAnswer: { count: jest.fn().mockResolvedValue(3) },
      interviewRecording: { count: jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(0) },
      hrReview: { count: jest.fn().mockResolvedValue(1) },
      assessmentReport: { count: jest.fn().mockResolvedValue(1) },
      hrRemark: { count: jest.fn().mockResolvedValue(0) },
      $transaction: jest.fn(async (fn: (arg: typeof tx) => Promise<unknown>) => fn(tx)),
    };
    const firebase = { deleteUser: jest.fn().mockResolvedValue({ deleted: true }) };
    const audit = { record: jest.fn() };
    const service = new UsersService(db as never, audit as never, undefined, firebase as never);

    const result = await service.deleteUser("cand-hist-1", { confirm: true, reason: "GDPR erasure" }, staffActor());
    expect(result).toMatchObject({ deleted: true, strategy: "anonymize_retain_history", firebaseDeleted: true });
    expect(firebase.deleteUser).toHaveBeenCalledWith("fbHistUid99999");
    expect(tx.user.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ email: null, displayName: "Deleted Account", status: "DISABLED" }) }));
    expect(tx.candidate.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ fullName: "Deleted Candidate", email: null }) }));
    expect(tx.application.deleteMany).not.toHaveBeenCalled();
  });

  it("auto-assigns scoped RECRUITER as assignedRecruiterId in CandidatesService.createCandidate", async () => {
    const tx = {
      candidate: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: "new-cand-1", fullName: "Recruiter Added", email: "rec-cand@example.test", category: "CSR_FRESHER" }),
      },
      application: {
        create: jest.fn().mockResolvedValue({ id: "new-app-1", status: "APPLICATION_RECEIVED" }),
      },
    };
    const db = {
      jobRole: { findUnique: jest.fn().mockResolvedValue({ id: "role-1", track: "CSR_FRESHER", isActive: true }) },
      candidate: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(async (fn) => fn(tx)),
    };
    const scope = new AccessScope(new ConfigService({ RECRUITER_SCOPE: "assigned" } as never));
    const service = new CandidatesService(db as never, { record: jest.fn() } as never, { notifyStaff: jest.fn() } as never, scope);

    await service.createCandidate(
      { fullName: "Recruiter Added", email: "rec-cand@example.test", category: "CSR_FRESHER", jobRoleId: "role-1" },
      staffActor({ id: "recruiter-u-9", roles: ["RECRUITER"], permissions: new Set([PERMISSIONS.CANDIDATES_WRITE]) }),
    );
    expect(tx.application.create.mock.calls[0][0].data.assignedRecruiterId).toBe("recruiter-u-9");
  });

  it("scopes AnalyticsController.summary by assignedRecruiterId for RECRUITER and hides user counts without users:manage", async () => {
    const db = {
      candidate: { count: jest.fn().mockResolvedValue(2) },
      application: { count: jest.fn().mockResolvedValue(2) },
      interviewSession: { count: jest.fn().mockResolvedValue(1) },
      hrReview: { count: jest.fn().mockResolvedValue(1) },
      interviewRecording: { count: jest.fn().mockResolvedValue(1) },
      user: { count: jest.fn().mockResolvedValue(99) },
    };
    const scope = new AccessScope(new ConfigService({ RECRUITER_SCOPE: "assigned" } as never));
    const controller = new AnalyticsController(db as never, { get: () => "development" } as never, scope);

    const summary = await controller.summary(
      staffActor({ id: "rec-scope-1", roles: ["RECRUITER"], permissions: new Set([PERMISSIONS.ANALYTICS_READ]) }),
    );
    expect(summary).not.toHaveProperty("users");
    expect(db.user.count).not.toHaveBeenCalled();
    expect(db.application.count.mock.calls[0][0].where).toMatchObject({ assignedRecruiterId: "rec-scope-1" });
    expect(db.interviewRecording.count.mock.calls[0][0].where).toMatchObject({ session: { application: { assignedRecruiterId: "rec-scope-1" } } });
  });
});

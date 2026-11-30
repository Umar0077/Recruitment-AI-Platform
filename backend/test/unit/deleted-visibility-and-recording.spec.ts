import { ConfigService } from "@nestjs/config";
import { EnvironmentVariables } from "../../src/config/env.validation";
import { InterviewsService } from "../../src/modules/interviews/interviews.service";
import { AccessScope } from "../../src/common/access-scope";
import { PERMISSIONS } from "../../src/common/constants/permissions";

describe("Deleted candidate visibility & mandatory recording guards", () => {
  const makeScope = () => new AccessScope(new ConfigService(new EnvironmentVariables()));

  it("filters deleted candidates out of active interviews and blocks archived view for recruiters", async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: "iv-arch-1",
        status: "SUBMITTED",
        candidate: { id: "c-1", fullName: "Real Name", email: "real@example.com", category: "CSR_FRESHER", isSample: false, deletedAt: new Date("2026-11-25T00:00:00Z") },
      },
    ]);
    const count = jest.fn().mockResolvedValue(1);
    const prisma = {
      interviewSession: { findMany, count },
      $transaction: (ops: Promise<unknown>[]) => Promise.all(ops),
    };
    const svc = new InterviewsService(
      prisma as never,
      new ConfigService(new EnvironmentVariables()),
      {} as never,
      {} as never,
      makeScope(),
    );

    const recruiter = { id: "rec-1", roles: ["RECRUITER" as const], permissions: new Set([PERMISSIONS.INTERVIEWS_READ]) };
    await svc.list({ sortBy: "createdAt", sortDir: "desc" } as never, recruiter as never);
    expect(findMany.mock.calls[0][0].where.candidate).toEqual({ deletedAt: null });

    await expect(
      svc.list({ archived: true, sortBy: "createdAt", sortDir: "desc" } as never, recruiter as never),
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });

    const manager = { id: "hr-1", roles: ["HR_MANAGER" as const], permissions: new Set([PERMISSIONS.INTERVIEWS_READ]) };
    const archivedResult = await svc.list({ archived: true, sortBy: "createdAt", sortDir: "desc" } as never, manager as never);
    expect(findMany.mock.calls[1][0].where.candidate).toEqual({ deletedAt: { not: null } });
    expect(archivedResult.rows[0].candidate.fullName).toBe("Deleted Candidate (Archived)");
    expect(archivedResult.rows[0].candidate.email).toBeNull();
  });

  it("blocks starting an interview when consent was withdrawn or alternative requested", async () => {
    const env = { ...new EnvironmentVariables(), RECORDING_ENABLED: true, RECORDING_UPLOAD_ENABLED: true };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: "iv-1",
          status: "PENDING",
          candidate_id: "c-1",
          application_id: "app-1",
          expires_at: new Date(Date.now() + 60_000),
          completed_at: null,
          full_name: "Fictional Candidate",
        },
      ]),
      interviewConsent: {
        findFirst: jest.fn().mockResolvedValue({
          id: "con-1",
          withdrawnAt: new Date(),
          alternativeRequestedAt: new Date(),
          microphoneGranted: false,
          screenGranted: false,
          cameraGranted: false,
        }),
      },
    };
    const prisma = { $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) };
    const svc = new InterviewsService(
      prisma as never,
      new ConfigService(env),
      {} as never,
      {} as never,
      makeScope(),
    );

    await expect(
      svc.start("iv-1", { user: { id: "u-1", candidateId: "c-1", roles: ["CANDIDATE"], permissions: new Set([PERMISSIONS.INTERVIEWS_TAKE]) }, requestId: "req-1" } as never, true),
    ).rejects.toMatchObject({ status: 409 });
  });
});

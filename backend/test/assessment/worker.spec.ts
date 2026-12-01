import { ConfigService } from "@nestjs/config";
import { AssessmentService } from "../../src/modules/assessment/assessment.service";
import { EnvironmentVariables } from "../../src/config/env.validation";
import type { PrismaService } from "../../src/database/prisma.service";
import type { OpenRouterService } from "../../src/modules/assessment/openrouter.service";

describe("durable assessment queue (mocked database)", () => {
  function fixture() {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: "report" }]), assessmentReport: { update: jest.fn().mockResolvedValue({ id: "report" }) } };
    const db = { $transaction: jest.fn(async fn => fn(tx)), assessmentReport: { updateMany: jest.fn(), findUnique: jest.fn() } };
    const service = new AssessmentService(db as unknown as PrismaService, {} as OpenRouterService, new ConfigService<EnvironmentVariables, true>(new EnvironmentVariables()));
    return { db, tx, service };
  }
  it("claims a durable row then processes it", async () => {
    const { service, tx } = fixture(); const process = jest.spyOn(service, "process").mockResolvedValue();
    await service.runOnce(); expect(tx.assessmentReport.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "PROCESSING" }) })); expect(process).toHaveBeenCalledWith("report");
  });
  it("does not claim twice during overlapping drains", async () => {
    const { service, db } = fixture(); jest.spyOn(service, "process").mockResolvedValue();
    await Promise.all([service.runOnce(), service.runOnce()]); expect(db.$transaction).toHaveBeenCalledTimes(1);
  });
  it("releases the drain guard after a transaction failure", async () => {
    const { service, db } = fixture(); jest.spyOn(service, "process").mockResolvedValue();
    db.$transaction.mockRejectedValueOnce(new Error("database unavailable"));
    await expect(service.runOnce()).rejects.toThrow(); await service.runOnce(); expect(db.$transaction).toHaveBeenCalledTimes(2);
  });
  it("queues manual retries without running the LLM in the HTTP request", async () => {
    const { service, db } = fixture(); const process = jest.spyOn(service, "process").mockResolvedValue();
    await service.triggerReport("report"); expect(process).not.toHaveBeenCalled();
    expect(db.assessmentReport.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: { in: ["PENDING", "FAILED"] } }), data: expect.objectContaining({ status: "PENDING" }) }));
  });
  it("turns stale processing into an explicit actionable failure", async () => {
    const { service, db } = fixture(); jest.spyOn(service, "process").mockResolvedValue(); await service.runOnce();
    expect(db.assessmentReport.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ failureReason: "WORKER_INTERRUPTED", status: "FAILED" }) }));
  });
});

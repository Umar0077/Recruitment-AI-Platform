import { QuestionSetsService } from "../../src/modules/question-sets/question-sets.module";

it("re-reads publication state after acquiring the per-set transaction lock", async () => {
  const order: string[] = [];
  const tx = {
    $executeRaw: jest.fn(async () => { order.push("lock"); return []; }),
    questionSetVersion: {
      findUniqueOrThrow: jest.fn(async () => { order.push("read"); return { id: "v", status: "PUBLISHED", questions: [{}], questionSet: {} }; }),
      update: jest.fn(),
    },
  };
  const db = { questionSetVersion: { findUnique: jest.fn().mockResolvedValue({ id: "v", questionSetId: "s" }) }, $transaction: jest.fn((f: (t: unknown) => unknown) => f(tx)) };
  const service = new QuestionSetsService(db as never, {} as never);
  await expect(service.publish("QA-V2", {} as never)).rejects.toMatchObject({ status: 409 });
  expect(order).toEqual(["lock", "read"]);
  expect(tx.questionSetVersion.update).not.toHaveBeenCalled();
});

it("rejects a stale draft edit when publication completed before the edit lock", async () => {
  const tx = { $executeRaw: jest.fn().mockResolvedValue([]), questionSetVersion: { findUniqueOrThrow: jest.fn().mockResolvedValue({ status: "PUBLISHED" }) }, question: { deleteMany: jest.fn() } };
  const db = { questionSetVersion: { findUnique: jest.fn().mockResolvedValue({ id: "v", questionSetId: "s", status: "DRAFT" }) }, $transaction: jest.fn((f: (t: unknown) => unknown) => f(tx)) };
  const service = new QuestionSetsService(db as never, {} as never);
  await expect(service.updateDraft("QA-V1", { questions: [] }, {} as never)).rejects.toMatchObject({ status: 409 });
  expect(tx.question.deleteMany).not.toHaveBeenCalled();
});

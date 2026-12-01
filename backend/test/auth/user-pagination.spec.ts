import { UsersService } from "../../src/modules/users/users.module";

it("applies staff membership before pagination and to the total count", async () => {
  const user = { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(4) };
  const db = { user, $transaction: jest.fn((queries: Promise<unknown>[]) => Promise.all(queries)) };
  const service = new UsersService(db as never, {} as never);
  await service.list({ page: 2, limit: 12, sortDir: "desc", search: "QA", staffOnly: true });
  const query = user.findMany.mock.calls[0][0];
  expect(query).toMatchObject({ skip: 12, take: 12, where: { deletedAt: null, AND: [{ roles: { some: { role: { code: { in: ["SUPER_ADMIN", "HR_MANAGER", "RECRUITER", "REVIEWER"] } } } } }] } });
  expect(user.count).toHaveBeenCalledWith({ where: query.where });
});

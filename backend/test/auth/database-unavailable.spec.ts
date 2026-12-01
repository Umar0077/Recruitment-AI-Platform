import { ArgumentsHost } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AllExceptionsFilter } from '../../src/common/http';

describe('database outage response', () => {
  it.each(['P1001', 'P1002', 'P1017', 'P2024'])('maps %s to a retryable safe 503', code => {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({json});
    const host = {switchToHttp: () => ({getResponse: () => ({status}), getRequest: () => ({id:'fixture-request'})})} as unknown as ArgumentsHost;
    new AllExceptionsFilter().catch(new Prisma.PrismaClientKnownRequestError('private database details', {code,clientVersion:'test'}), host);
    expect(status).toHaveBeenCalledWith(503);
    expect(json.mock.calls[0][0].error.code).toBe('DATABASE_UNAVAILABLE');
    expect(JSON.stringify(json.mock.calls[0][0])).not.toContain('private database details');
  });
});

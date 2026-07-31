import { ExecutionContext } from '@nestjs/common';
import { firstValueFrom, of } from 'rxjs';
import { ResponseInterceptor } from './response.interceptor';

describe('ResponseInterceptor', () => {
  const interceptor = new ResponseInterceptor();
  const context = {} as ExecutionContext;

  async function intercept(value: unknown) {
    return firstValueFrom(
      interceptor.intercept(context, {
        handle: () => of(value),
      }),
    );
  }

  it('wraps a plain object', async () => {
    await expect(intercept({ status: 'ok' as const })).resolves.toEqual({
      isSuccess: true,
      message: 'Success',
      data: { status: 'ok' },
      error: null,
    });
  });

  it('extracts a message and wraps the remaining object', async () => {
    const result = { token: 'jwt-token', message: 'Login successful' };

    await expect(intercept(result)).resolves.toEqual({
      isSuccess: true,
      message: 'Login successful',
      data: { token: 'jwt-token' },
      error: null,
    });
    expect(result).toEqual({
      token: 'jwt-token',
      message: 'Login successful',
    });
  });

  it('wraps arrays without changing them', async () => {
    const result = [{ id: 'one' }, { id: 'two' }];

    await expect(intercept(result)).resolves.toEqual({
      isSuccess: true,
      message: 'Success',
      data: result,
      error: null,
    });
  });

  it.each([
    ['string', 'ready'],
    ['number', 42],
    ['boolean', true],
  ])('wraps a %s primitive', async (_type, value) => {
    await expect(intercept(value)).resolves.toEqual({
      isSuccess: true,
      message: 'Success',
      data: value,
      error: null,
    });
  });

  it('represents an empty result as null', async () => {
    await expect(intercept(undefined)).resolves.toEqual({
      isSuccess: true,
      message: 'Success',
      data: null,
      error: null,
    });
  });

  it('preserves paginated data', async () => {
    const result = {
      data: [{ id: 'task-id' }],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    };

    await expect(intercept(result)).resolves.toEqual({
      isSuccess: true,
      message: 'Success',
      data: result,
      error: null,
    });
  });
});

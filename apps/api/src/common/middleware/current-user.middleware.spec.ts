import { HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { NextFunction, Request, Response } from 'express';
import { CurrentUserMiddleware } from './current-user.middleware';

describe('CurrentUserMiddleware', () => {
  const verifyAsync = jest.fn();
  const getOrThrow = jest.fn().mockReturnValue('jwt-secret');
  const jwtService = { verifyAsync } as unknown as JwtService;
  const configService = { getOrThrow } as unknown as ConfigService;
  const middleware = new CurrentUserMiddleware(jwtService, configService);
  const response = {} as Response;
  let next: jest.MockedFunction<NextFunction>;

  beforeEach(() => {
    jest.clearAllMocks();
    next = jest.fn();
  });

  function request(authorization?: string): Request {
    return {
      headers: authorization ? { authorization } : {},
    } as Request;
  }

  it('continues anonymously when the header is missing', async () => {
    await middleware.use(request(), response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(verifyAsync).not.toHaveBeenCalled();
  });

  it.each(['Basic credentials', 'Bearer', 'Malformed'])(
    'continues anonymously for malformed header %s',
    async (authorization) => {
      await middleware.use(request(authorization), response, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(verifyAsync).not.toHaveBeenCalled();
    },
  );

  it('attaches a verified JWT payload', async () => {
    const payload = { sub: 'user-id', email: 'member@example.com' };
    verifyAsync.mockResolvedValue(payload);
    const currentRequest = request('Bearer valid-token');

    await middleware.use(currentRequest, response, next);

    expect(verifyAsync).toHaveBeenCalledWith('valid-token', {
      secret: 'jwt-secret',
    });
    expect(currentRequest.user).toEqual(payload);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['invalid', new Error('invalid signature')],
    ['expired', new Error('jwt expired')],
  ])('rejects an %s token', async (_type, error) => {
    verifyAsync.mockRejectedValue(error);

    await expect(
      middleware.use(request('Bearer bad-token'), response, next),
    ).rejects.toMatchObject({
      response: {
        isSuccess: false,
        message: 'Invalid or expired token',
        data: null,
        error: { code: 'INVALID_TOKEN' },
      },
      status: 401,
    } satisfies Partial<HttpException>);
    expect(next).not.toHaveBeenCalled();
  });
});

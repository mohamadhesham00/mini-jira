import {
  ArgumentsHost,
  BadRequestException,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';
import { ApiResponseUtil } from '../utils/api-response.util';
import { AllExceptionsFilter } from './all-exceptions.filter';

describe('AllExceptionsFilter', () => {
  const status = jest.fn<(statusCode: number) => Response>();
  const json = jest.fn<(body: unknown) => Response>();
  const response = { status, json } as unknown as Response;
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
    }),
  } as ArgumentsHost;
  let loggerError: jest.SpyInstance;
  let responseBody: unknown;

  beforeEach(() => {
    jest.clearAllMocks();
    responseBody = undefined;
    status.mockReturnValue(response);
    json.mockImplementation((body) => {
      responseBody = body;
      return response;
    });
    loggerError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    loggerError.mockRestore();
  });

  function body(): unknown {
    return responseBody;
  }

  it('uses the first class-validator message', () => {
    new AllExceptionsFilter().catch(
      new BadRequestException({
        statusCode: 400,
        message: ['title must be a string', 'title should not be empty'],
        error: 'Bad Request',
      }),
      host,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(body()).toEqual({
      isSuccess: false,
      message: 'title must be a string',
      data: null,
      error: { code: 'BAD_REQUEST' },
    });
    expect(loggerError).not.toHaveBeenCalled();
  });

  it('preserves explicit application error codes and details', () => {
    let exception: HttpException | undefined;
    try {
      ApiResponseUtil.throwError(
        'Project access denied',
        'PROJECT_ACCESS_DENIED',
        HttpStatus.FORBIDDEN,
        { projectId: 'project-id' },
      );
    } catch (error) {
      exception = error as HttpException;
    }

    new AllExceptionsFilter().catch(exception, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
    expect(body()).toEqual({
      isSuccess: false,
      message: 'Project access denied',
      data: null,
      error: {
        code: 'PROJECT_ACCESS_DENIED',
        details: { projectId: 'project-id' },
      },
    });
  });

  it('maps Prisma unique constraint errors', () => {
    const exception = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      {
        code: 'P2002',
        clientVersion: '6.19.3',
        meta: { target: ['email'] },
      },
    );

    new AllExceptionsFilter().catch(exception, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(body()).toEqual({
      isSuccess: false,
      message: 'A record with these values already exists',
      data: null,
      error: {
        code: 'RECORD_ALREADY_EXISTS',
        details: { target: ['email'] },
      },
    });
  });

  it('maps Prisma missing-record errors', () => {
    const exception = new Prisma.PrismaClientKnownRequestError(
      'Record not found',
      {
        code: 'P2025',
        clientVersion: '6.19.3',
      },
    );

    new AllExceptionsFilter().catch(exception, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(body()).toEqual({
      isSuccess: false,
      message: 'Record not found',
      data: null,
      error: { code: 'RECORD_NOT_FOUND' },
    });
  });

  it('hides and logs unexpected errors', () => {
    const exception = new Error('database password leaked');

    new AllExceptionsFilter().catch(exception, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(body()).toEqual({
      isSuccess: false,
      message: 'Internal server error',
      data: null,
      error: { code: 'INTERNAL_SERVER_ERROR' },
    });
    expect(loggerError).toHaveBeenCalledTimes(1);
  });
});

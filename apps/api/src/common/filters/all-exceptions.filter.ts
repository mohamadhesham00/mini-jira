import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';
import { ApiResponse } from '../interfaces/api-response.interface';
import { ApiResponseUtil } from '../utils/api-response.util';

interface ErrorEnvelope {
  isSuccess?: boolean;
  message?: string | string[];
  error?: {
    code?: string;
    details?: unknown;
  } | null;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const { status, body } = this.normalizeException(exception);

    if (status >= Number(HttpStatus.INTERNAL_SERVER_ERROR)) {
      this.logger.error(
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.status(status).json(body);
  }

  private normalizeException(exception: unknown): {
    status: number;
    body: ApiResponse<never>;
  } {
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return this.normalizePrismaException(exception);
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();
      if (typeof response === 'string') {
        return {
          status,
          body: ApiResponseUtil.error(response, this.codeFromStatus(status)),
        };
      }

      const envelope = response as ErrorEnvelope;
      if (envelope.isSuccess === false && envelope.error) {
        return {
          status,
          body: envelope as ApiResponse<never>,
        };
      }

      const message = Array.isArray(envelope.message)
        ? envelope.message[0]
        : (envelope.message ?? exception.message);

      return {
        status,
        body: ApiResponseUtil.error(
          message,
          envelope.error?.code ?? this.codeFromStatus(status),
          envelope.error?.details,
        ),
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: ApiResponseUtil.error(
        'Internal server error',
        'INTERNAL_SERVER_ERROR',
      ),
    };
  }

  private normalizePrismaException(
    exception: Prisma.PrismaClientKnownRequestError,
  ): { status: number; body: ApiResponse<never> } {
    if (exception.code === 'P2002') {
      return {
        status: HttpStatus.CONFLICT,
        body: ApiResponseUtil.error(
          'A record with these values already exists',
          'RECORD_ALREADY_EXISTS',
          { target: exception.meta?.target },
        ),
      };
    }

    if (exception.code === 'P2025') {
      return {
        status: HttpStatus.NOT_FOUND,
        body: ApiResponseUtil.error('Record not found', 'RECORD_NOT_FOUND'),
      };
    }

    return {
      status: HttpStatus.BAD_REQUEST,
      body: ApiResponseUtil.error('Database request failed', 'DATABASE_ERROR'),
    };
  }

  private codeFromStatus(status: number): string {
    return (
      HttpStatus[status]?.toString().toUpperCase() ?? 'HTTP_ERROR'
    ).replaceAll(' ', '_');
  }
}

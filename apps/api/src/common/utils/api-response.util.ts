import { HttpException, HttpStatus } from '@nestjs/common';
import { ApiError, ApiResponse } from '../interfaces/api-response.interface';

export class ApiResponseUtil {
  static success<T>(data: T, message = 'Success'): ApiResponse<T> {
    return {
      isSuccess: true,
      message,
      data,
      error: null,
    };
  }

  static error(
    message: string,
    code = 'INTERNAL_ERROR',
    details?: unknown,
  ): ApiResponse<never> {
    const error: ApiError = { code };
    if (details !== undefined) {
      error.details = details;
    }

    return {
      isSuccess: false,
      message,
      data: null,
      error,
    };
  }

  static throwError(
    message: string,
    code = 'INTERNAL_ERROR',
    status = HttpStatus.INTERNAL_SERVER_ERROR,
    details?: unknown,
  ): never {
    throw new HttpException(
      ApiResponseUtil.error(message, code, details),
      status,
    );
  }
}

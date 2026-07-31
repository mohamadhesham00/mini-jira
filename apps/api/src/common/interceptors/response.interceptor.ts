import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { ApiResponse } from '../interfaces/api-response.interface';
import { ApiResponseUtil } from '../utils/api-response.util';

@Injectable()
export class ResponseInterceptor implements NestInterceptor<
  unknown,
  ApiResponse<unknown>
> {
  intercept(
    _context: ExecutionContext,
    next: CallHandler<unknown>,
  ): Observable<ApiResponse<unknown>> {
    return next.handle().pipe(
      map((result) => {
        if (this.hasMessage(result)) {
          const { message, ...data } = result;
          return ApiResponseUtil.success(data, message);
        }

        return ApiResponseUtil.success(result ?? null);
      }),
    );
  }

  private hasMessage(
    value: unknown,
  ): value is Record<string, unknown> & { message: string } {
    return (
      typeof value === 'object' &&
      value !== null &&
      !Array.isArray(value) &&
      'message' in value &&
      typeof value.message === 'string'
    );
  }
}

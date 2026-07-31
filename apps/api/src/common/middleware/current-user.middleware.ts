import { HttpStatus, Injectable, NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { NextFunction, Request, Response } from 'express';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { ApiResponseUtil } from '../utils/api-response.util';

@Injectable()
export class CurrentUserMiddleware implements NestMiddleware {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async use(
    request: Request,
    _response: Response,
    next: NextFunction,
  ): Promise<void> {
    const authorization = request.headers.authorization;
    // Public endpoints remain accessible when no credentials are supplied.
    // AuthGuard, not this middleware, decides whether a route requires a user.
    if (!authorization) {
      next();
      return;
    }

    const [scheme, token] = authorization.split(' ');
    if (scheme !== 'Bearer' || !token) {
      next();
      return;
    }

    try {
      // Attach only the verified JWT identity. Services load fresh database
      // state explicitly when an endpoint needs more than the user's identity.
      request.user = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.configService.getOrThrow<string>('jwt.secret'),
      });
      next();
    } catch {
      ApiResponseUtil.throwError(
        'Invalid or expired token',
        'INVALID_TOKEN',
        HttpStatus.UNAUTHORIZED,
      );
    }
  }
}

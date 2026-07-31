import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PASSWORD_HASHER } from '../../common/security/password-hasher.interface';
import type { PasswordHasher } from '../../common/security/password-hasher.interface';
import { ApiResponseUtil } from '../../common/utils/api-response.util';
import { JwtPayload } from '../../common/interfaces/jwt-payload.interface';
import { UserResponseDto } from '../users/dto/user-response.dto';
import { UsersService } from '../users/users.service';
import { AuthResponseDto } from './dto/auth-response.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: PasswordHasher,
  ) {}

  // ── Authentication flows ───────────────────────────────────────────────────

  async register(data: RegisterDto): Promise<AuthResponseDto> {
    const existingUser = await this.usersService.findByEmail(data.email);
    if (existingUser) {
      ApiResponseUtil.throwError(
        'An account with this email already exists',
        'EMAIL_IN_USE',
        HttpStatus.CONFLICT,
      );
    }

    const passwordHash = await this.passwordHasher.hash(data.password);
    const user = await this.usersService.create({
      name: data.name,
      email: data.email,
      passwordHash,
    });

    return {
      token: await this.signToken(user.id, user.email),
      user,
    };
  }

  async login(email: string, password: string): Promise<AuthResponseDto> {
    const user = await this.usersService.findByEmail(email);
    const passwordMatches = await this.passwordHasher.verify(
      password,
      user?.passwordHash,
    );

    if (!user || !passwordMatches) {
      ApiResponseUtil.throwError(
        'Invalid email or password',
        'INVALID_CREDENTIALS',
        HttpStatus.UNAUTHORIZED,
      );
    }

    return {
      token: await this.signToken(user.id, user.email),
      user: this.toPublicUser(user),
    };
  }

  async getCurrentUser(userId: string): Promise<UserResponseDto> {
    const user = await this.usersService.findPublicById(userId);
    if (!user) {
      ApiResponseUtil.throwError(
        'User not found',
        'USER_NOT_FOUND',
        HttpStatus.NOT_FOUND,
      );
    }

    return user;
  }

  // ── Token and response helpers ─────────────────────────────────────────────

  private signToken(userId: string, email: string): Promise<string> {
    const payload: JwtPayload = { sub: userId, email };
    return this.jwtService.signAsync(payload);
  }

  private toPublicUser(user: {
    id: string;
    name: string;
    email: string;
    createdAt: Date;
  }): UserResponseDto {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    };
  }
}

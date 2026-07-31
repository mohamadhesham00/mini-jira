import { HttpException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import { PasswordHasher } from '../../common/security/password-hasher.interface';
import { CreateUserData, UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const findByEmail = jest.fn();
  const findPublicById = jest.fn();
  const create = jest.fn();
  const signAsync = jest.fn();
  const hash = jest.fn();
  const verify = jest.fn();
  const usersService = {
    findByEmail,
    findPublicById,
    create,
  } as unknown as jest.Mocked<UsersService>;
  const jwtService = {
    signAsync,
  } as unknown as jest.Mocked<JwtService>;
  const passwordHasher = {
    hash,
    verify,
  } as jest.Mocked<PasswordHasher>;
  const service = new AuthService(usersService, jwtService, passwordHasher);
  const publicUser = {
    id: '6a1c6f2d-bd96-478c-833c-3851ad9153af',
    name: 'Mona Hassan',
    email: 'mona@example.com',
    createdAt: new Date('2026-07-31T08:00:00.000Z'),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    signAsync.mockResolvedValue('signed-jwt');
    hash.mockResolvedValue('hashed-password');
  });

  it('registers a user with a password hash and JWT', async () => {
    findByEmail.mockResolvedValue(null);
    create.mockImplementation((data: CreateUserData) => {
      expect(data.passwordHash).toBe('hashed-password');
      return Promise.resolve(publicUser);
    });

    await expect(
      service.register({
        name: 'Mona Hassan',
        email: 'mona@example.com',
        password: 'StrongPass1',
      }),
    ).resolves.toEqual({
      token: 'signed-jwt',
      user: publicUser,
    });
    expect(signAsync).toHaveBeenCalledWith({
      sub: publicUser.id,
      email: publicUser.email,
    });
    expect(hash).toHaveBeenCalledWith('StrongPass1');
  });

  it('rejects an email that is already registered', async () => {
    findByEmail.mockResolvedValue({
      ...publicUser,
      passwordHash: 'hash',
      updatedAt: publicUser.createdAt,
    });

    await expect(
      service.register({
        name: 'Mona Hassan',
        email: 'mona@example.com',
        password: 'StrongPass1',
      }),
    ).rejects.toMatchObject({
      status: 409,
      response: {
        error: { code: 'EMAIL_IN_USE' },
      },
    } satisfies Partial<HttpException>);
    expect(create).not.toHaveBeenCalled();
  });

  it('logs in with valid credentials without returning password data', async () => {
    const user: User = {
      ...publicUser,
      passwordHash: 'stored-password-hash',
      updatedAt: publicUser.createdAt,
    };
    findByEmail.mockResolvedValue(user);
    verify.mockResolvedValue(true);

    await expect(
      service.login('mona@example.com', 'StrongPass1'),
    ).resolves.toEqual({
      token: 'signed-jwt',
      user: publicUser,
    });
    expect(verify).toHaveBeenCalledWith('StrongPass1', 'stored-password-hash');
  });

  it('uses the same public error for unknown emails and wrong passwords', async () => {
    findByEmail.mockResolvedValue(null);
    verify.mockResolvedValue(false);

    await expect(
      service.login('unknown@example.com', 'WrongPass1'),
    ).rejects.toMatchObject({
      status: 401,
      response: {
        message: 'Invalid email or password',
        error: { code: 'INVALID_CREDENTIALS' },
      },
    } satisfies Partial<HttpException>);
    expect(verify).toHaveBeenCalledWith('WrongPass1', undefined);
  });

  it('returns the current public user', async () => {
    findPublicById.mockResolvedValue(publicUser);

    await expect(service.getCurrentUser(publicUser.id)).resolves.toEqual(
      publicUser,
    );
  });

  it('rejects a missing current user', async () => {
    findPublicById.mockResolvedValue(null);

    await expect(
      service.getCurrentUser('missing-user-id'),
    ).rejects.toMatchObject({
      status: 404,
      response: {
        error: { code: 'USER_NOT_FOUND' },
      },
    } satisfies Partial<HttpException>);
  });
});

import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PasswordHasher } from './password-hasher.interface';

const BCRYPT_ROUNDS = 12;
const DUMMY_PASSWORD_HASH =
  '$2b$12$rEMW3fRra4a0OQpEM6C/JOJTMatMTUSL6oY5a8zbIy0FUUSg0FsDm';

@Injectable()
export class BcryptPasswordHasher implements PasswordHasher {
  hash(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_ROUNDS);
  }

  verify(password: string, passwordHash?: string | null): Promise<boolean> {
    return bcrypt.compare(password, passwordHash ?? DUMMY_PASSWORD_HASH);
  }
}

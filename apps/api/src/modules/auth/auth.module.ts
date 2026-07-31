import { Module } from '@nestjs/common';
import { BcryptPasswordHasher } from '../../common/security/bcrypt-password-hasher.service';
import { PASSWORD_HASHER } from '../../common/security/password-hasher.interface';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    {
      provide: PASSWORD_HASHER,
      useClass: BcryptPasswordHasher,
    },
  ],
})
export class AuthModule {}

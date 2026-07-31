import { ApiProperty } from '@nestjs/swagger';

export class UserResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Mona Hassan' })
  name: string;

  @ApiProperty({ example: 'mona@example.com' })
  email: string;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;
}

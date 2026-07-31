import { ApiProperty } from '@nestjs/swagger';
import { TaskStatus } from '@prisma/client';
import { UserResponseDto } from '../../users/dto/user-response.dto';

export class TaskStatusAuditResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ enum: TaskStatus })
  fromStatus: TaskStatus;

  @ApiProperty({ enum: TaskStatus })
  toStatus: TaskStatus;

  @ApiProperty({ type: UserResponseDto })
  changedBy: UserResponseDto;

  @ApiProperty()
  createdAt: Date;
}

import { TaskPriority, TaskStatus } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserResponseDto } from '../../users/dto/user-response.dto';

export class TaskResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional({ nullable: true })
  description: string | null;

  @ApiProperty({ enum: TaskStatus })
  status: TaskStatus;

  @ApiProperty({ enum: TaskPriority })
  priority: TaskPriority;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  dueDate: Date | null;

  @ApiProperty({ format: 'uuid' })
  projectId: string;

  @ApiProperty({ type: UserResponseDto })
  creator: UserResponseDto;

  @ApiPropertyOptional({ type: UserResponseDto, nullable: true })
  assignee: UserResponseDto | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

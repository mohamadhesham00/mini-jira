import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';
import type { JwtPayload } from '../../common/interfaces/jwt-payload.interface';
import { CreateTaskDto } from './dto/create-task.dto';
import { ListTasksDto } from './dto/list-tasks.dto';
import { TaskResponseDto } from './dto/task-response.dto';
import { TaskStatusAuditResponseDto } from './dto/task-status-audit-response.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TasksService } from './tasks.service';

@ApiTags('Tasks')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('projects/:projectId/tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  // ── Collection operations ──────────────────────────────────────────────────

  @Post()
  @ApiCreatedResponse({ type: TaskResponseDto })
  async create(
    @CurrentUser() user: JwtPayload,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() data: CreateTaskDto,
  ) {
    const task = await this.tasksService.create(projectId, user.sub, data);
    return { ...task, message: 'Task created successfully' };
  }

  @Get()
  @ApiOkResponse({ type: TaskResponseDto, isArray: true })
  findAll(
    @CurrentUser() user: JwtPayload,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Query() query: ListTasksDto,
  ) {
    return this.tasksService.findAll(projectId, user.sub, query);
  }

  // ── Individual task operations ─────────────────────────────────────────────

  @Get(':taskId')
  @ApiOkResponse({ type: TaskResponseDto })
  @ApiNotFoundResponse({ description: 'Task or project not found' })
  findOne(
    @CurrentUser() user: JwtPayload,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
  ) {
    return this.tasksService.findOne(projectId, taskId, user.sub);
  }

  @Get(':taskId/status-audit')
  @ApiOkResponse({ type: TaskStatusAuditResponseDto, isArray: true })
  findStatusAudit(
    @CurrentUser() user: JwtPayload,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
  ) {
    return this.tasksService.findStatusAudit(projectId, taskId, user.sub);
  }

  @Patch(':taskId')
  @ApiOkResponse({ type: TaskResponseDto })
  async update(
    @CurrentUser() user: JwtPayload,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() data: UpdateTaskDto,
  ) {
    const task = await this.tasksService.update(
      projectId,
      taskId,
      user.sub,
      data,
    );
    return { ...task, message: 'Task updated successfully' };
  }

  @Delete(':taskId')
  @ApiOkResponse({ description: 'Task deleted' })
  @ApiForbiddenResponse({
    description: 'Only an admin or task creator can delete',
  })
  async remove(
    @CurrentUser() user: JwtPayload,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
  ) {
    const result = await this.tasksService.remove(projectId, taskId, user.sub);
    return { ...result, message: 'Task deleted successfully' };
  }
}

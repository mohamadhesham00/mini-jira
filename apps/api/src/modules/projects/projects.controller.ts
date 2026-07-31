import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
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
import { AddProjectMemberDto } from './dto/add-project-member.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { ListProjectsDto } from './dto/list-projects.dto';
import {
  ProjectMemberResponseDto,
  ProjectResponseDto,
} from './dto/project-response.dto';
import { UpdateProjectMemberDto } from './dto/update-project-member.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectsService } from './projects.service';

@ApiTags('Projects')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  // ── Project lifecycle ──────────────────────────────────────────────────────

  @Post()
  @ApiCreatedResponse({ type: ProjectResponseDto })
  create(@CurrentUser() user: JwtPayload, @Body() data: CreateProjectDto) {
    return this.projectsService.create(user.sub, data).then((project) => ({
      ...project,
      message: 'Project created successfully',
    }));
  }

  @Get()
  @ApiOkResponse({ type: ProjectResponseDto, isArray: true })
  findAll(@CurrentUser() user: JwtPayload, @Query() query: ListProjectsDto) {
    return this.projectsService.findAll(user.sub, query);
  }

  @Get(':projectId')
  @ApiOkResponse({ type: ProjectResponseDto })
  @ApiNotFoundResponse({ description: 'Project is unavailable to this user' })
  findOne(
    @CurrentUser() user: JwtPayload,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.projectsService.findOne(projectId, user.sub);
  }

  @Patch(':projectId')
  @ApiOkResponse({ type: ProjectResponseDto })
  @ApiForbiddenResponse({ description: 'Project admin access is required' })
  update(
    @CurrentUser() user: JwtPayload,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() data: UpdateProjectDto,
  ) {
    return this.projectsService
      .update(projectId, user.sub, data)
      .then((project) => ({
        ...project,
        message: 'Project updated successfully',
      }));
  }

  @Delete(':projectId')
  @ApiOkResponse({ description: 'Project deleted' })
  @ApiForbiddenResponse({ description: 'Project admin access is required' })
  remove(
    @CurrentUser() user: JwtPayload,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.projectsService.remove(projectId, user.sub).then((result) => ({
      ...result,
      message: 'Project deleted successfully',
    }));
  }

  // ── Membership management ─────────────────────────────────────────────────

  @Get(':projectId/members')
  @ApiOkResponse({ type: ProjectMemberResponseDto, isArray: true })
  findMembers(
    @CurrentUser() user: JwtPayload,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.projectsService.findMembers(projectId, user.sub);
  }

  @Post(':projectId/members')
  @ApiCreatedResponse({ type: ProjectMemberResponseDto })
  @ApiForbiddenResponse({ description: 'Project admin access is required' })
  addMember(
    @CurrentUser() user: JwtPayload,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() data: AddProjectMemberDto,
  ) {
    return this.projectsService
      .addMember(projectId, user.sub, data)
      .then((member) => ({
        ...member,
        message: 'Project member added successfully',
      }));
  }

  @Patch(':projectId/members/:memberId')
  @ApiOkResponse({ type: ProjectMemberResponseDto })
  @ApiForbiddenResponse({ description: 'Project admin access is required' })
  updateMemberRole(
    @CurrentUser() user: JwtPayload,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body() data: UpdateProjectMemberDto,
  ) {
    return this.projectsService
      .updateMemberRole(projectId, user.sub, memberId, data.role)
      .then((member) => ({
        ...member,
        message: 'Member role updated successfully',
      }));
  }

  @Delete(':projectId/members/me')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Current user left the project' })
  leaveProject(
    @CurrentUser() user: JwtPayload,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.projectsService
      .leaveProject(projectId, user.sub)
      .then((result) => ({
        ...result,
        message: 'You left the project successfully',
      }));
  }

  @Delete(':projectId/members/:memberId')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Member removed' })
  @ApiForbiddenResponse({ description: 'Project admin access is required' })
  removeMember(
    @CurrentUser() user: JwtPayload,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ) {
    return this.projectsService
      .removeMember(projectId, user.sub, memberId)
      .then((result) => ({
        ...result,
        message: 'Project member removed successfully',
      }));
  }
}

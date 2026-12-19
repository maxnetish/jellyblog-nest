import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  usersRequestSchema,
  usersResponseSchema,
  type UsersRequest,
  type UsersResponse,
} from 'api-interfaces';
import { AuthGuard } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { UsersService } from './users.service';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  @ApiQuery({ name: 'roles', required: false, isArray: true, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'sort_by', required: false, enum: ['login', 'created_at', 'updated_at'] })
  @ApiQuery({ name: 'sort_dir', required: false, enum: ['asc', 'desc'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiOkResponse({ standardSchema: usersResponseSchema })
  list(@Query({ schema: usersRequestSchema }) query: UsersRequest): Promise<UsersResponse> {
    return this.usersService.list(query);
  }
}

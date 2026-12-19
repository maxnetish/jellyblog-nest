import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import {
  PostsSortKey,
  createPostRequestSchema,
  postResponseSchema,
  postsRequestSchema,
  postsResponseSchema,
  updatePostStatusRequestSchema,
  updatePostVisibilityRequestSchema,
  type CreatePostRequest,
  type PostResponse,
  type PostsRequest,
  type PostsResponse,
  type PostStatus,
  type PostVisibility,
  type UpdatePostStatusRequest,
  type UpdatePostVisibilityRequest,
} from 'api-interfaces';
import { requireActor, requireUser } from '../../common/require-user';
import { AuthGuard } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { PostsService } from './posts.service';

@ApiTags('posts')
@Controller('posts')
@UseGuards(AuthGuard, RolesGuard)
export class PostsController {
  constructor(private readonly posts: PostsService) {}

  @Post()
  @Roles('author', 'admin')
  @ApiCreatedResponse({ standardSchema: postResponseSchema })
  @ApiOkResponse({ standardSchema: postResponseSchema })
  async upsert(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body({ schema: createPostRequestSchema }) body: CreatePostRequest,
  ): Promise<PostResponse> {
    const { post, created } = await this.posts.upsert(requireUser(req), body);
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return post;
  }

  @Get()
  @Roles('author', 'admin')
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'tags', required: false, isArray: true, type: String })
  @ApiQuery({ name: 'status', required: false, isArray: true, enum: ['draft', 'published'] })
  @ApiQuery({ name: 'created_at_from', required: false, type: String })
  @ApiQuery({ name: 'created_at_to', required: false, type: String })
  @ApiQuery({ name: 'sort_by', required: false, enum: PostsSortKey })
  @ApiQuery({ name: 'sort_dir', required: false, enum: ['asc', 'desc'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiOkResponse({ standardSchema: postsResponseSchema })
  list(
    @Req() req: Request,
    @Query({ schema: postsRequestSchema }) query: PostsRequest,
  ): Promise<PostsResponse> {
    return this.posts.list(requireActor(req), query);
  }

  @Get(':id')
  @Roles('author', 'admin')
  @ApiParam({ name: 'id' })
  @ApiOkResponse({ standardSchema: postResponseSchema })
  get(@Req() req: Request, @Param('id') id: string): Promise<PostResponse> {
    return this.posts.get(requireActor(req), id);
  }

  @Patch(':id/status')
  @Roles('author', 'admin')
  @ApiParam({ name: 'id' })
  @ApiOkResponse({ standardSchema: postResponseSchema })
  updateStatus(
    @Req() req: Request,
    @Param('id') id: string,
    @Body({ schema: updatePostStatusRequestSchema }) body: UpdatePostStatusRequest,
  ): Promise<PostResponse> {
    const status: PostStatus = body.status;
    return this.posts.updateStatus(requireActor(req), id, status);
  }

  @Patch(':id/visibility')
  @Roles('author', 'admin')
  @ApiParam({ name: 'id' })
  @ApiOkResponse({ standardSchema: postResponseSchema })
  updateVisibility(
    @Req() req: Request,
    @Param('id') id: string,
    @Body({ schema: updatePostVisibilityRequestSchema }) body: UpdatePostVisibilityRequest,
  ): Promise<PostResponse> {
    const visibility: PostVisibility = body.visibility;
    return this.posts.updateVisibility(requireActor(req), id, visibility);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'id' })
  @ApiNoContentResponse({ description: 'Post deleted' })
  remove(@Param('id') id: string): Promise<void> {
    return this.posts.remove(id);
  }
}

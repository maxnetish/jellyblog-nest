import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  PublicPostsSortKey,
  publicPostsRequestSchema,
  postsResponseSchema,
  tagCountsRequestSchema,
  tagCountsResponseSchema,
  type PublicPostsRequest,
  type PostsResponse,
  type TagCountsRequest,
  type TagCountsResponse,
} from 'api-interfaces';
import { OptionalAuthGuard } from '../auth/auth.guard';
import { PostsService } from './posts.service';

@ApiTags('public-posts')
@Controller('public/posts')
@UseGuards(OptionalAuthGuard)
export class PublicPostsController {
  constructor(private readonly posts: PostsService) {}

  @Get('tags')
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiOkResponse({ standardSchema: tagCountsResponseSchema })
  tagCounts(
    @Req() req: Request,
    @Query({ schema: tagCountsRequestSchema }) query: TagCountsRequest,
  ): Promise<TagCountsResponse> {
    return this.posts.tagCounts(req.user ?? null, query.limit);
  }

  @Get()
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'tags', required: false, isArray: true, type: String })
  @ApiQuery({ name: 'created_at_from', required: false, type: String })
  @ApiQuery({ name: 'created_at_to', required: false, type: String })
  @ApiQuery({ name: 'sort_by', required: false, enum: PublicPostsSortKey })
  @ApiQuery({ name: 'sort_dir', required: false, enum: ['asc', 'desc'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiOkResponse({ standardSchema: postsResponseSchema })
  list(
    @Req() req: Request,
    @Query({ schema: publicPostsRequestSchema }) query: PublicPostsRequest,
  ): Promise<PostsResponse> {
    return this.posts.listPublic(req.user ?? null, query);
  }
}

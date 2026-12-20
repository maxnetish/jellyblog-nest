import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Equal, In, QueryFailedError, Repository, type SelectQueryBuilder } from 'typeorm';
import { Post, PostTag, Tag } from '@jellyblog/database';
import type {
  CreatePostRequest,
  PostResponse,
  PostsRequest,
  PostsResponse,
  PostStatus,
  PostVisibility,
  PublicPostsRequest,
  TagCount,
} from 'api-interfaces';
import { ApiException } from '../../common/api-exception';
import { toPostResponse, toPostSummaryResponse } from './post-mapper';

type Viewer = Express.User | null;

@Injectable()
export class PostsService {
  private static readonly SORT_COLUMNS = {
    created_at: 'p.created_at',
    updated_at: 'p.updated_at',
    author: 'p.author',
    status: 'p.status',
    title: 'p.title',
  } as const;

  constructor(
    @InjectRepository(Post)
    private readonly posts: Repository<Post>,
    @InjectRepository(PostTag)
    private readonly postTags: Repository<PostTag>,
    private readonly dataSource: DataSource,
  ) {
  }

  /** POST /posts: creates a post or updates an existing one owned by the actor. */
  async upsert(
    actorId: string,
    request: CreatePostRequest,
  ): Promise<{ post: PostResponse; created: boolean }> {
    const tags = [...new Set(request.tags ?? [])];
    const attachments = request.attachments ?? [];

    try {
      return await this.dataSource.transaction(async (manager) => {
        const existing = await manager.findOne(Post, {where: {id: request.id}});
        if (existing && existing.ownerId !== actorId) {
          throw new ApiException(403, 'FORBIDDEN', 'forbidden - not post owner');
        }

        const post =
          existing ??
          manager.create(Post, {
            id: request.id,
            ownerId: actorId,
            status: 'draft',
            visibility: 'private',
          });

        post.author = request.author ?? null;
        post.thumbnailUrl = request.thumbnailUrl ?? null;
        post.slug = request.slug;
        post.title = request.title;
        post.annotation = request.annotation ?? null;
        post.content = request.content;
        post.contentType = request.contentType;
        post.attachments = attachments.length ? JSON.stringify(attachments) : null;

        if (request.created_at) {
          post.createdAt = new Date(request.created_at);
        } else if (!existing) {
          post.createdAt = new Date();
        }
        post.updatedAt = request.updated_at ? new Date(request.updated_at) : new Date();

        await manager.save(post);

        if (tags.length) {
          await manager.upsert(Tag, tags.map((name) => (
            {name}
          )), ['name']);
        }
        await manager.delete(PostTag, {postId: post.id});
        if (tags.length) {
          await manager.insert(
            PostTag,
            tags.map((tagName) => (
              {postId: post.id, tagName}
            )),
          );
        }

        return {post: toPostResponse(post, tags), created: !existing};
      });
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (
          error.driverError as { code?: string }
        ).code === '23505'
      ) {
        throw new ApiException(409, 'SLUG_EXISTS', 'slug already exists');
      }
      throw error;
    }
  }

  async get(actor: Express.User, id: string): Promise<PostResponse> {
    return this.respond(await this.findEditable(actor, id));
  }

  async list(actor: Express.User, query: PostsRequest): Promise<PostsResponse> {
    const qb = this.posts.createQueryBuilder('p');
    if (!actor.roles.includes('admin')) {
      qb.andWhere('p.owner_id = :ownerId', {ownerId: actor.id});
    }
    this.applyListFilters(qb, query);
    if (query.status?.length) {
      qb.andWhere('p.status IN (:...status)', {status: query.status});
    }
    return this.runList(qb, query);
  }

  async listPublic(viewer: Viewer, query: PublicPostsRequest): Promise<PostsResponse> {
    const qb = this.posts.createQueryBuilder('p').where(`p.status = 'published'`);
    this.applyVisibilityFilter(qb, viewer);
    this.applyListFilters(qb, query);
    return this.runList(qb, query);
  }

  async getPublic({viewer, slug}: { viewer?: Viewer, slug: string }) {
    const post = await this.posts.findOneBy({slug: Equal(slug)});

    // Если не найдено по такому slug
    if (!post) {
      throw new ApiException(404, 'NOT_FOUND', 'not found');
    }

    // Если не опубликовано
    if (post.status !== 'published') {
      throw new ApiException(404, 'NOT_FOUND', 'not found');
    }

    // Если только для себя и запрашивает не владелец
    if (post.visibility === 'private' && post.ownerId !== viewer?.id) {
      throw new ApiException(404, 'NOT_FOUND', 'not found');
    }

    // Если пост только для зареганных и запрашивает пользак не залогиненный или без ролей
    if (post.visibility === 'registered' && !viewer?.roles?.length) {
      throw new ApiException(404, 'NOT_FOUND', 'not found');
    }

    // Проверки прошли, надо обогатить
    return this.respond(post);
  }

  async updateStatus(actor: Express.User, id: string, status: PostStatus): Promise<PostResponse> {
    const post = await this.findEditable(actor, id);
    post.status = status;
    post.updatedAt = new Date();
    await this.posts.save(post);
    return this.respond(post);
  }

  async updateVisibility(
    actor: Express.User,
    id: string,
    visibility: PostVisibility,
  ): Promise<PostResponse> {
    const post = await this.findEditable(actor, id);
    post.visibility = visibility;
    post.updatedAt = new Date();
    await this.posts.save(post);
    return this.respond(post);
  }

  async remove(id: string): Promise<void> {
    const {affected} = await this.posts.delete({id});
    if (!affected) {
      throw new ApiException(404, 'NOT_FOUND', 'not found');
    }
  }

  async tagCounts(viewer: Viewer, limit: number): Promise<TagCount[]> {
    const qb = this.postTags
      .createQueryBuilder('pt')
      .innerJoin(Post, 'p', 'p.id = pt.post_id')
      .select('MIN(pt.tag_name COLLATE "C")', 'tag')
      .addSelect('COUNT(*)', 'count')
      .where(`p.status = 'published'`)
      .groupBy('lower(pt.tag_name)')
      .orderBy('count', 'DESC')
      .addOrderBy('tag', 'ASC')
      .limit(limit);
    this.applyVisibilityFilter(qb, viewer);

    const rows = await qb.getRawMany<{ tag: string; count: string | number }>();
    return rows.map((row) => (
      {tag: row.tag, count: Number(row.count)}
    ));
  }

  private async findPost(id: string): Promise<Post> {
    const post = await this.posts.findOne({where: {id}});
    if (!post) {
      throw new ApiException(404, 'NOT_FOUND', 'not found');
    }
    return post;
  }

  private async findEditable(actor: Express.User, id: string): Promise<Post> {
    const post = await this.findPost(id);
    if (!actor.roles.includes('admin') && post.ownerId !== actor.id) {
      throw new ApiException(403, 'FORBIDDEN', 'forbidden - not post owner');
    }
    return post;
  }

  private async respond(post: Post): Promise<PostResponse> {
    const tags = await this.loadTags([post.id]);
    return toPostResponse(post, tags.get(post.id) ?? []);
  }

  private applyVisibilityFilter(
    qb: SelectQueryBuilder<Post | PostTag>,
    viewer: Viewer,
  ): void {
    if (viewer) {
      qb.andWhere(
        `(p.visibility IN ('public', 'registered') OR p.owner_id = :viewerId)`,
        {viewerId: viewer.id},
      );
      return;
    }
    qb.andWhere(`p.visibility = 'public'`);
  }

  private applyListFilters(
    qb: ReturnType<Repository<Post>['createQueryBuilder']>,
    query: PostsRequest | PublicPostsRequest,
  ): void {
    if (query.search) {
      qb.andWhere(
        '(p.title ILIKE :search OR p.annotation ILIKE :search OR p.content ILIKE :search)',
        {search: `%${query.search}%`},
      );
    }

    if (query.tags?.length) {
      qb.andWhere(
        `EXISTS (SELECT 1 FROM post_tags pt WHERE pt.post_id = p.id
                 AND lower(pt.tag_name) IN (:...tags))`,
        {tags: query.tags.map((tag) => tag.toLowerCase())},
      );
    }

    if (query.created_at_from) {
      qb.andWhere('p.created_at >= :createdFrom', {
        createdFrom: this.startOfDay(query.created_at_from),
      });
    }

    if (query.created_at_to) {
      qb.andWhere('p.created_at < :createdTo', {
        createdTo: this.nextDay(query.created_at_to),
      });
    }
  }

  private async runList(
    qb: ReturnType<Repository<Post>['createQueryBuilder']>,
    query: PostsRequest | PublicPostsRequest,
  ): Promise<PostsResponse> {
    const [rows, total] = await qb
      .orderBy(
        PostsService.SORT_COLUMNS[query.sort_by],
        query.sort_dir.toUpperCase() as 'ASC' | 'DESC',
        query.sort_by === 'author' ? 'NULLS LAST' : undefined,
      )
      .skip((
        query.page - 1
      ) * query.per_page)
      .take(query.per_page)
      .getManyAndCount();

    const tagsByPost = await this.loadTags(rows.map((post) => post.id));

    return {
      content: rows.map((post) =>
        toPostSummaryResponse(post, tagsByPost.get(post.id) ?? []),
      ),
      pagination: {
        page: query.page,
        per_page: query.per_page,
        total,
        total_pages: Math.ceil(total / query.per_page),
        sort_by: query.sort_by,
        sort_dir: query.sort_dir,
      },
    };
  }

  private async loadTags(postIds: string[]): Promise<Map<string, string[]>> {
    const tagsByPost = new Map<string, string[]>();
    if (!postIds.length) {
      return tagsByPost;
    }
    const links = await this.postTags.find({
      where: {postId: In(postIds)},
      order: {tagName: 'ASC'},
    });
    for (const link of links) {
      const tags = tagsByPost.get(link.postId) ?? [];
      tags.push(link.tagName);
      tagsByPost.set(link.postId, tags);
    }
    return tagsByPost;
  }

  private startOfDay(value: string): Date {
    return new Date(`${value}T00:00:00.000Z`);
  }

  private nextDay(value: string): Date {
    return new Date(this.startOfDay(value).getTime() + 86_400_000);
  }
}

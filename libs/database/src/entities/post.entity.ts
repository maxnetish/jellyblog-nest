import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';

@Entity('posts')
export class Post {
  @PrimaryColumn({ type: 'text' })
  id: string;

  @Index('idx_posts_owner_id')
  @Column({ name: 'owner_id', type: 'text' })
  ownerId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'owner_id' })
  owner: User;

  @Column({ type: 'text', nullable: true })
  author: string | null;

  @Column({ type: 'text', default: 'draft' })
  @Check(`status IN ('draft', 'published')`)
  status: string;

  @Column({ type: 'text', default: 'private' })
  @Check(`visibility IN ('public', 'registered', 'private')`)
  visibility: string;

  @Column({ name: 'thumbnail_url', type: 'text', nullable: true })
  thumbnailUrl: string | null;

  @Column({ type: 'text', unique: true })
  slug: string;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text', nullable: true })
  annotation: string | null;

  @Column({ type: 'text' })
  content: string;

  @Column({ name: 'content_type', type: 'text', default: 'md' })
  @Check(`content_type IN ('html', 'md')`)
  contentType: string;

  @Column({ type: 'text', nullable: true })
  attachments: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

@Entity('tags')
export class Tag {
  @PrimaryColumn({ type: 'text' })
  name: string;
}

@Entity('post_tags')
export class PostTag {
  @PrimaryColumn({ name: 'post_id', type: 'text' })
  postId: string;

  @ManyToOne(() => Post, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'post_id' })
  post: Post;

  @Index('idx_post_tags_tag_name')
  @PrimaryColumn({ name: 'tag_name', type: 'text' })
  tagName: string;

  @ManyToOne(() => Tag, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tag_name' })
  tag: Tag;
}
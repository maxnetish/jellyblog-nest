import 'dotenv/config';
import { DataSource } from 'typeorm';
import { InvitationToken } from './entities/invitation-token.entity';
import { Post, PostTag, Tag } from './entities/post.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { Role, User, UserRole } from './entities/user.entity';
import { UserS3Config } from './entities/user-s3-config.entity';
import { Init1797615958087 } from './migrations/1797615958087-Init';
import { InvitationTokenCascadeDelete1797622321582 } from './migrations/1797622321582-InvitationTokenCascadeDelete';

export const entities = [User, Role, UserRole, RefreshToken, Post, Tag, PostTag, UserS3Config, InvitationToken];

// New migrations must be added to this list explicitly (bundler-safe, no glob)
export const migrations = [Init1797615958087, InvitationTokenCascadeDelete1797622321582];

export const dataSourceOptions = {
  type: 'postgres' as const,
  host: process.env['POSTGRES_HOST'] ?? 'localhost',
  port: Number(process.env['POSTGRES_PORT'] ?? 5432),
  username: process.env['POSTGRES_USER'],
  password: process.env['POSTGRES_PASSWORD'],
  database: process.env['POSTGRES_DB'],
  entities,
  migrations,
  synchronize: false,
};

export default new DataSource(dataSourceOptions);
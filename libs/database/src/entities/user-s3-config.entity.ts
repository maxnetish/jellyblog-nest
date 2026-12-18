import {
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

@Entity('user_s3_configs')
export class UserS3Config {
  @PrimaryColumn({ type: 'text' })
  id: string;

  @Index('idx_user_s3_configs_user_id')
  @Column({ name: 'user_id', type: 'text' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'config_name', type: 'text' })
  configName: string;

  @Column({ name: 's3_access_key', type: 'text' })
  s3AccessKey: string;

  @Column({ name: 's3_access_secret', type: 'text' })
  s3AccessSecret: string;

  @Column({ name: 's3_endpoint', type: 'text', nullable: true })
  s3Endpoint: string | null;

  @Column({ name: 's3_region', type: 'text', nullable: true })
  s3Region: string | null;

  @Column({ name: 's3_bucket', type: 'text' })
  s3Bucket: string;

  @Column({ name: 's3_public_end_point', type: 'text' })
  s3PublicEndPoint: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
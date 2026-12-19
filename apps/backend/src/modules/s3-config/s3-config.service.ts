import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserS3Config } from '@jellyblog/database';
import { nanoid } from 'nanoid';
import type {
  CreateS3ConfigRequest,
  S3ConfigResponse,
  UpdateS3ConfigRequest,
} from 'api-interfaces';
import { ApiException } from '../../common/api-exception';
import { decrypt, deriveKey, encrypt } from './s3-encryption';

@Injectable()
export class S3ConfigService {
  private readonly key = deriveKey(
    process.env.S3_ENCRYPTION_KEY ?? 'default-s3-encryption-key-change-me',
  );

  constructor(
    @InjectRepository(UserS3Config)
    private readonly configs: Repository<UserS3Config>,
  ) {}

  async list(userId: string): Promise<S3ConfigResponse[]> {
    const rows = await this.configs.find({ where: { userId }, order: { createdAt: 'DESC' } });
    return rows.map((config) => this.toResponse(config));
  }

  async get(userId: string, id: string): Promise<S3ConfigResponse> {
    const config = await this.findOwned(userId, id);
    return this.toResponse(config);
  }

  async create(userId: string, request: CreateS3ConfigRequest): Promise<S3ConfigResponse> {
    const saved = await this.configs.save(
      this.configs.create({
        id: nanoid(),
        userId,
        configName: request.config_name,
        s3AccessKey: encrypt(request.s3_access_key, this.key),
        s3AccessSecret: encrypt(request.s3_access_secret, this.key),
        s3Endpoint: request.s3_endpoint ?? null,
        s3Region: request.s3_region ?? null,
        s3Bucket: request.s3_bucket,
        s3PublicEndPoint: request.s3_public_end_point,
      }),
    );
    return this.toResponse(saved);
  }

  async update(
    userId: string,
    id: string,
    request: UpdateS3ConfigRequest,
  ): Promise<S3ConfigResponse> {
    const config = await this.findOwned(userId, id);

    if (request.config_name !== undefined) config.configName = request.config_name;
    if (request.s3_bucket !== undefined) config.s3Bucket = request.s3_bucket;
    if (request.s3_public_end_point !== undefined) {
      config.s3PublicEndPoint = request.s3_public_end_point;
    }
    // null clears the nullable columns, undefined keeps the current value
    if (request.s3_endpoint !== undefined) config.s3Endpoint = request.s3_endpoint;
    if (request.s3_region !== undefined) config.s3Region = request.s3_region;
    if (request.s3_access_key !== undefined) {
      config.s3AccessKey = encrypt(request.s3_access_key, this.key);
    }
    if (request.s3_access_secret !== undefined) {
      config.s3AccessSecret = encrypt(request.s3_access_secret, this.key);
    }

    return this.toResponse(await this.configs.save(config));
  }

  async remove(userId: string, id: string): Promise<void> {
    const { affected } = await this.configs.delete({ id, userId });
    if (!affected) {
      throw new ApiException(404, 'NOT_FOUND', 'not found');
    }
  }

  private async findOwned(userId: string, id: string): Promise<UserS3Config> {
    const config = await this.configs.findOne({ where: { id, userId } });
    if (!config) {
      throw new ApiException(404, 'NOT_FOUND', 'not found');
    }
    return config;
  }

  private toResponse(config: UserS3Config): S3ConfigResponse {
    return {
      id: config.id,
      config_name: config.configName,
      s3_access_key: decrypt(config.s3AccessKey, this.key),
      s3_access_secret: decrypt(config.s3AccessSecret, this.key),
      s3_endpoint: config.s3Endpoint,
      s3_region: config.s3Region,
      s3_bucket: config.s3Bucket,
      s3_public_end_point: config.s3PublicEndPoint,
      created_at: config.createdAt.toISOString(),
      updated_at: config.updatedAt.toISOString(),
    };
  }
}

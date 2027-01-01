import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { RefreshToken } from '@jellyblog/database';
import { hashToken } from './hash-token';

@Injectable()
export class RefreshTokenRepository {
  constructor(
    @InjectRepository(RefreshToken)
    private readonly tokens: Repository<RefreshToken>,
  ) {}

  /** Creates a token, stores only its hash, returns the raw token. */
  async create(userId: string, expiresAt: Date): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.tokens.insert({ tokenHash: hashToken(token), userId, expiresAt });
    return token;
  }

  async findByToken(token: string): Promise<RefreshToken | null> {
    return this.tokens.findOne({ where: { tokenHash: hashToken(token) } });
  }

  async deleteByToken(token: string): Promise<void> {
    await this.tokens.delete({ tokenHash: hashToken(token) });
  }

  async deleteAllForUser(userId: string): Promise<void> {
    await this.tokens.delete({ userId });
  }

  async deleteExpired(): Promise<number> {
    const result = await this.tokens.delete({ expiresAt: LessThan(new Date()) });
    return result.affected ?? 0;
  }
}
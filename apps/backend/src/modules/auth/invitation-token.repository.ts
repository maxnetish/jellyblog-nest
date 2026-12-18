import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InvitationToken } from '@jellyblog/database';
import { hashToken } from './hash-token';

@Injectable()
export class InvitationTokenRepository {
  constructor(
    @InjectRepository(InvitationToken)
    private readonly tokens: Repository<InvitationToken>,
  ) {}

  /** Creates an invitation token, stores only its hash, returns the raw token. */
  async create(createdBy: string, expiresAt: Date): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.tokens.insert({ tokenHash: hashToken(token), createdBy, expiresAt });
    return token;
  }

  async findByToken(token: string): Promise<InvitationToken | null> {
    return this.tokens.findOne({ where: { tokenHash: hashToken(token) } });
  }

  async markAsUsed(token: string, usedByLogin: string): Promise<void> {
    await this.tokens.update(
      { tokenHash: hashToken(token) },
      { usedAt: new Date(), usedByLogin },
    );
  }
}
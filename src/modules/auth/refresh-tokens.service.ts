import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { createHash, randomBytes } from 'crypto';
import { RefreshToken } from './entities/refresh-token.entity';

@Injectable()
export class RefreshTokensService {
  constructor(
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
  ) {}

  private hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  generateRawToken(): string {
    return randomBytes(64).toString('hex');
  }

  async issue(
    userId: string,
    expiresInMs: number,
  ): Promise<{ raw: string; entity: RefreshToken }> {
    const raw = this.generateRawToken();
    const entity = this.refreshTokenRepository.create({
      userId,
      tokenHash: this.hash(raw),
      expiresAt: new Date(Date.now() + expiresInMs),
      revokedAt: null,
      replacedByTokenId: null,
    });
    await this.refreshTokenRepository.save(entity);
    return { raw, entity };
  }

  async findValidByRawToken(raw: string): Promise<RefreshToken | null> {
    return this.refreshTokenRepository.findOne({
      where: { tokenHash: this.hash(raw) },
    });
  }

  async revoke(tokenId: string): Promise<void> {
    await this.refreshTokenRepository.update(tokenId, {
      revokedAt: new Date(),
    });
  }

  async linkReplacement(
    tokenId: string,
    replacedByTokenId: string,
  ): Promise<void> {
    await this.refreshTokenRepository.update(tokenId, {
      revokedAt: new Date(),
      replacedByTokenId,
    });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.refreshTokenRepository.update(
      { userId },
      { revokedAt: new Date() },
    );
  }
}

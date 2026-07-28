import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import * as bcrypt from 'bcrypt';
import { ms } from './ms.util';
import { UsersService } from '../users/users.service';
import { RefreshTokensService } from './refresh-tokens.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { AuthTokensDto } from './dto/auth-tokens.dto';
import { UserDto } from '../users/dto/user.dto';
import {
  EmailAlreadyExistsException,
  InvalidCredentialsException,
  InvalidRefreshTokenException,
  RefreshTokenReusedException,
} from '../../common/exceptions/app.exceptions';
import { User } from '../users/entities/user.entity';
import { JwtPayload } from './strategies/jwt.strategy';
import { AuditEvent } from '../../common/audit/audit-event';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly refreshTokensService: RefreshTokensService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async register(dto: RegisterDto): Promise<AuthTokensDto> {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) {
      throw new EmailAlreadyExistsException();
    }

    const saltRounds =
      this.configService.get<number>('BCRYPT_SALT_ROUNDS') ?? 12;
    const passwordHash = await bcrypt.hash(dto.password, saltRounds);

    const user = await this.usersService.create({
      email: dto.email,
      passwordHash,
      name: dto.name,
      role: dto.role,
    });

    this.eventEmitter.emit(AuditEvent.REGISTER, {
      actorUserId: user.id,
      entityType: 'User',
      entityId: user.id,
      metadata: { email: user.email, role: user.role },
    });

    return this.issueTokens(user);
  }

  async login(dto: LoginDto): Promise<AuthTokensDto> {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      this.eventEmitter.emit(AuditEvent.LOGIN_FAILED, {
        actorUserId: null,
        metadata: { email: dto.email, reason: 'user_not_found' },
      });
      throw new InvalidCredentialsException();
    }

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      this.eventEmitter.emit(AuditEvent.LOGIN_FAILED, {
        actorUserId: user.id,
        metadata: { email: dto.email, reason: 'bad_password' },
      });
      throw new InvalidCredentialsException();
    }

    this.eventEmitter.emit(AuditEvent.LOGIN_SUCCESS, { actorUserId: user.id });
    return this.issueTokens(user);
  }

  async refresh(rawRefreshToken: string): Promise<AuthTokensDto> {
    const existingToken =
      await this.refreshTokensService.findValidByRawToken(rawRefreshToken);

    if (!existingToken) {
      throw new InvalidRefreshTokenException();
    }

    if (existingToken.revokedAt || existingToken.expiresAt < new Date()) {
      if (existingToken.replacedByTokenId) {
        await this.refreshTokensService.revokeAllForUser(existingToken.userId);
        this.eventEmitter.emit(AuditEvent.REFRESH_TOKEN_REUSED, {
          actorUserId: existingToken.userId,
        });
        throw new RefreshTokenReusedException();
      }
      throw new InvalidRefreshTokenException();
    }

    const user = await this.usersService.findById(existingToken.userId);
    if (!user) {
      throw new InvalidRefreshTokenException();
    }

    const refreshExpiresIn =
      this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '7d';
    const { raw, entity } = await this.refreshTokensService.issue(
      user.id,
      ms(refreshExpiresIn),
    );
    await this.refreshTokensService.linkReplacement(
      existingToken.id,
      entity.id,
    );

    const accessToken = this.signAccessToken(user);
    return new AuthTokensDto(accessToken, raw, UserDto.fromEntity(user));
  }

  async logout(userId: string, rawRefreshToken: string): Promise<void> {
    const existingToken =
      await this.refreshTokensService.findValidByRawToken(rawRefreshToken);
    if (existingToken && !existingToken.revokedAt) {
      await this.refreshTokensService.revoke(existingToken.id);
      this.eventEmitter.emit(AuditEvent.LOGOUT, { actorUserId: userId });
    }
  }

  private async issueTokens(user: User): Promise<AuthTokensDto> {
    const refreshExpiresIn =
      this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '7d';
    const accessToken = this.signAccessToken(user);
    const { raw } = await this.refreshTokensService.issue(
      user.id,
      ms(refreshExpiresIn),
    );
    return new AuthTokensDto(accessToken, raw, UserDto.fromEntity(user));
  }

  private signAccessToken(user: User): string {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    return this.jwtService.sign(payload, {
      secret: this.configService.get<string>('JWT_ACCESS_SECRET'),
      expiresIn: Math.floor(
        ms(this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '15m') /
          1000,
      ),
    });
  }
}
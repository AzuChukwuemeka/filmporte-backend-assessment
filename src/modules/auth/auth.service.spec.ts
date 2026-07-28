import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { RefreshTokensService } from './refresh-tokens.service';
import { Role } from '../../common/enums/role.enum';
import {
  EmailAlreadyExistsException,
  InvalidCredentialsException,
  InvalidRefreshTokenException,
  RefreshTokenReusedException,
} from '../../common/exceptions/app.exceptions';
import { User } from '../users/entities/user.entity';
import { AuditEvent } from '../../common/audit/audit-event';

jest.mock('bcrypt');

describe('AuthService', () => {
  let service: AuthService;
  let usersService: jest.Mocked<UsersService>;
  let refreshTokensService: jest.Mocked<RefreshTokensService>;
  let jwtService: jest.Mocked<JwtService>;
  let configService: jest.Mocked<ConfigService>;
  let eventEmitter: jest.Mocked<EventEmitter2>;

  const mockUser: User = {
    id: 'user-1',
    email: 'filmporte-chukwuemeka@example.com',
    passwordHash: 'hashed-password',
    name: 'Jane Doe',
    role: Role.VIEWER,
    createdAt: new Date('2024-01-01T00:00:00.000Z'),
  } as User;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            create: jest.fn(),
          },
        },
        {
          provide: RefreshTokensService,
          useValue: {
            issue: jest.fn(),
            findValidByRawToken: jest.fn(),
            revoke: jest.fn(),
            revokeAllForUser: jest.fn(),
            linkReplacement: jest.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: {
            sign: jest.fn(() => 'signed-access-token'),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              const values: Record<string, string> = {
                JWT_ACCESS_SECRET: 'access-secret',
                JWT_ACCESS_EXPIRES_IN: '15m',
                JWT_REFRESH_EXPIRES_IN: '7d',
              };
              return values[key];
            }),
          },
        },
        {
          provide: EventEmitter2,
          useValue: {
            emit: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    usersService = module.get(UsersService);
    refreshTokensService = module.get(RefreshTokensService);
    jwtService = module.get(JwtService);
    configService = module.get(ConfigService);
    eventEmitter = module.get(EventEmitter2);

    refreshTokensService.issue.mockResolvedValue({
      raw: 'raw-refresh-token',
      entity: { id: 'new-token-2' } as any,
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    const registerDto = {
      email: 'filmporte-chukwuemeka@example.com',
      password: 'Str0ngPassword!',
      name: 'Jane Doe',
      role: Role.VIEWER,
    };

    it('creates a user, issues tokens and emits a register event', async () => {
      usersService.findByEmail.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');
      usersService.create.mockResolvedValue(mockUser);

      const result = await service.register(registerDto);

      expect(usersService.findByEmail).toHaveBeenCalledWith(
        registerDto.email,
      );
      expect(bcrypt.hash).toHaveBeenCalledWith(registerDto.password, 12);
      expect(usersService.create).toHaveBeenCalledWith({
        email: registerDto.email,
        passwordHash: 'hashed-password',
        name: registerDto.name,
        role: registerDto.role,
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        AuditEvent.REGISTER,
        expect.objectContaining({ actorUserId: mockUser.id }),
      );
      expect(result.accessToken).toBe('signed-access-token');
      expect(result.refreshToken).toBe('raw-refresh-token');
      expect(result.user.email).toBe(mockUser.email);
    });

    it('throws EmailAlreadyExistsException when the email is taken', async () => {
      usersService.findByEmail.mockResolvedValue(mockUser);

      await expect(service.register(registerDto)).rejects.toThrow(
        EmailAlreadyExistsException,
      );
      expect(usersService.create).not.toHaveBeenCalled();
    });

    it('falls back to 12 salt rounds when BCRYPT_SALT_ROUNDS is not configured', async () => {
      usersService.findByEmail.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');
      usersService.create.mockResolvedValue(mockUser);

      await service.register(registerDto);

      expect(bcrypt.hash).toHaveBeenCalledWith(registerDto.password, 12);
    });
  });

  describe('login', () => {
    const loginDto = { email: 'filmporte-chukwuemeka@example.com', password: 'Str0ngPassword!' };

    it('returns tokens and emits a success event for valid credentials', async () => {
      usersService.findByEmail.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.login(loginDto);

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        AuditEvent.LOGIN_SUCCESS,
        { actorUserId: mockUser.id },
      );
      expect(result.accessToken).toBe('signed-access-token');
    });

    it('throws InvalidCredentialsException when the user does not exist', async () => {
      usersService.findByEmail.mockResolvedValue(null);

      await expect(service.login(loginDto)).rejects.toThrow(
        InvalidCredentialsException,
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        AuditEvent.LOGIN_FAILED,
        expect.objectContaining({ actorUserId: null }),
      );
    });

    it('throws InvalidCredentialsException when the password is wrong', async () => {
      usersService.findByEmail.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.login(loginDto)).rejects.toThrow(
        InvalidCredentialsException,
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        AuditEvent.LOGIN_FAILED,
        expect.objectContaining({ actorUserId: mockUser.id }),
      );
    });
  });

  describe('refresh', () => {
    it('rotates a valid token and returns new tokens', async () => {
      const existingToken = {
        id: 'token-1',
        userId: mockUser.id,
        revokedAt: null,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60),
        replacedByTokenId: null,
      };
      refreshTokensService.findValidByRawToken.mockResolvedValue(
        existingToken as any,
      );
      usersService.findById.mockResolvedValue(mockUser);

      const result = await service.refresh('raw-token');

      expect(refreshTokensService.linkReplacement).toHaveBeenCalledWith(
        'token-1',
        'new-token-2',
      );
      expect(result.accessToken).toBe('signed-access-token');
      expect(result.refreshToken).toBe('raw-refresh-token');
    });

    it('throws InvalidRefreshTokenException when the token is unknown', async () => {
      refreshTokensService.findValidByRawToken.mockResolvedValue(null);

      await expect(service.refresh('unknown-token')).rejects.toThrow(
        InvalidRefreshTokenException,
      );
    });

    it('throws InvalidRefreshTokenException when the token is expired', async () => {
      refreshTokensService.findValidByRawToken.mockResolvedValue({
        id: 'token-1',
        userId: mockUser.id,
        revokedAt: null,
        expiresAt: new Date(Date.now() - 1000),
        replacedByTokenId: null,
      } as any);

      await expect(service.refresh('expired-token')).rejects.toThrow(
        InvalidRefreshTokenException,
      );
    });

    it('revokes all sessions and throws RefreshTokenReusedException on reuse', async () => {
      refreshTokensService.findValidByRawToken.mockResolvedValue({
        id: 'token-1',
        userId: mockUser.id,
        revokedAt: new Date(),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60),
        replacedByTokenId: 'token-2',
      } as any);

      await expect(service.refresh('reused-token')).rejects.toThrow(
        RefreshTokenReusedException,
      );
      expect(refreshTokensService.revokeAllForUser).toHaveBeenCalledWith(
        mockUser.id,
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        AuditEvent.REFRESH_TOKEN_REUSED,
        { actorUserId: mockUser.id },
      );
    });

    it('throws InvalidRefreshTokenException when the user no longer exists', async () => {
      refreshTokensService.findValidByRawToken.mockResolvedValue({
        id: 'token-1',
        userId: mockUser.id,
        revokedAt: null,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60),
        replacedByTokenId: null,
      } as any);
      usersService.findById.mockResolvedValue(null);

      await expect(service.refresh('raw-token')).rejects.toThrow(
        InvalidRefreshTokenException,
      );
    });
  });

  describe('logout', () => {
    it('revokes the token and emits a logout event when it is valid', async () => {
      refreshTokensService.findValidByRawToken.mockResolvedValue({
        id: 'token-1',
        revokedAt: null,
      } as any);

      await service.logout(mockUser.id, 'raw-token');

      expect(refreshTokensService.revoke).toHaveBeenCalledWith('token-1');
      expect(eventEmitter.emit).toHaveBeenCalledWith(AuditEvent.LOGOUT, {
        actorUserId: mockUser.id,
      });
    });

    it('does nothing when the token does not exist', async () => {
      refreshTokensService.findValidByRawToken.mockResolvedValue(null);

      await service.logout(mockUser.id, 'raw-token');

      expect(refreshTokensService.revoke).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it('does nothing when the token is already revoked', async () => {
      refreshTokensService.findValidByRawToken.mockResolvedValue({
        id: 'token-1',
        revokedAt: new Date(),
      } as any);

      await service.logout(mockUser.id, 'raw-token');

      expect(refreshTokensService.revoke).not.toHaveBeenCalled();
    });
  });
});
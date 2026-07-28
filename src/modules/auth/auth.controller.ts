import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { AuthTokensDto } from './dto/auth-tokens.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { UserDto } from '../users/dto/user.dto';
import { ErrorCode } from '../../common/enums/error-code.enum';
import {
  ApiErrorResponse,
  ApiSuccessResponse,
} from '../../common/swagger/api-response.decorator';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Create a new account' })
  @ApiSuccessResponse(AuthTokensDto, HttpStatus.CREATED)
  @ApiErrorResponse(
    HttpStatus.CONFLICT,
    'An account with this email already exists',
    ErrorCode.EMAIL_ALREADY_EXISTS,
  )
  @ApiErrorResponse(
    HttpStatus.BAD_REQUEST,
    'Validation failed',
    ErrorCode.VALIDATION_ERROR,
  )
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ApiOperation({ summary: 'Log in with email and password' })
  @ApiSuccessResponse(AuthTokensDto)
  @ApiErrorResponse(
    HttpStatus.UNAUTHORIZED,
    'Invalid email or password',
    ErrorCode.INVALID_CREDENTIALS,
  )
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  @ApiOperation({ summary: 'Exchange a refresh token for a new token pair' })
  @ApiSuccessResponse(AuthTokensDto)
  @ApiErrorResponse(
    HttpStatus.UNAUTHORIZED,
    'Invalid, expired, or reused refresh token',
    ErrorCode.INVALID_REFRESH_TOKEN,
  )
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @HttpCode(HttpStatus.OK)
  @Post('logout')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke a refresh token' })
  @ApiSuccessResponse(Object, HttpStatus.OK, 'Logout confirmation message')
  async logout(@CurrentUser() user: User, @Body() dto: RefreshTokenDto) {
    await this.authService.logout(user.id, dto.refreshToken);
    return { message: 'Logged out successfully' };
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the currently authenticated user' })
  @ApiSuccessResponse(UserDto)
  @ApiErrorResponse(
    HttpStatus.UNAUTHORIZED,
    'Missing or invalid access token',
    ErrorCode.UNAUTHORIZED,
  )
  me(@CurrentUser() user: User) {
    return UserDto.fromEntity(user);
  }
}

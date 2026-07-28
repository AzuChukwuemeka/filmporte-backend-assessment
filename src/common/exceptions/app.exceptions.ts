import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../enums/error-code.enum';

export class AppException extends HttpException {
  constructor(code: ErrorCode, message: string, status: HttpStatus) {
    super({ code, message }, status);
  }
}

export class InvalidCredentialsException extends AppException {
  constructor() {
    super(
      ErrorCode.INVALID_CREDENTIALS,
      'Invalid email or password',
      HttpStatus.UNAUTHORIZED,
    );
  }
}

export class EmailAlreadyExistsException extends AppException {
  constructor() {
    super(
      ErrorCode.EMAIL_ALREADY_EXISTS,
      'An account with this email already exists',
      HttpStatus.CONFLICT,
    );
  }
}

export class InvalidRefreshTokenException extends AppException {
  constructor() {
    super(
      ErrorCode.INVALID_REFRESH_TOKEN,
      'Invalid or expired refresh token',
      HttpStatus.UNAUTHORIZED,
    );
  }
}

export class RefreshTokenReusedException extends AppException {
  constructor() {
    super(
      ErrorCode.REFRESH_TOKEN_REUSED,
      'This refresh token has already been used. All sessions have been revoked for security.',
      HttpStatus.UNAUTHORIZED,
    );
  }
}

export class MovieNotFoundException extends AppException {
  constructor() {
    super(ErrorCode.MOVIE_NOT_FOUND, 'Movie not found', HttpStatus.NOT_FOUND);
  }
}

export class MovieNotPublishedException extends AppException {
  constructor() {
    super(
      ErrorCode.MOVIE_NOT_PUBLISHED,
      'This movie is not available for purchase',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class DuplicatePurchaseException extends AppException {
  constructor() {
    super(
      ErrorCode.DUPLICATE_PURCHASE,
      'You have already purchased a ticket for this movie',
      HttpStatus.CONFLICT,
    );
  }
}

import { ApiProperty } from '@nestjs/swagger';

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Record<string, any>[];
}

export class ApiErrorDto {
  @ApiProperty({ example: false })
  success = false as const;

  @ApiProperty({
    example: { code: 'VALIDATION_ERROR', message: 'Validation failed' },
  })
  error: ApiErrorBody;

  constructor(error: ApiErrorBody) {
    this.error = error;
  }
}

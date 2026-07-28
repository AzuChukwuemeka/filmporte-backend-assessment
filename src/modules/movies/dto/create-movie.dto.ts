import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateMovieDto {
  @ApiProperty({ example: 'The Great Adventure', minLength: 1, maxLength: 255 })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title: string;

  @ApiProperty({
    example: 'An epic journey across uncharted lands.',
    minLength: 1,
    maxLength: 5000,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  description: string;

  @ApiProperty({
    example: 9.99,
    minimum: 0,
    maximum: 100000,
    description: 'Up to 2 decimal places',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100000)
  ticketPrice: number;

  @ApiProperty({
    example: 'https://cdn.example.com/posters/movie.jpg',
    maxLength: 2048,
  })
  @IsUrl({}, { message: 'posterUrl must be a valid URL' })
  @MaxLength(2048)
  posterUrl: string;

  @ApiPropertyOptional({
    default: false,
    description: 'Whether the movie is visible to viewers',
  })
  @IsOptional()
  @IsBoolean()
  published?: boolean = false;
}

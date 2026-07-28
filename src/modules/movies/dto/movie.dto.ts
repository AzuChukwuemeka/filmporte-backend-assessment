import { ApiProperty } from '@nestjs/swagger';
import { Movie } from '../entities/movie.entity';

export class MovieDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  description: string;

  @ApiProperty({
    example: '9.99',
    description: 'Decimal string to avoid floating point rounding on money',
  })
  ticketPrice: string;

  @ApiProperty()
  posterUrl: string;

  @ApiProperty()
  published: boolean;

  @ApiProperty()
  createdAt: Date;

  static fromEntity(movie: Movie): MovieDto {
    const dto = new MovieDto();
    dto.id = movie.id;
    dto.title = movie.title;
    dto.description = movie.description;
    dto.ticketPrice = movie.ticketPrice;
    dto.posterUrl = movie.posterUrl;
    dto.published = movie.published;
    dto.createdAt = movie.createdAt;
    return dto;
  }
}

export class ProducerMovieDto extends MovieDto {
  @ApiProperty({ format: 'uuid' })
  producerId: string;

  static fromEntity(movie: Movie): ProducerMovieDto {
    const dto = new ProducerMovieDto();
    Object.assign(dto, MovieDto.fromEntity(movie));
    dto.producerId = movie.producerId;
    return dto;
  }
}

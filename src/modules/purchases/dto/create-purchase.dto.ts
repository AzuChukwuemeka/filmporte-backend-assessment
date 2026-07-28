import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePurchaseDto {
  @ApiProperty({
    format: 'uuid',
    description: 'ID of the movie to purchase a ticket for',
  })
  @IsUUID()
  movieId: string;
}

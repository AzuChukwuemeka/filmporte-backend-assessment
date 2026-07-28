import { ApiProperty } from '@nestjs/swagger';
import { Purchase } from '../entities/purchase.entity';
import { MovieDto } from '../../movies/dto/movie.dto';

export class PurchaseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: MovieDto })
  movie: MovieDto;

  @ApiProperty({
    example: '9.99',
    description: 'Price captured at purchase time',
  })
  amountPaid: string;

  @ApiProperty()
  purchaseDate: Date;

  @ApiProperty()
  transactionRef: string;

  static fromEntity(purchase: Purchase): PurchaseDto {
    const dto = new PurchaseDto();
    dto.id = purchase.id;
    dto.movie = MovieDto.fromEntity(purchase.movie);
    dto.amountPaid = purchase.amountPaid;
    dto.purchaseDate = purchase.purchaseDate;
    dto.transactionRef = purchase.transactionRef;
    return dto;
  }
}

class PurchaseViewerDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  email: string;
}

export class ProducerPurchaseDto extends PurchaseDto {
  @ApiProperty({ type: PurchaseViewerDto })
  viewer: { id: string; name: string; email: string };

  static fromEntity(purchase: Purchase): ProducerPurchaseDto {
    const dto = new ProducerPurchaseDto();
    Object.assign(dto, PurchaseDto.fromEntity(purchase));
    dto.viewer = {
      id: purchase.viewer.id,
      name: purchase.viewer.name,
      email: purchase.viewer.email,
    };
    return dto;
  }
}

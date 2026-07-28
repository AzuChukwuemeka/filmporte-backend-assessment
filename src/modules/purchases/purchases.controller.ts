import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PurchasesService } from './purchases.service';
import { CreatePurchaseDto } from './dto/create-purchase.dto';
import { PurchaseFilterQueryDto } from './dto/purchase-filter-query.dto';
import { PurchaseDto, ProducerPurchaseDto } from './dto/purchase.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { User } from '../users/entities/user.entity';
import { ErrorCode } from '../../common/enums/error-code.enum';
import {
  ApiErrorResponse,
  ApiPaginatedResponse,
  ApiSuccessResponse,
} from '../../common/swagger/api-response.decorator';

@ApiTags('Purchases')
@ApiBearerAuth()
@Controller('purchases')
export class PurchasesController {
  constructor(private readonly purchasesService: PurchasesService) {}

  @Roles(Role.VIEWER)
  @HttpCode(HttpStatus.CREATED)
  @Post()
  @ApiOperation({ summary: 'Purchase a ticket for a movie (viewer only)' })
  @ApiSuccessResponse(PurchaseDto, HttpStatus.CREATED)
  @ApiErrorResponse(
    HttpStatus.BAD_REQUEST,
    'Movie is not published and cannot be purchased',
    ErrorCode.MOVIE_NOT_PUBLISHED,
  )
  @ApiErrorResponse(
    HttpStatus.CONFLICT,
    'Caller already purchased a ticket for this movie',
    ErrorCode.DUPLICATE_PURCHASE,
  )
  async purchase(@CurrentUser() user: User, @Body() dto: CreatePurchaseDto) {
    const purchase = await this.purchasesService.purchase(user.id, dto.movieId);
    return PurchaseDto.fromEntity(purchase);
  }

  @Roles(Role.VIEWER)
  @Get('mine')
  @ApiOperation({
    summary: 'List the caller\u2019s own purchases (viewer only)',
  })
  @ApiPaginatedResponse(PurchaseDto)
  async findMine(
    @CurrentUser() user: User,
    @Query() query: PurchaseFilterQueryDto,
  ) {
    const { items, total } = await this.purchasesService.findMineByViewer(
      user.id,
      query,
    );
    return {
      items: items.map((p) => PurchaseDto.fromEntity(p)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  @Roles(Role.PRODUCER)
  @Get('producer')
  @ApiOperation({
    summary: 'List purchases for the caller\u2019s movies (producer only)',
  })
  @ApiPaginatedResponse(ProducerPurchaseDto)
  async findForProducer(
    @CurrentUser() user: User,
    @Query() query: PurchaseFilterQueryDto,
  ) {
    const { items, total } = await this.purchasesService.findByProducer(
      user.id,
      query,
    );
    return {
      items: items.map((p) => ProducerPurchaseDto.fromEntity(p)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }
}

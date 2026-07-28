import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, QueryFailedError } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomUUID } from 'crypto';
import { Purchase } from './entities/purchase.entity';
import { MoviesService } from '../movies/movies.service';
import { PaginatedResult } from '../../common/dto/pagination-query.dto';
import { PurchaseFilterQueryDto } from './dto/purchase-filter-query.dto';
import {
  DuplicatePurchaseException,
  MovieNotPublishedException,
} from '../../common/exceptions/app.exceptions';
import { AuditEvent } from '../../common/audit/audit-event';

@Injectable()
export class PurchasesService {
  private readonly logger = new Logger(PurchasesService.name);

  constructor(
    @InjectRepository(Purchase)
    private readonly purchaseRepository: Repository<Purchase>,
    private readonly moviesService: MoviesService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async purchase(viewerId: string, movieId: string): Promise<Purchase> {
    const movie = await this.moviesService.findByIdOrThrow(movieId);

    if (!movie.published) {
      throw new MovieNotPublishedException();
    }

    const existing = await this.purchaseRepository.findOne({
      where: { viewerId, movieId },
    });
    if (existing) {
      throw new DuplicatePurchaseException();
    }

    const purchase = this.purchaseRepository.create({
      viewerId,
      movieId,
      amountPaid: movie.ticketPrice,
      purchaseDate: new Date(),
      transactionRef: `TXN-${randomUUID()}`,
    });

    try {
      const saved = await this.purchaseRepository.save(purchase);
      this.logger.log(
        `Purchase created: ${saved.id} (viewer ${viewerId}, movie ${movieId})`,
      );
      this.eventEmitter.emit(AuditEvent.PURCHASE_CREATED, {
        actorUserId: viewerId,
        entityType: 'Purchase',
        entityId: saved.id,
        metadata: { movieId, amountPaid: saved.amountPaid },
      });
      return this.findByIdWithRelations(saved.id);
    } catch (err) {
      if (err instanceof QueryFailedError) {
        throw new DuplicatePurchaseException();
      }
      throw err;
    }
  }

  async findMineByViewer(
    viewerId: string,
    query: PurchaseFilterQueryDto,
  ): Promise<PaginatedResult<Purchase>> {
    const [items, total] = await this.purchaseRepository.findAndCount({
      where: { viewerId },
      relations: { movie: true },
      order: { purchaseDate: 'DESC' },
      skip: query.skip,
      take: query.limit,
    });
    return { items, total, page: query.page, limit: query.limit };
  }

  async findByProducer(
    producerId: string,
    query: PurchaseFilterQueryDto,
  ): Promise<PaginatedResult<Purchase>> {
    const qb = this.purchaseRepository
      .createQueryBuilder('purchase')
      .innerJoinAndSelect('purchase.movie', 'movie')
      .innerJoinAndSelect('purchase.viewer', 'viewer')
      .where('movie.producerId = :producerId', { producerId });

    if (query.movieId) {
      qb.andWhere('purchase.movieId = :movieId', { movieId: query.movieId });
    }

    qb.orderBy('purchase.purchaseDate', 'DESC')
      .skip(query.skip)
      .take(query.limit);

    const [items, total] = await qb.getManyAndCount();
    return { items, total, page: query.page, limit: query.limit };
  }

  private async findByIdWithRelations(id: string): Promise<Purchase> {
    return this.purchaseRepository.findOneOrFail({
      where: { id },
      relations: { movie: true },
    });
  }
}
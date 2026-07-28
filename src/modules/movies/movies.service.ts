import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Movie } from './entities/movie.entity';
import { CreateMovieDto } from './dto/create-movie.dto';
import { UpdateMovieDto } from './dto/update-movie.dto';
import { MovieFilterQueryDto } from './dto/movie-filter-query.dto';
import {
  PaginationQueryDto,
  PaginatedResult,
} from '../../common/dto/pagination-query.dto';
import { MovieNotFoundException } from '../../common/exceptions/app.exceptions';
import { AuditEvent } from '../../common/audit/audit-event';

@Injectable()
export class MoviesService {
  private readonly logger = new Logger(MoviesService.name);

  constructor(
    @InjectRepository(Movie)
    private readonly movieRepository: Repository<Movie>,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async create(producerId: string, dto: CreateMovieDto): Promise<Movie> {
    const movie = this.movieRepository.create({
      ...dto,
      ticketPrice: dto.ticketPrice.toFixed(2),
      producerId,
    });
    const saved = await this.movieRepository.save(movie);
    this.logger.log(`Movie created: ${saved.id} by producer ${producerId}`);
    this.eventEmitter.emit(AuditEvent.MOVIE_CREATED, {
      actorUserId: producerId,
      entityType: 'Movie',
      entityId: saved.id,
      metadata: { title: saved.title, published: saved.published },
    });
    return saved;
  }

  async findAllByProducer(
    producerId: string,
    query: PaginationQueryDto,
  ): Promise<PaginatedResult<Movie>> {
    const [items, total] = await this.movieRepository.findAndCount({
      where: { producerId },
      skip: query.skip,
      take: query.limit,
      order: { createdAt: 'DESC' },
    });
    return { items, total, page: query.page, limit: query.limit };
  }

  async findOneByProducer(producerId: string, id: string): Promise<Movie> {
    const movie = await this.movieRepository.findOne({
      where: { id, producerId },
    });
    if (!movie) {
      throw new MovieNotFoundException();
    }
    return movie;
  }

  async update(
    producerId: string,
    id: string,
    dto: UpdateMovieDto,
  ): Promise<Movie> {
    const movie = await this.findOneByProducer(producerId, id);

    Object.assign(movie, {
      ...dto,
      ...(dto.ticketPrice !== undefined && {
        ticketPrice: dto.ticketPrice.toFixed(2),
      }),
    });

    const saved = await this.movieRepository.save(movie);
    this.logger.log(`Movie updated: ${saved.id} by producer ${producerId}`);
    this.eventEmitter.emit(AuditEvent.MOVIE_UPDATED, {
      actorUserId: producerId,
      entityType: 'Movie',
      entityId: saved.id,
      metadata: { changedFields: Object.keys(dto) },
    });
    return saved;
  }

  async remove(producerId: string, id: string): Promise<void> {
    const movie = await this.findOneByProducer(producerId, id);
    // Soft delete via @DeleteDateColumn - preserves history for purchase records
    // that reference this movie rather than breaking referential integrity.
    await this.movieRepository.softRemove(movie);
    this.logger.log(`Movie deleted: ${movie.id} by producer ${producerId}`);
    this.eventEmitter.emit(AuditEvent.MOVIE_DELETED, {
      actorUserId: producerId,
      entityType: 'Movie',
      entityId: movie.id,
    });
  }

  async findPublished(
    query: MovieFilterQueryDto,
  ): Promise<PaginatedResult<Movie>> {
    const qb = this.movieRepository
      .createQueryBuilder('movie')
      .where('movie.published = :published', { published: true });

    if (query.title) {
      qb.andWhere('movie.title ILIKE :title', { title: `%${query.title}%` });
    }
    if (query.minPrice !== undefined) {
      qb.andWhere('movie.ticketPrice >= :minPrice', {
        minPrice: query.minPrice,
      });
    }
    if (query.maxPrice !== undefined) {
      qb.andWhere('movie.ticketPrice <= :maxPrice', {
        maxPrice: query.maxPrice,
      });
    }

    qb.orderBy('movie.createdAt', 'DESC').skip(query.skip).take(query.limit);

    const [items, total] = await qb.getManyAndCount();
    return { items, total, page: query.page, limit: query.limit };
  }

  async findOnePublished(id: string): Promise<Movie> {
    const movie = await this.movieRepository.findOne({
      where: { id, published: true },
    });
    if (!movie) {
      throw new MovieNotFoundException();
    }
    return movie;
  }

  async findByIdOrThrow(id: string): Promise<Movie> {
    const movie = await this.movieRepository.findOne({ where: { id } });
    if (!movie) {
      throw new MovieNotFoundException();
    }
    return movie;
  }
}

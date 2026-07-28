import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, QueryFailedError } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PurchasesService } from './purchases.service';
import { Purchase } from './entities/purchase.entity';
import { MoviesService } from '../movies/movies.service';
import { Movie } from '../movies/entities/movie.entity';
import {
  DuplicatePurchaseException,
  MovieNotPublishedException,
} from '../../common/exceptions/app.exceptions';
import { AuditEvent } from '../../common/audit/audit-event';

describe('PurchasesService', () => {
  let service: PurchasesService;
  let repo: jest.Mocked<Repository<Purchase>>;
  let moviesService: jest.Mocked<MoviesService>;
  let eventEmitter: jest.Mocked<EventEmitter2>;

  const viewerId = 'viewer-1';
  const movieId = 'movie-1';

  const publishedMovie: Movie = {
    id: movieId,
    ticketPrice: '9.99',
    published: true,
  } as Movie;

  const mockPurchase: Purchase = {
    id: 'purchase-1',
    viewerId,
    movieId,
    amountPaid: '9.99',
    purchaseDate: new Date('2024-01-01T00:00:00.000Z'),
    transactionRef: 'TXN-abc',
  } as Purchase;

  beforeEach(async () => {
    const queryBuilder = {
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PurchasesService,
        {
          provide: getRepositoryToken(Purchase),
          useValue: {
            findOne: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            findOneOrFail: jest.fn(),
            findAndCount: jest.fn(),
            createQueryBuilder: jest.fn(() => queryBuilder),
          },
        },
        {
          provide: MoviesService,
          useValue: { findByIdOrThrow: jest.fn() },
        },
        {
          provide: EventEmitter2,
          useValue: { emit: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<PurchasesService>(PurchasesService);
    repo = module.get(getRepositoryToken(Purchase));
    moviesService = module.get(MoviesService);
    eventEmitter = module.get(EventEmitter2);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('purchase', () => {
    it('creates a purchase, emits an event, and returns it with relations', async () => {
      moviesService.findByIdOrThrow.mockResolvedValue(publishedMovie);
      repo.findOne.mockResolvedValue(null);
      repo.create.mockReturnValue(mockPurchase);
      repo.save.mockResolvedValue(mockPurchase);
      repo.findOneOrFail.mockResolvedValue(mockPurchase);

      const result = await service.purchase(viewerId, movieId);

      expect(moviesService.findByIdOrThrow).toHaveBeenCalledWith(movieId);
      expect(repo.findOne).toHaveBeenCalledWith({
        where: { viewerId, movieId },
      });
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          viewerId,
          movieId,
          amountPaid: publishedMovie.ticketPrice,
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        AuditEvent.PURCHASE_CREATED,
        expect.objectContaining({ actorUserId: viewerId }),
      );
      expect(repo.findOneOrFail).toHaveBeenCalledWith({
        where: { id: mockPurchase.id },
        relations: { movie: true },
      });
      expect(result).toEqual(mockPurchase);
    });

    it('throws MovieNotPublishedException when the movie is not published', async () => {
      moviesService.findByIdOrThrow.mockResolvedValue({
        ...publishedMovie,
        published: false,
      });

      await expect(service.purchase(viewerId, movieId)).rejects.toThrow(
        MovieNotPublishedException,
      );
      expect(repo.create).not.toHaveBeenCalled();
    });

    it('throws DuplicatePurchaseException when a purchase already exists', async () => {
      moviesService.findByIdOrThrow.mockResolvedValue(publishedMovie);
      repo.findOne.mockResolvedValue(mockPurchase);

      await expect(service.purchase(viewerId, movieId)).rejects.toThrow(
        DuplicatePurchaseException,
      );
      expect(repo.create).not.toHaveBeenCalled();
    });

    it('propagates errors when the movie does not exist', async () => {
      const notFound = new Error('Movie not found');
      moviesService.findByIdOrThrow.mockRejectedValue(notFound);

      await expect(service.purchase(viewerId, movieId)).rejects.toThrow(
        notFound,
      );
      expect(repo.findOne).not.toHaveBeenCalled();
    });

    it('translates a unique-constraint DB error into DuplicatePurchaseException', async () => {
      moviesService.findByIdOrThrow.mockResolvedValue(publishedMovie);
      repo.findOne.mockResolvedValue(null);
      repo.create.mockReturnValue(mockPurchase);
      repo.save.mockRejectedValue(
        new QueryFailedError(
          'INSERT INTO purchases ...',
          [],
          new Error('duplicate key value violates unique constraint'),
        ),
      );

      await expect(service.purchase(viewerId, movieId)).rejects.toThrow(
        DuplicatePurchaseException,
      );
    });

    it('rethrows unexpected errors from save unchanged', async () => {
      moviesService.findByIdOrThrow.mockResolvedValue(publishedMovie);
      repo.findOne.mockResolvedValue(null);
      repo.create.mockReturnValue(mockPurchase);
      const unexpected = new Error('connection lost');
      repo.save.mockRejectedValue(unexpected);

      await expect(service.purchase(viewerId, movieId)).rejects.toThrow(
        unexpected,
      );
    });
  });

  describe('findMineByViewer', () => {
    it('paginates purchases scoped to the viewer, including the movie relation', async () => {
      repo.findAndCount.mockResolvedValue([[mockPurchase], 1]);

      const result = await service.findMineByViewer(viewerId, {
        page: 1,
        limit: 10,
        skip: 0,
      } as any);

      expect(repo.findAndCount).toHaveBeenCalledWith({
        where: { viewerId },
        relations: { movie: true },
        order: { purchaseDate: 'DESC' },
        skip: 0,
        take: 10,
      });
      expect(result).toEqual({
        items: [mockPurchase],
        total: 1,
        page: 1,
        limit: 10,
      });
    });
  });

  describe('findByProducer', () => {
    it('joins movie and viewer, scoped to the producer', async () => {
      const queryBuilder = repo.createQueryBuilder('purchase');
      (queryBuilder.getManyAndCount as jest.Mock).mockResolvedValue([
        [mockPurchase],
        1,
      ]);

      const result = await service.findByProducer('producer-1', {
        page: 1,
        limit: 10,
        skip: 0,
      } as any);

      expect(queryBuilder.where).toHaveBeenCalledWith(
        'movie.producerId = :producerId',
        { producerId: 'producer-1' },
      );
      expect(queryBuilder.andWhere).not.toHaveBeenCalled();
      expect(result.total).toBe(1);
    });

    it('applies an additional movieId filter when provided', async () => {
      const queryBuilder = repo.createQueryBuilder('purchase');
      (queryBuilder.getManyAndCount as jest.Mock).mockResolvedValue([[], 0]);

      await service.findByProducer('producer-1', {
        page: 1,
        limit: 10,
        skip: 0,
        movieId,
      } as any);

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'purchase.movieId = :movieId',
        { movieId },
      );
    });
  });
});
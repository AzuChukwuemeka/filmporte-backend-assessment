import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { MoviesService } from './movies.service';
import { Movie } from './entities/movie.entity';
import { MovieNotFoundException } from '../../common/exceptions/app.exceptions';
import { AuditEvent } from '../../common/audit/audit-event';

describe('MoviesService', () => {
  let service: MoviesService;
  let repo: jest.Mocked<Repository<Movie>>;
  let eventEmitter: jest.Mocked<EventEmitter2>;

  const producerId = 'producer-1';

  const mockMovie: Movie = {
    id: 'movie-1',
    title: 'The Great Adventure',
    description: 'An epic journey.',
    ticketPrice: '9.99',
    posterUrl: 'https://cdn.example.com/poster.jpg',
    published: false,
    producerId,
  } as Movie;

  beforeEach(async () => {
    const queryBuilder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MoviesService,
        {
          provide: getRepositoryToken(Movie),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            findAndCount: jest.fn(),
            findOne: jest.fn(),
            softRemove: jest.fn(),
            createQueryBuilder: jest.fn(() => queryBuilder),
          },
        },
        {
          provide: EventEmitter2,
          useValue: { emit: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<MoviesService>(MoviesService);
    repo = module.get(getRepositoryToken(Movie));
    eventEmitter = module.get(EventEmitter2);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const dto = {
      title: 'The Great Adventure',
      description: 'An epic journey.',
      ticketPrice: 9.99,
      posterUrl: 'https://cdn.example.com/poster.jpg',
      published: false,
    };

    it('formats the ticket price to 2 decimals, saves and emits an event', async () => {
      repo.create.mockReturnValue(mockMovie);
      repo.save.mockResolvedValue(mockMovie);

      const result = await service.create(producerId, dto);

      expect(repo.create).toHaveBeenCalledWith({
        ...dto,
        ticketPrice: '9.99',
        producerId,
      });
      expect(repo.save).toHaveBeenCalledWith(mockMovie);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        AuditEvent.MOVIE_CREATED,
        expect.objectContaining({ actorUserId: producerId }),
      );
      expect(result).toEqual(mockMovie);
    });
  });

  describe('findAllByProducer', () => {
    it('paginates movies scoped to the producer', async () => {
      repo.findAndCount.mockResolvedValue([[mockMovie], 1]);

      const result = await service.findAllByProducer(producerId, {
        page: 2,
        limit: 10,
        skip: 10,
      } as any);

      expect(repo.findAndCount).toHaveBeenCalledWith({
        where: { producerId },
        skip: 10,
        take: 10,
        order: { createdAt: 'DESC' },
      });
      expect(result).toEqual({
        items: [mockMovie],
        total: 1,
        page: 2,
        limit: 10,
      });
    });
  });

  describe('findOneByProducer', () => {
    it('returns the movie when it belongs to the producer', async () => {
      repo.findOne.mockResolvedValue(mockMovie);

      const result = await service.findOneByProducer(producerId, 'movie-1');

      expect(repo.findOne).toHaveBeenCalledWith({
        where: { id: 'movie-1', producerId },
      });
      expect(result).toEqual(mockMovie);
    });

    it('throws MovieNotFoundException when not found', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(
        service.findOneByProducer(producerId, 'missing'),
      ).rejects.toThrow(MovieNotFoundException);
    });
  });

  describe('update', () => {
    it('merges the dto into the movie, reformats ticketPrice, and emits an event', async () => {
      repo.findOne.mockResolvedValue({ ...mockMovie });
      repo.save.mockImplementation((m) => Promise.resolve(m as Movie));

      const result = await service.update(producerId, 'movie-1', {
        title: 'New Title',
        ticketPrice: 14.5,
      });

      expect(result.title).toBe('New Title');
      expect(result.ticketPrice).toBe('14.50');
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        AuditEvent.MOVIE_UPDATED,
        expect.objectContaining({
          actorUserId: producerId,
          metadata: { changedFields: ['title', 'ticketPrice'] },
        }),
      );
    });

    it('leaves ticketPrice untouched when not included in the dto', async () => {
      repo.findOne.mockResolvedValue({ ...mockMovie });
      repo.save.mockImplementation((m) => Promise.resolve(m as Movie));

      const result = await service.update(producerId, 'movie-1', {
        title: 'New Title',
      });

      expect(result.ticketPrice).toBe(mockMovie.ticketPrice);
    });

    it('propagates MovieNotFoundException when the movie does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(
        service.update(producerId, 'missing', { title: 'X' }),
      ).rejects.toThrow(MovieNotFoundException);
    });
  });

  describe('remove', () => {
    it('soft-removes the movie and emits an event', async () => {
      repo.findOne.mockResolvedValue(mockMovie);
      repo.softRemove.mockResolvedValue(mockMovie);

      await service.remove(producerId, 'movie-1');

      expect(repo.softRemove).toHaveBeenCalledWith(mockMovie);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        AuditEvent.MOVIE_DELETED,
        expect.objectContaining({ actorUserId: producerId }),
      );
    });

    it('throws MovieNotFoundException when the movie does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.remove(producerId, 'missing')).rejects.toThrow(
        MovieNotFoundException,
      );
      expect(repo.softRemove).not.toHaveBeenCalled();
    });
  });

  describe('findPublished', () => {
    it('always filters to published movies and applies pagination', async () => {
      const queryBuilder = repo.createQueryBuilder('movie');
      (queryBuilder.getManyAndCount as jest.Mock).mockResolvedValue([
        [mockMovie],
        1,
      ]);

      const result = await service.findPublished({
        page: 1,
        limit: 10,
        skip: 0,
      } as any);

      expect(queryBuilder.where).toHaveBeenCalledWith(
        'movie.published = :published',
        { published: true },
      );
      expect(queryBuilder.andWhere).not.toHaveBeenCalled();
      expect(result.total).toBe(1);
    });

    it('applies title, minPrice, and maxPrice filters when provided', async () => {
      const queryBuilder = repo.createQueryBuilder('movie');
      (queryBuilder.getManyAndCount as jest.Mock).mockResolvedValue([[], 0]);

      await service.findPublished({
        page: 1,
        limit: 10,
        skip: 0,
        title: 'Adventure',
        minPrice: 5,
        maxPrice: 20,
      } as any);

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'movie.title ILIKE :title',
        { title: '%Adventure%' },
      );
      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'movie.ticketPrice >= :minPrice',
        { minPrice: 5 },
      );
      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'movie.ticketPrice <= :maxPrice',
        { maxPrice: 20 },
      );
    });
  });

  describe('findOnePublished', () => {
    it('returns a published movie', async () => {
      repo.findOne.mockResolvedValue(mockMovie);

      const result = await service.findOnePublished('movie-1');

      expect(repo.findOne).toHaveBeenCalledWith({
        where: { id: 'movie-1', published: true },
      });
      expect(result).toEqual(mockMovie);
    });

    it('throws MovieNotFoundException when no published movie matches', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.findOnePublished('missing')).rejects.toThrow(
        MovieNotFoundException,
      );
    });
  });

  describe('findByIdOrThrow', () => {
    it('returns any movie regardless of publish state', async () => {
      repo.findOne.mockResolvedValue(mockMovie);

      const result = await service.findByIdOrThrow('movie-1');

      expect(repo.findOne).toHaveBeenCalledWith({
        where: { id: 'movie-1' },
      });
      expect(result).toEqual(mockMovie);
    });

    it('throws MovieNotFoundException when the movie does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.findByIdOrThrow('missing')).rejects.toThrow(
        MovieNotFoundException,
      );
    });
  });
});
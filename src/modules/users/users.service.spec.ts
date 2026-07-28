import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { Role } from '../../common/enums/role.enum';

describe('UsersService', () => {
  let service: UsersService;
  let repo: jest.Mocked<Repository<User>>;

  const mockUser: User = {
    id: 'user-1',
    email: 'filmporte-chukwuemeka@example.com',
    passwordHash: 'hashed',
    name: 'Jane Doe',
    role: Role.VIEWER,
  } as User;

  beforeEach(async () => {
    const queryBuilder = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: {
            createQueryBuilder: jest.fn(() => queryBuilder),
            findOne: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    repo = module.get(getRepositoryToken(User));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findByEmail', () => {
    it('lowercases the email and returns the matching user', async () => {
      const queryBuilder = repo.createQueryBuilder('user');
      (queryBuilder.getOne as jest.Mock).mockResolvedValue(mockUser);

      const result = await service.findByEmail('filmporte-chukwuemeka@example.com');

      expect(queryBuilder.where).toHaveBeenCalledWith('user.email = :email', {
        email: 'filmporte-chukwuemeka@example.com',
      });
      expect(result).toEqual(mockUser);
    });

    it('returns null when no user matches', async () => {
      const queryBuilder = repo.createQueryBuilder('user');
      (queryBuilder.getOne as jest.Mock).mockResolvedValue(null);

      const result = await service.findByEmail('nobody@example.com');

      expect(result).toBeNull();
    });
  });

  describe('findById', () => {
    it('delegates to repository.findOne', async () => {
      repo.findOne.mockResolvedValue(mockUser);

      const result = await service.findById('user-1');

      expect(repo.findOne).toHaveBeenCalledWith({ where: { id: 'user-1' } });
      expect(result).toEqual(mockUser);
    });
  });

  describe('create', () => {
    it('lowercases the email, creates and saves the user', async () => {
      const params = {
        email: 'filmporte-chukwuemeka@example.com',
        passwordHash: 'hashed',
        name: 'Jane Doe',
        role: Role.VIEWER,
      };
      repo.create.mockReturnValue({ ...mockUser, email: 'filmporte-chukwuemeka@example.com' });
      repo.save.mockResolvedValue({ ...mockUser, email: 'filmporte-chukwuemeka@example.com' });

      const result = await service.create(params);

      expect(repo.create).toHaveBeenCalledWith({
        ...params,
        email: 'filmporte-chukwuemeka@example.com',
      });
      expect(repo.save).toHaveBeenCalled();
      expect(result.email).toBe('filmporte-chukwuemeka@example.com');
    });
  });
});
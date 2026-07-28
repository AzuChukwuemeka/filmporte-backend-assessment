import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MoviesService } from './movies.service';
import { CreateMovieDto } from './dto/create-movie.dto';
import { UpdateMovieDto } from './dto/update-movie.dto';
import { MovieFilterQueryDto } from './dto/movie-filter-query.dto';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { MovieDto, ProducerMovieDto } from './dto/movie.dto';
import { Public } from '../../common/decorators/public.decorator';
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

@ApiTags('Movies')
@Controller('movies')
export class MoviesController {
  constructor(private readonly moviesService: MoviesService) {}

  @Roles(Role.PRODUCER)
  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a movie (producer only)' })
  @ApiSuccessResponse(ProducerMovieDto, HttpStatus.CREATED)
  @ApiErrorResponse(
    HttpStatus.FORBIDDEN,
    'Caller is not a producer',
    ErrorCode.FORBIDDEN,
  )
  async create(@CurrentUser() user: User, @Body() dto: CreateMovieDto) {
    const movie = await this.moviesService.create(user.id, dto);
    return ProducerMovieDto.fromEntity(movie);
  }

  @Roles(Role.PRODUCER)
  @Get('mine')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'List the caller\u2019s own movies (producer only)',
  })
  @ApiPaginatedResponse(ProducerMovieDto)
  async findMine(
    @CurrentUser() user: User,
    @Query() query: PaginationQueryDto,
  ) {
    const { items, total } = await this.moviesService.findAllByProducer(
      user.id,
      query,
    );
    return {
      items: items.map((m) => ProducerMovieDto.fromEntity(m)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  @Roles(Role.PRODUCER)
  @Get('mine/:id')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get one of the caller\u2019s own movies by ID (producer only)',
  })
  @ApiSuccessResponse(ProducerMovieDto)
  @ApiErrorResponse(
    HttpStatus.NOT_FOUND,
    'Movie not found',
    ErrorCode.MOVIE_NOT_FOUND,
  )
  async findMineById(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const movie = await this.moviesService.findOneByProducer(user.id, id);
    return ProducerMovieDto.fromEntity(movie);
  }

  @Roles(Role.PRODUCER)
  @Patch('mine/:id')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Update one of the caller\u2019s own movies (producer only)',
  })
  @ApiSuccessResponse(ProducerMovieDto)
  @ApiErrorResponse(
    HttpStatus.NOT_FOUND,
    'Movie not found',
    ErrorCode.MOVIE_NOT_FOUND,
  )
  async update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMovieDto,
  ) {
    const movie = await this.moviesService.update(user.id, id, dto);
    return ProducerMovieDto.fromEntity(movie);
  }

  @Roles(Role.PRODUCER)
  @HttpCode(HttpStatus.OK)
  @Delete('mine/:id')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Delete one of the caller\u2019s own movies (producer only)',
  })
  @ApiSuccessResponse(Object, HttpStatus.OK, 'Deletion confirmation message')
  @ApiErrorResponse(
    HttpStatus.NOT_FOUND,
    'Movie not found',
    ErrorCode.MOVIE_NOT_FOUND,
  )
  async remove(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.moviesService.remove(user.id, id);
    return { message: 'Movie deleted successfully' };
  }

  // --- Public routes ---

  @Public()
  @Get()
  @ApiOperation({ summary: 'List published movies' })
  @ApiPaginatedResponse(MovieDto)
  async findPublished(@Query() query: MovieFilterQueryDto) {
    const { items, total } = await this.moviesService.findPublished(query);
    return {
      items: items.map((m) => MovieDto.fromEntity(m)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get a published movie by ID' })
  @ApiSuccessResponse(MovieDto)
  @ApiErrorResponse(
    HttpStatus.NOT_FOUND,
    'Movie not found',
    ErrorCode.MOVIE_NOT_FOUND,
  )
  async findOnePublished(@Param('id', ParseUUIDPipe) id: string) {
    const movie = await this.moviesService.findOnePublished(id);
    return MovieDto.fromEntity(movie);
  }
}

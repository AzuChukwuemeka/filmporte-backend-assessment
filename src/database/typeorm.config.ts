import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

export const typeOrmConfigFactory = (
  config: ConfigService,
): TypeOrmModuleOptions => ({
  type: 'postgres',
  url: config.get<string>('DATABASE_URL'),
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  // Never true outside local experimentation - schema changes go through
  // reviewable migration files, not implicit sync, so history is reproducible.
  synchronize: false,
  logging:
    config.get<string>('NODE_ENV') === 'development'
      ? ['error', 'warn']
      : ['error'],
  autoLoadEntities: true,
});

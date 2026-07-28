import 'dotenv/config';
import { DataSource } from 'typeorm';

// Used exclusively by the TypeORM CLI (migration:generate / migration:run / migration:revert).
// The running Nest app uses its own async-configured connection in typeorm.config.ts instead -
// kept separate because the CLI can't consume Nest's DI-based ConfigService.
export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
});

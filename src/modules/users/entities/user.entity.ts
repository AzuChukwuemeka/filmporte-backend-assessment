import { Column, Entity, Index, OneToMany } from 'typeorm';
import { Exclude } from 'class-transformer';
import { AuditableEntity } from '../../../common/entities/auditable.entity';
import { Role } from '../../../common/enums/role.enum';
import { Movie } from '../../movies/entities/movie.entity';
import { Purchase } from '../../purchases/entities/purchase.entity';
import { RefreshToken } from '../../auth/entities/refresh-token.entity';

@Entity('users')
export class User extends AuditableEntity {
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 255 })
  email: string;

  @Exclude()
  @Column({ type: 'varchar', length: 255, select: false })
  passwordHash: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'enum', enum: Role })
  role: Role;

  @OneToMany(() => Movie, (movie) => movie.producer)
  movies: Movie[];

  @OneToMany(() => Purchase, (purchase) => purchase.viewer)
  purchases: Purchase[];

  @OneToMany(() => RefreshToken, (token) => token.user)
  refreshTokens: RefreshToken[];
}

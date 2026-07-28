import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { AuditableEntity } from '../../../common/entities/auditable.entity';
import { User } from '../../users/entities/user.entity';
import { Movie } from '../../movies/entities/movie.entity';

@Entity('purchases')

@Unique('UQ_viewer_movie_purchase', ['viewerId', 'movieId'])
export class Purchase extends AuditableEntity {
  @Index()
  @Column({ type: 'uuid' })
  viewerId: string;

  @ManyToOne(() => User, (user) => user.purchases, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'viewerId' })
  viewer: User;

  @Index()
  @Column({ type: 'uuid' })
  movieId: string;

  @ManyToOne(() => Movie, (movie) => movie.purchases, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'movieId' })
  movie: Movie;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amountPaid: string;

  @Column({ type: 'timestamptz' })
  purchaseDate: Date;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 100 })
  transactionRef: string;
}
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { AuditableEntity } from '../../../common/entities/auditable.entity';
import { User } from '../../users/entities/user.entity';
import { Purchase } from '../../purchases/entities/purchase.entity';

@Entity('movies')
export class Movie extends AuditableEntity {
  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  ticketPrice: string;

  @Column({ type: 'varchar', length: 2048 })
  posterUrl: string;

  @Index()
  @Column({ type: 'boolean', default: false })
  published: boolean;

  @Index()
  @Column({ type: 'uuid' })
  producerId: string;

  @ManyToOne(() => User, (user) => user.movies, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'producerId' })
  producer: User;

  @OneToMany(() => Purchase, (purchase) => purchase.movie)
  purchases: Purchase[];
}

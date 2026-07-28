import {
  CreateDateColumn,
  DeleteDateColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Shared base for all persisted entities.
 * - UUID primary key (avoids leaking sequential IDs / row counts publicly)
 * - createdAt / updatedAt for auditing
 * - deletedAt enables soft deletes (TypeORM automatically excludes soft-deleted
 *   rows from default queries once @DeleteDateColumn is present)
 */
export abstract class AuditableEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}

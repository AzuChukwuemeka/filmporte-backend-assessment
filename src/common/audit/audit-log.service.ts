import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from '../entities/audit-log.entity';
import { AuditEvent, AuditEventPayload } from './audit-event';

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);

  constructor(
    @InjectRepository(AuditLog)
    private readonly auditLogRepository: Repository<AuditLog>,
  ) {}

  async record(action: AuditEvent, payload: AuditEventPayload): Promise<void> {
    try {
      const entry = this.auditLogRepository.create({
        action,
        actorUserId: payload.actorUserId,
        entityType: payload.entityType ?? null,
        entityId: payload.entityId ?? null,
        metadata: payload.metadata ?? null,
        ipAddress: null,
      });
      await this.auditLogRepository.save(entry);
    } catch (err) {
      // Audit logging must never break the actual request it's observing -
      // log the failure and move on rather than propagating it.
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to write audit log for ${action}: ${message}`);
    }
  }
}

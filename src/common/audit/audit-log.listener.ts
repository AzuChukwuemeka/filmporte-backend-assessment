import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AuditLogService } from './audit-log.service';
import { AuditEvent } from './audit-event';
import type { AuditEventPayload } from './audit-event';

@Injectable()
export class AuditLogListener {
  constructor(private readonly auditLogService: AuditLogService) {}

  @OnEvent(AuditEvent.LOGIN_SUCCESS)
  onLoginSuccess(payload: AuditEventPayload) {
    return this.auditLogService.record(AuditEvent.LOGIN_SUCCESS, payload);
  }

  @OnEvent(AuditEvent.LOGIN_FAILED)
  onLoginFailed(payload: AuditEventPayload) {
    return this.auditLogService.record(AuditEvent.LOGIN_FAILED, payload);
  }

  @OnEvent(AuditEvent.REGISTER)
  onRegister(payload: AuditEventPayload) {
    return this.auditLogService.record(AuditEvent.REGISTER, payload);
  }

  @OnEvent(AuditEvent.LOGOUT)
  onLogout(payload: AuditEventPayload) {
    return this.auditLogService.record(AuditEvent.LOGOUT, payload);
  }

  @OnEvent(AuditEvent.REFRESH_TOKEN_REUSED)
  onRefreshTokenReused(payload: AuditEventPayload) {
    return this.auditLogService.record(
      AuditEvent.REFRESH_TOKEN_REUSED,
      payload,
    );
  }

  @OnEvent(AuditEvent.MOVIE_CREATED)
  onMovieCreated(payload: AuditEventPayload) {
    return this.auditLogService.record(AuditEvent.MOVIE_CREATED, payload);
  }

  @OnEvent(AuditEvent.MOVIE_UPDATED)
  onMovieUpdated(payload: AuditEventPayload) {
    return this.auditLogService.record(AuditEvent.MOVIE_UPDATED, payload);
  }

  @OnEvent(AuditEvent.MOVIE_DELETED)
  onMovieDeleted(payload: AuditEventPayload) {
    return this.auditLogService.record(AuditEvent.MOVIE_DELETED, payload);
  }

  @OnEvent(AuditEvent.PURCHASE_CREATED)
  onPurchaseCreated(payload: AuditEventPayload) {
    return this.auditLogService.record(AuditEvent.PURCHASE_CREATED, payload);
  }
}

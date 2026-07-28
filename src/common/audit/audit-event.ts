export enum AuditEvent {
  LOGIN_SUCCESS = 'auth.login.success',
  LOGIN_FAILED = 'auth.login.failed',
  REGISTER = 'auth.register',
  LOGOUT = 'auth.logout',
  REFRESH_TOKEN_REUSED = 'auth.refresh.reused',
  MOVIE_CREATED = 'movie.created',
  MOVIE_UPDATED = 'movie.updated',
  MOVIE_DELETED = 'movie.deleted',
  PURCHASE_CREATED = 'purchase.created',
}

export interface AuditEventPayload {
  actorUserId: string | null;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}
